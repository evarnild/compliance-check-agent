// Lint for the product's TypeScript (src/, evals/). The kit's .mjs scripts stay
// outside: they run on Node alone and have their own tests.
// src/lint-rules.test.ts breaks each rule below on purpose: change both together.
// The layers are written down in docs/architecture.md, principles 1 and 2.
import tseslint from 'typescript-eslint';

// The layer rules also cover JavaScript: a .js file under src/ can import too.
const CODE = '{ts,tsx,mts,cts,js,mjs,cjs}';

/** The layer rules only read a plain string: a template or a sum would pass them by. */
const PLAIN_SOURCE = {
  selector: "ImportExpression[source.type!='Literal']",
  message: 'Give import() a plain string, so that the layer rules can read it.',
};

/** A relative import that lands in one of `layers`. `./review.ts` is a file, not that layer. */
const into = (layers) => `^\\.{1,2}/(.*/)?(${layers})(/|$)`;

/** The import rules of a layer that must not reach up into `layers`. */
function notInto(layers) {
  const message = `Dependencies point one way: entry points, then workflow, then I/O folders, then domain. Don't import ${layers.replaceAll('|', ', ')} from here.`;
  // esquery ends a /regex/ at the first slash, so the slashes are escaped.
  const source = `/${into(layers).replaceAll('/', '\\u002F')}/`;
  return {
    'no-restricted-imports': ['error', { patterns: [{ regex: into(layers), message }] }],
    'no-restricted-syntax': [
      'error',
      PLAIN_SOURCE,
      { selector: `ImportExpression[source.value=${source}]`, message },
      { selector: `TSImportType Literal[value=${source}]`, message },
    ],
  };
}

/** Domain code imports its own siblings and zod, plus `extra` in its tests. */
function domainImports(...extra) {
  const allowed = ['zod(/.*)?', ...extra].join('|');
  return [
    'error',
    {
      patterns: [
        {
          // Everything but `./…` without a `..` in it, and the allowed packages.
          regex: `^(?!(\\./(?!(.*/)?\\.\\.(/|$)).*|${allowed})$)`,
          message: 'src/domain/ is pure: it imports only its own files and zod.',
        },
      ],
    },
  ];
}

const NO_IO = 'src/domain/ is pure: no I/O. Pass the value in as an argument.';

export default tseslint.config(
  { ignores: ['scripts/**', '.claude/**', '.codex/**'] },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx,mts,cts}'],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'error',
      // Physical lines, the same limit as the size budget (scripts/size-budget-lib.mjs).
      'max-lines': ['error', { max: 500 }],
    },
  },
  {
    // Outside src/domain/ too; the layer blocks below repeat it.
    files: [`**/*.${CODE}`],
    rules: { 'no-restricted-syntax': ['error', PLAIN_SOURCE] },
  },
  {
    files: ['**/*.test.{ts,tsx,mts,cts}'],
    rules: { 'max-lines': 'off' },
  },
  {
    files: [`src/domain/**/*.${CODE}`],
    rules: {
      'no-restricted-imports': domainImports(),
      'no-restricted-syntax': [
        'error',
        { selector: 'ImportExpression', message: 'src/domain/ has no dynamic imports.' },
        { selector: 'TSImportType', message: 'src/domain/ takes types through a plain import, so that the import rule sees them.' },
      ],
      'no-restricted-globals': ['error', ...['process', 'fetch', 'globalThis', 'global'].map((name) => ({ name, message: NO_IO }))],
    },
  },
  {
    files: [`src/domain/**/*.test.${CODE}`],
    rules: { 'no-restricted-imports': domainImports('vitest') },
  },
  {
    // Every other folder under src/ is an I/O folder.
    files: [`src/**/*.${CODE}`],
    ignores: ['src/domain/**', 'src/workflow/**', 'src/cli/**', 'src/review/**'],
    rules: notInto('workflow|cli|review'),
  },
  {
    files: [`src/workflow/**/*.${CODE}`],
    rules: notInto('cli|review'),
  },
);
