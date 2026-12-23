// `npm run check:secrets` against a repository in the temp dir. Every made-up
// key is put together from pieces.
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { after as afterAll, before as beforeAll, describe, it } from 'node:test';
import { expect } from './expect.mjs';
import { findSecrets } from './secrets-lib.mjs';
import { git, makeTwoClones, run } from './test-support/two-clones.mjs';

/** A made-up token of its own for each case, so that each can be told apart. */
const token = (tag) => ['np', 'm_', createHash('sha256').update(tag).digest('hex').slice(0, 36)].join('');
const print = (tag) => findSecrets(token(tag))[0].fingerprint;

let t;
let first; // the run with a remote
let mergeCommit;
const write = (name, content) => {
  mkdirSync(dirname(join(t.a, name)), { recursive: true });
  writeFileSync(join(t.a, name), content);
};
const commit = (name, content, message = name) => {
  write(name, content);
  git(t.a, 'add', '-f', '--', name);
  git(t.a, 'commit', '-q', '-m', message);
  return git(t.a, 'rev-parse', '--short=7', 'HEAD');
};
const remove = (name) => {
  git(t.a, 'rm', '-q', '--', name);
  git(t.a, 'commit', '-q', '-m', `remove ${name}`);
};
const commits = {};
const lines = (r) => `${r.stdout}\n${r.stderr}`.split('\n');
/** Neither the value nor any 6 characters of it. */
const expectNoPiece = (output, value) => {
  for (let i = 0; i + 6 <= value.length; i += 1) expect(output).not.toContain(value.slice(i, i + 6));
};
/** The reported lines for one case's token. */
const reported = (r, tag) => lines(r).filter((l) => l.includes(print(tag))).map((l) => l.split('  ')[0]);

beforeAll(() => {
  t = makeTwoClones('s15-cs-');
  // Already on origin, and removed since: only the history holds it.
  commits.pushed = commit('old.txt', `${token('pushed')}\n`);
  git(t.a, 'checkout', '-q', '-b', 'other');
  commit('other.txt', `${token('otherpushed')}\n`);
  git(t.a, 'checkout', '-q', 'main');
  git(t.a, 'push', '-q', 'origin', 'main', 'other');
  remove('old.txt');

  write('.gitignore', 'ignored.txt\n');
  write('.gitattributes', '*.hid -diff\n');
  git(t.a, 'add', '.');
  git(t.a, 'commit', '-q', '-m', 'ignore');
  commit('tracked.txt', `one\n${token('tracked')}\n`);
  commits.message = commit('plain.txt', 'plain\n', `subject\n\n${token('message')}`);
  commits.undone = commit('undone.txt', `a\nb\n${token('undone')}\n`);
  remove('undone.txt');
  commits.hidden = commit('secret.hid', `${token('attribute')}\n`);
  remove('secret.hid');
  commit('binary.bin', `\0\n${token('binary')}\n`);
  remove('binary.bin');
  commit(`${token('filename')}.txt`, `${token('inside')}\n`);

  // A merge that brings in another branch and writes a line neither parent has.
  git(t.a, 'checkout', '-q', '-b', 'side', 'main');
  commit('side.txt', 'side\n');
  git(t.a, 'checkout', '-q', 'main');
  commit('main.txt', 'main\n');
  git(t.a, 'merge', '-q', '--no-commit', '--no-ff', 'side', 'other');
  write('merged.txt', `x\n${token('merge')}\n`);
  git(t.a, 'add', '.');
  git(t.a, 'commit', '-q', '-m', 'merge');
  mergeCommit = git(t.a, 'rev-parse', '--short=7', 'HEAD');
  remove('merged.txt');

  write('new.txt', `${token('new')}\n`);
  write('new.bin', `\0\n${token('binaryfile')}\n`);
  write('ignored.txt', `${token('ignored')}\n`);
  first = run(t.a, 'check-secrets.mjs');
}, { timeout: 120_000 });
afterAll(() => t.cleanup(), { timeout: 60_000 });

describe('npm run check:secrets', { timeout: 60_000 }, () => {
  it('finds a key in a tracked file, a new file, a message and a commit a later one undoes', () => {
    expect(first.status).toBe(1);
    expect(reported(first, 'tracked')).toContain('tracked.txt:2');
    expect(reported(first, 'new')).toEqual(['new.txt:1']);
    expect(reported(first, 'message')).toEqual([`commit ${commits.message}, message line 3`]);
    expect(reported(first, 'undone')).toEqual([`commit ${commits.undone}, undone.txt:3`]);
  });

  it('finds a line first written in a merge', () => {
    expect(reported(first, 'merge')).toEqual([`commit ${mergeCommit}, merged.txt:2`]);
  });

  it('is not put off by a .gitattributes line, and skips binary files', () => {
    expect(reported(first, 'attribute')).toEqual([`commit ${commits.hidden}, secret.hid:1`]);
    expect(reported(first, 'binary')).toEqual([]);
    expect(reported(first, 'binaryfile')).toEqual([]);
  });

  it('leaves out an ignored file and what is already on origin', () => {
    expect(reported(first, 'ignored')).toEqual([]);
    expect(reported(first, 'pushed')).toEqual([]);
    // Merged in from origin's branch: its file is here now, its commit is not reported.
    expect(reported(first, 'otherpushed')).toEqual(['other.txt:1']);
  });

  it('shows no value and no part of one, a file name included', () => {
    const output = lines(first).join('\n');
    for (const tag of ['tracked', 'new', 'message', 'undone', 'merge', 'filename', 'inside']) expectNoPiece(output, token(tag));
    expect(reported(first, 'inside')).toContain('<hidden>.txt:1');
  });

  it('reads the whole history without a remote', () => {
    git(t.a, 'remote', 'rename', 'origin', 'elsewhere');
    const r = run(t.a, 'check-secrets.mjs');
    git(t.a, 'remote', 'rename', 'elsewhere', 'origin');
    expect(reported(r, 'pushed')).toEqual([`commit ${commits.pushed}, old.txt:1`]);
  });

  it('fails, saying so without the value, when the accepted file is broken', () => {
    write('accepted-findings.json', `[${token('broken')}`);
    const r = run(t.a, 'check-secrets.mjs');
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('could not run accepted-findings.json is not valid JSON');
    expectNoPiece(r.stderr, token('broken'));
  });

  it('passes what the working tree\'s accepted file lists', () => {
    const entries = [...new Set(lines(first).map((l) => / {2}npm-token {2}([0-9a-f]{12})/.exec(l)?.[1]).filter(Boolean))].map((fingerprint) => ({
      type: 'secret', kind: 'npm-token', fingerprint, reason: 'made up', date: '2026-01-01', by: 'ada@pc',
    }));
    write('accepted-findings.json', JSON.stringify(entries));
    const r = run(t.a, 'check-secrets.mjs');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toContain('nothing found');
  });
});
