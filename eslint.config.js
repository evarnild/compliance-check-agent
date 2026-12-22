// Lint for the product's TypeScript (src/, evals/). The kit's .mjs scripts stay
// outside: they run on Node alone and have their own tests.
import tseslint from 'typescript-eslint';

export default tseslint.config(
  { ignores: ['scripts/**', '.claude/**', '.codex/**'] },
  ...tseslint.configs.recommended,
  {
    files: ['**/*.ts'],
    languageOptions: {
      parserOptions: { projectService: true, tsconfigRootDir: import.meta.dirname },
    },
  },
);
