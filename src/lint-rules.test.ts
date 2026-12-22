// Runs the repository's ESLint config on samples that break one rule each, in a
// scratch tree shaped like src/, so a loosened rule fails here.
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { ESLint } from 'eslint';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { worktreeRoot } from './db/config.ts';

const IMPORTS = 'no-restricted-imports';
const SYNTAX = 'no-restricted-syntax';
const GLOBALS = 'no-restricted-globals';
const FLOATING = '@typescript-eslint/no-floating-promises';
const MAX_LINES = 'max-lines';

const use = (from: string) => `import * as other from '${from}';\nexport const value = other;\n`;
const floating = 'async function save(): Promise<void> {}\nexport function run(): void {\n  save();\n}\n';
const lines = (n: number) => Array.from({ length: n }, (_, i) => `export const v${i} = ${i};\n`).join('');

/** [what it is, file, source, the rule that must report it] */
const BAD: [string, string, string, string][] = [
  ['domain importing a Node module', 'src/domain/a.ts', use('node:fs'), IMPORTS],
  ['domain importing a package', 'src/domain/b.ts', use('pg'), IMPORTS],
  ['domain importing an I/O folder', 'src/domain/c.ts', use('../db/config.ts'), IMPORTS],
  ['domain leaving through ./..', 'src/domain/d.ts', use('./../db/config.ts'), IMPORTS],
  ['domain re-exporting from outside', 'src/domain/e.ts', "export * from '../db/config.ts';\n", IMPORTS],
  ['domain importing Vitest outside a test', 'src/domain/f.ts', use('vitest'), IMPORTS],
  ['domain importing a lookalike of zod', 'src/domain/g.ts', use('zodiac'), IMPORTS],
  ['a domain test importing an I/O folder', 'src/domain/h.test.ts', use('../db/config.ts'), IMPORTS],
  ['domain using a dynamic import', 'src/domain/i.ts', "export const load = () => import('./x.ts');\n", SYNTAX],
  ['domain importing a type from outside', 'src/domain/j.ts', "export type C = import('../db/config.ts').DbConfig;\n", SYNTAX],
  ['domain reading process', 'src/domain/k.ts', 'export const env = process.env;\n', GLOBALS],
  ['domain calling fetch', 'src/domain/l.ts', "export const get = () => fetch('http://x');\n", GLOBALS],
  ['domain reaching them through globalThis', 'src/domain/m.ts', 'export const env = globalThis.process.env;\n', GLOBALS],
  ['an I/O folder importing cli', 'src/db/a.ts', use('../cli/db.ts'), IMPORTS],
  ['an I/O folder importing workflow', 'src/db/b.ts', use('../workflow/run.ts'), IMPORTS],
  ['an I/O folder importing review', 'src/agent/c.ts', use('../review/server.ts'), IMPORTS],
  ['a nested I/O file importing cli', 'src/db/queries/d.ts', use('../../cli/db.ts'), IMPORTS],
  ['an I/O folder loading cli dynamically', 'src/db/e.ts', "export const load = () => import('../cli/db.ts');\n", SYNTAX],
  ['workflow importing cli', 'src/workflow/a.ts', use('../cli/db.ts'), IMPORTS],
  ['workflow importing review', 'src/workflow/b.ts', use('../review/server.ts'), IMPORTS],
  ['workflow loading review dynamically', 'src/workflow/c.ts', "export const load = () => import('../review/server.ts');\n", SYNTAX],
  ['an un-awaited promise', 'src/db/f.ts', floating, FLOATING],
  ['an un-awaited promise in evals', 'evals/a.ts', floating, FLOATING],
  ['a product file over 500 lines', 'src/db/g.ts', lines(501), MAX_LINES],
  ['an un-awaited promise in a .mts file', 'src/db/h.mts', floating, FLOATING],
  ['a .tsx file in domain importing a package', 'src/domain/o.tsx', use('pg'), IMPORTS],
  ['a domain file over 500 lines', 'src/domain/n.ts', lines(501), MAX_LINES],
];

/** [what it is, file, source] */
const GOOD: [string, string, string][] = [
  ['domain importing a sibling and zod', 'src/domain/ok.ts', `${use('./vocabulary.ts')}export * from 'zod';\n`],
  ['a domain test importing Vitest', 'src/domain/ok.test.ts', use('vitest')],
  ['an I/O folder importing domain and a package', 'src/db/ok.ts', `${use('../domain/vocabulary.ts')}export * from 'pg';\n`],
  ['an I/O file named like a higher layer', 'src/db/ok2.ts', use('./review.ts')],
  ['workflow importing I/O and domain', 'src/workflow/ok.ts', `${use('../db/config.ts')}export * from '../domain/vocabulary.ts';\n`],
  ['an entry point importing every layer below', 'src/cli/ok.ts', `${use('../workflow/run.ts')}export * from '../db/config.ts';\n`],
  ['a product file of 500 lines', 'src/db/ok3.ts', lines(500)],
  ['a long test file', 'src/db/ok4.test.ts', lines(501)],
];

let dir: string;
const reported = new Map<string, string[]>();

beforeAll(async () => {
  dir = realpathSync.native(mkdtempSync(path.join(tmpdir(), 'cca-lint-')));
  writeFileSync(path.join(dir, 'tsconfig.json'), JSON.stringify({ compilerOptions: { strict: true, noEmit: true }, include: ['src', 'evals'] }));
  const files = [...BAD, ...GOOD].map(([, file, source]) => {
    mkdirSync(path.join(dir, path.dirname(file)), { recursive: true });
    writeFileSync(path.join(dir, file), source);
    return file;
  });
  const eslint = new ESLint({
    cwd: dir,
    overrideConfigFile: path.join(worktreeRoot, 'eslint.config.js'),
    overrideConfig: { files: ['**/*.ts'], languageOptions: { parserOptions: { tsconfigRootDir: dir } } },
  });
  for (const result of await eslint.lintFiles(files)) {
    const file = path.relative(dir, result.filePath).replaceAll('\\', '/');
    // A parse error has no rule id; keep its message so that it shows.
    reported.set(file, result.messages.map((m) => m.ruleId ?? m.message));
  }
}, 120_000);

afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('lint rules', () => {
  it.each(BAD)('report %s', (_name, file, _source, rule) => {
    expect(reported.get(file)).toContain(rule);
  });

  it.each(GOOD)('allow %s', (_name, file) => {
    expect(reported.get(file)).toEqual([]);
  });
});
