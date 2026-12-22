import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { after, describe, it } from 'node:test';
import { expect } from './expect.mjs';
import { CHECKS, runChecks } from './verify-lib.mjs';

const dir = mkdtempSync(join(tmpdir(), 'cca-verify-'));
after(() => rmSync(dir, { recursive: true, force: true }));

/** A stand-in check: a script that runs `body` with Node. */
function standIn(name, body) {
  writeFileSync(join(dir, `${name}.cjs`), body);
  return { name, command: `node ${name}.cjs` };
}

async function run(checks) {
  let output = '';
  const code = await runChecks(checks, { cwd: dir, write: (text) => (output += text) });
  return { code, output };
}

const passing = (name) => standIn(name, `console.log('${name} says hello')`);
const failing = (name) => standIn(name, `console.error('${name} is broken'); process.exit(3)`);

describe('runChecks', () => {
  it('exits 0 and names each check when all pass', async () => {
    const { code, output } = await run([passing('one'), passing('two')]);
    expect(code).toBe(0);
    expect(output).toContain('PASS one\nPASS two\n');
  });

  it('reports the other three when one of four fails, and exits non-zero', async () => {
    const { code, output } = await run([failing('typecheck'), passing('lint'), passing('test'), passing('kit')]);
    expect(code).toBe(1);
    expect(output).toContain('FAIL typecheck\nPASS lint\nPASS test\nPASS kit\n');
    for (const name of ['lint', 'test', 'kit']) expect(output).toContain(`${name} says hello`);
    // A failing check's own output, stderr included, is shown.
    expect(output).toContain('typecheck is broken');
  });

  it('fails a command that does not exist', async () => {
    const { code, output } = await run([{ name: 'ghost', command: 'no-such-command-here' }, passing('after')]);
    expect(code).toBe(1);
    expect(output).toContain('FAIL ghost\nPASS after\n');
  });

  it('runs the checks at the same time', async () => {
    // The first waits for a file only the second writes: run in turn, it gives up.
    const waits = standIn(
      'waits',
      `const fs = require('node:fs');
       const end = Date.now() + 20000;
       while (!fs.existsSync('flag')) if (Date.now() > end) process.exit(1);`,
    );
    const writes = standIn('writes', `require('node:fs').writeFileSync('flag', '')`);
    expect((await run([waits, writes])).code).toBe(0);
  });

  it('keeps each check output in one block, printed when that check ends', async () => {
    const slow = standIn('slow', `console.log('slow-1'); setTimeout(() => console.log('slow-2'), 1500)`);
    const quick = standIn('quick', `setTimeout(() => console.log('quick-1'), 500)`);
    const { output } = await run([slow, quick]);
    expect(output).toMatch(/== quick: PASS ==\nquick-1\r?\n[\s\S]*== slow: PASS ==\nslow-1\r?\nslow-2/);
  });
});

describe('npm run verify', () => {
  const { scripts } = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

  it('runs typecheck, lint, the product tests and the kit tests', () => {
    expect(scripts.verify).toBe('node scripts/verify.mjs');
    expect(CHECKS).toEqual(['typecheck', 'lint', 'test', 'test:kit'].map((name) => ({ name, command: `npm run ${name}` })));
    for (const { name } of CHECKS) expect(typeof scripts[name]).toBe('string');
  });

  it('keeps the kit tests runnable alone, on Node', () => {
    expect(scripts['test:kit']).toBe('node --test "scripts/*.test.mjs"');
  });

  it('loads without node_modules: the runner imports Node built-ins only', () => {
    for (const file of ['verify.mjs', 'verify-lib.mjs']) {
      const source = readFileSync(new URL(file, import.meta.url), 'utf8');
      const imports = [...source.matchAll(/from '([^']+)'/g)].map((m) => m[1]);
      expect(imports.filter((from) => !from.startsWith('node:') && !from.startsWith('./'))).toEqual([]);
    }
    expect(spawnSync(process.execPath, ['--check', fileURLToPath(new URL('verify.mjs', import.meta.url))]).status).toBe(0);
  });
});
