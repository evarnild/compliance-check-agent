// The runner behind `npm run verify`: every check runs, side by side, and each
// one's result is named. Node only, like the rest of the kit.
import { spawn as spawnProcess } from 'node:child_process';

// Side by side is safe: none of the six writes to the worktree, the product
// tests make their own database and the kit's tests work in temp folders.
export const CHECKS = ['typecheck', 'lint', 'test', 'test:kit', 'check:secrets', 'check:dependencies'].map((name) => ({ name, command: `npm run ${name}` }));

function runCheck({ name, command }, cwd, spawn) {
  return new Promise((resolve) => {
    const chunks = [];
    const standard = []; // the standard output alone, for the warning count
    const text = (list) => Buffer.concat(list).toString('utf8');
    const done = (passed) => resolve({ name, passed, output: text(chunks), stdout: text(standard) });
    // A shell, because npm is npm.cmd on Windows. The commands are fixed text.
    const child = spawn(command, { cwd, shell: true, stdio: ['ignore', 'pipe', 'pipe'] });
    child.stdout.on('data', (chunk) => {
      chunks.push(chunk);
      standard.push(chunk);
    });
    child.stderr.on('data', (chunk) => chunks.push(chunk));
    child.on('error', (error) => {
      chunks.push(Buffer.from(String(error)));
      done(false);
    });
    // `close`, not `exit`: only then has all the output arrived. A killed check
    // has no exit code and fails.
    child.on('close', (code) => done(code === 0));
  });
}

const verdict = (result) => (result.passed ? 'PASS' : 'FAIL');

/**
 * ` (2 warnings)` for a passed check whose standard output ends with `warnings: 2`, so that a green run
 * doesn't hide them. Not the whole output: npm writes its own notices to the error output, afterwards.
 */
function warnings({ passed, stdout }) {
  const count = passed && /(?:^|\n)warnings: ([1-9]\d*)\s*$/.exec(stdout)?.[1];
  return count ? ` (${count} warning${count === '1' ? '' : 's'})` : '';
}

/** Returns the exit code: 0 only when every check passed. */
export async function runChecks(checks, { cwd, write, spawn = spawnProcess }) {
  const results = await Promise.all(
    checks.map(async (check) => {
      const result = await runCheck(check, cwd, spawn);
      const output = result.output.endsWith('\n') || !result.output ? result.output : `${result.output}\n`;
      write(`\n== ${result.name}: ${verdict(result)} ==\n${output}`);
      return result;
    }),
  );
  write(`\nverify:\n${results.map((r) => `${verdict(r)} ${r.name}${warnings(r)}\n`).join('')}`);
  return results.every((r) => r.passed) ? 0 : 1;
}
