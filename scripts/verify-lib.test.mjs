import { spawnSync } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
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

  it('fails a check that was killed, and so has no exit code', async () => {
    // Faked: what a kill looks like differs between the platforms' shells.
    const killed = () => {
      const child = Object.assign(new EventEmitter(), { stdout: new EventEmitter(), stderr: new EventEmitter() });
      setImmediate(() => child.emit('close', null, 'SIGKILL'));
      return child;
    };
    let output = '';
    const code = await runChecks([passing('killed')], { cwd: dir, spawn: killed, write: (text) => (output += text) });
    expect(code).toBe(1);
    expect(output).toContain('FAIL killed\n');
  });

  it('fails a check that could not be spawned', async () => {
    let output = '';
    const cwd = join(dir, 'no-such-folder');
    const code = await runChecks([passing('unstarted')], { cwd, write: (text) => (output += text) });
    expect(code).toBe(1);
    expect(output).toContain('FAIL unstarted\n');
  });

  it('shows a passed check\'s warning count beside it in the closing list', async () => {
    const two = standIn('two-warnings', `console.log('warnings: 7'); console.log('text'); console.log('warnings: 2')`);
    const one = standIn('one-warning', `console.log('warnings: 1')`);
    const red = standIn('red-warning', `console.log('warnings: 3'); process.exit(1)`);
    const early = standIn('not-last', `console.log('warnings: 4'); console.log('done')`);
    const { output } = await run([two, one, red, early]);
    expect(output).toContain('PASS two-warnings (2 warnings)\nPASS one-warning (1 warning)\nFAIL red-warning\nPASS not-last\n');
  });

  it('reads the warning count from the standard output, whatever the error output says after it', async () => {
    const noticed = standIn('noticed', `console.log('warnings: 2'); setTimeout(() => console.error('npm notice: a new version'), 200)`);
    const onError = standIn('on-error', `console.error('warnings: 5')`);
    const { output } = await run([noticed, onError]);
    expect(output).toContain('PASS noticed (2 warnings)\nPASS on-error\n');
    expect(output).toContain('npm notice: a new version');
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

  it('runs typecheck, lint, the product tests, the kit tests and the two checks', () => {
    expect(scripts.verify).toBe('node scripts/verify.mjs');
    const names = ['typecheck', 'lint', 'test', 'test:kit', 'check:secrets', 'check:dependencies'];
    expect(CHECKS).toEqual(names.map((name) => ({ name, command: `npm run ${name}` })));
    for (const { name } of CHECKS) expect(typeof scripts[name]).toBe('string');
  });

  /** Runs a copy of verify.mjs on six stand-in scripts, `failing` of which fails. */
  function verifyCopy(failing) {
    const root = mkdtempSync(join(dir, 'root-'));
    mkdirSync(join(root, 'scripts'));
    for (const file of ['verify.mjs', 'verify-lib.mjs']) copyFileSync(new URL(file, import.meta.url), join(root, 'scripts', file));
    const standIns = Object.fromEntries(CHECKS.map(({ name }) => [name, `node -e "process.exit(${name === failing ? 1 : 0})"`]));
    writeFileSync(join(root, 'package.json'), JSON.stringify({ scripts: standIns }));
    // From elsewhere: the runner finds its root from its own path.
    return spawnSync(process.execPath, [join(root, 'scripts', 'verify.mjs')], { cwd: dir, encoding: 'utf8' });
  }

  it('exits 0 when every check passes', () => {
    const r = verifyCopy(null);
    expect(r.status).toBe(0);
    expect(r.stdout).toContain('PASS typecheck\nPASS lint\nPASS test\nPASS test:kit\n');
  });

  it('exits 1 when a check fails', () => {
    const r = verifyCopy('lint');
    expect(r.stdout).toContain('FAIL lint\n');
    expect(r.status).toBe(1);
  });

  // F7: each of these could be removed with every check still green.
  it('fails lint on any warning', () => {
    expect(scripts.lint).toBe('eslint --max-warnings 0 .');
  });

  it('typechecks in strict mode', () => {
    const { compilerOptions } = JSON.parse(readFileSync(new URL('../tsconfig.json', import.meta.url), 'utf8'));
    expect(compilerOptions.strict).toBe(true);
  });

  it('fails the product tests on a stray .only', () => {
    expect(readFileSync(new URL('../vitest.config.ts', import.meta.url), 'utf8')).toMatch(/^ {4}allowOnly: false,/m);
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
