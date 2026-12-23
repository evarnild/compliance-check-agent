// `npm run check:secrets` against a repository in the temp dir. Every made-up
// key is put together from pieces.
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { after as afterAll, before as beforeAll, describe, it } from 'node:test';
import { expect } from './expect.mjs';
import { findSecrets } from './secrets-lib.mjs';
import { checkWorktree, pushBlock, scanCommits } from './secrets-io.mjs';
import { git, gitTry, makeTwoClones, run } from './test-support/two-clones.mjs';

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
/** `text` as a file starting with a UTF-16 mark, in either byte order. */
const utf16 = (text, bigEndian = false) => {
  const bytes = Buffer.from(`\ufeff${text}`, 'utf16le');
  return bigEndian ? bytes.swap16() : bytes;
};
/** A private key, put together from pieces. */
const pem = ['-----BEGIN RSA ', 'PRIVATE KEY-----\n', 'Ab1x'.repeat(10), '\n', 'Cd2y'.repeat(10), '\n-----END RSA ', 'PRIVATE KEY-----'].join('');
/** A line that sets a key to a variable: code in a .ts file, an unquoted value anywhere else. */
const setting = (tag) => ['apiKey', ': ', `${tag}VariableName`, ','].join('');
const settingPrint = (tag) => findSecrets(setting(tag))[0].fingerprint;
const settingLines = (r, tag) => lines(r).filter((l) => l.includes(settingPrint(tag))).map((l) => l.split('  ')[0]);
/** The reported lines for one case's token. */
const reported = (r, tag) => lines(r).filter((l) => l.includes(print(tag))).map((l) => l.split('  ')[0]);

beforeAll(() => {
  t = makeTwoClones('s15-cs-');
  // Already on origin, and removed since: only the history holds it.
  commits.pushed = commit('old.txt', `${token('pushed')}\n`);
  commit('both.txt', 'one\ntwo\nthree\nfour\nfive\nsix\n');
  git(t.a, 'checkout', '-q', '-b', 'other');
  commit('other.txt', `${token('otherpushed')}\n`);
  commit('both.txt', `one\ntwo\nthree\nfour\nfive\n${token('oneparent')}\n`);
  git(t.a, 'checkout', '-q', 'main');
  // For the second merge, below.
  commit('mixed.log', utf16('base\n'));
  commit('dropped.log', utf16('base\n'));
  git(t.a, 'checkout', '-q', '-b', 'sixteen');
  commit('mixed.log', utf16(`base\n${token('secondparent')}\n`));
  commit('dropped.log', utf16('theirs\n'));
  git(t.a, 'checkout', '-q', 'main');
  git(t.a, 'push', '-q', 'origin', 'main', 'other', 'sixteen');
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
  commit('changed.txt', 'one\ntwo\nthree\n');
  commits.changed = commit('changed.txt', `one\n${token('changedline')}\nthree\n`);
  remove('changed.txt');
  commits.pem = commit('key.pem', `${pem}\n`);
  remove('key.pem');
  commits.little = commit('little.log', utf16(`a\n${token('little')}\n`));
  // A later change to such a file reports what it adds, not what was there.
  commits.littleLater = commit('little.log', utf16(`a\n${token('little')}\n${token('littlelater')}\n`));
  remove('little.log');
  commits.big = commit('big.log', utf16(`${token('big')}\n`, true));
  remove('big.log');

  // A merge that brings in another branch and writes a line neither parent has.
  git(t.a, 'checkout', '-q', '-b', 'side', 'main');
  commit('side.txt', 'side\n');
  git(t.a, 'checkout', '-q', 'main');
  commit('main.txt', 'main\n');
  commit('both.txt', 'ONE\ntwo\nthree\nfour\nfive\nsix\n');
  git(t.a, 'merge', '-q', '--no-commit', '--no-ff', 'side', 'other');
  write('merged.txt', `x\n${token('merge')}\n`);
  write('merged.hid', `${token('mergehidden')}\n`);
  write('merged.log', utf16(`x\n${token('mergeutf16')}\n`));
  write('merged.bin', `\0\n${token('mergebinary')}\n`);
  git(t.a, 'add', '.');
  git(t.a, 'commit', '-q', '-m', 'merge');
  mergeCommit = git(t.a, 'rev-parse', '--short=7', 'HEAD');
  for (const name of ['merged.txt', 'merged.hid', 'merged.log', 'merged.bin']) remove(name);
  // A repository inside this one: Git lists its folder, which is not a file.
  git(t.a, 'init', '-q', 'nested');
  write('saved.log', utf16(`${token('saved')}\n`));
  write('savedbig.log', utf16(`x\n${token('savedbig')}\n`, true));

  // By the file's name: in the folder, in a commit's lines, and in a file read whole.
  write('set.ts', `${setting('folderTs')}\n`);
  write('set.yml', `${setting('folderYml')}\n`);
  write('set16.ts', utf16(`${setting('folderTs16')}\n`));
  for (const [name, content] of [
    ['gone.ts', `${setting('commitTs')}\n`],
    ['gone.env', `${setting('commitEnv')}\n`],
    ['gone16.mjs', utf16(`${setting('blobTs')}\n`)],
    ['gone16.yaml', utf16(`${setting('blobYaml')}\n`)],
  ]) {
    commits[name] = commit(name, content);
    remove(name);
  }
  commits.setting = commit('plain.txt', 'plain again\n', `about gone.ts\n\n${setting('message')}`);
  // A UTF-16 file with a key in its name.
  commits.utf16name = commit(`${token('utf16name')}.log`, utf16(`${token('utf16inside')}\n`));
  remove(`${token('utf16name')}.log`);
  // A second merge. Of two UTF-16 files both sides changed, it deletes one and mixes the other,
  // which takes over a value that only the merged branch's copy has, already on origin.
  commit('mixed.log', utf16('ours\n'));
  commit('dropped.log', utf16('ours\n'));
  gitTry(t.a, 'merge', '-q', '--no-commit', '--no-ff', 'sixteen'); // a conflict, resolved below
  write('mixed.log', utf16(`ours\n${token('secondparent')}\n`));
  git(t.a, 'add', 'mixed.log');
  git(t.a, 'rm', '-q', '-f', 'dropped.log');
  git(t.a, 'commit', '-q', '-m', 'second merge');
  commits.secondMerge = git(t.a, 'rev-parse', '--short=7', 'HEAD');
  remove('mixed.log');
  // Big-endian with a byte left over.
  write('odd.log', Buffer.concat([utf16(`${token('odd')}\n`, true), Buffer.from('x')]));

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

  it('reads a file with a UTF-16 mark as text, in the files and in the commits', () => {
    expect(reported(first, 'saved')).toEqual(['saved.log:1']);
    expect(reported(first, 'savedbig')).toEqual(['savedbig.log:2']);
    expect(reported(first, 'little')).toEqual([`commit ${commits.little}, little.log:2`]);
    expect(reported(first, 'littlelater')).toEqual([`commit ${commits.littleLater}, little.log:3`]);
    expect(reported(first, 'big')).toEqual([`commit ${commits.big}, big.log:1`]);
  });

  it('reads what a merge writes where the log shows no lines: a UTF-16 file, a .gitattributes line', () => {
    expect(reported(first, 'mergeutf16')).toEqual([`commit ${mergeCommit}, merged.log:2`]);
    expect(reported(first, 'mergehidden')).toEqual([`commit ${mergeCommit}, merged.hid:1`]);
    expect(reported(first, 'mergebinary')).toEqual([]);
  });

  it('counts in a merge only a line that no parent has', () => {
    // In the file, from the branch that was merged in; its commit is on origin.
    expect(reported(first, 'oneparent')).toEqual(['both.txt:6']);
  });

  it('numbers an added line as the file does, and keeps neighbouring lines together', () => {
    expect(reported(first, 'changedline')).toEqual([`commit ${commits.changed}, changed.txt:2`]);
    const [{ fingerprint }] = findSecrets(pem);
    expect(lines(first).filter((l) => l.includes(fingerprint))).toEqual([`commit ${commits.pem}, key.pem:1  private-key  ${fingerprint}`]);
  });

  it('passes over a repository inside this one', () => {
    expect(first.stderr).not.toContain('could not run');
  });

  it('reads unquoted values by the file\'s name: in the folder, in a commit, in a file read whole', () => {
    for (const tag of ['folderTs', 'folderTs16', 'commitTs', 'blobTs']) expect([tag, ...settingLines(first, tag)]).toEqual([tag]);
    expect(settingLines(first, 'folderYml')).toEqual(['set.yml:1']);
    expect(settingLines(first, 'commitEnv')).toEqual([`commit ${commits['gone.env']}, gone.env:1`]);
    expect(settingLines(first, 'blobYaml')).toEqual([`commit ${commits['gone16.yaml']}, gone16.yaml:1`]);
    // A message is no file, whatever it names.
    expect(settingLines(first, 'message')).toEqual([`commit ${commits.setting}, message line 3`]);
  });

  it('hides a key in the name of a file it reads whole', () => {
    expect(reported(first, 'utf16inside')).toEqual([`commit ${commits.utf16name}, <hidden>.log:1`]);
    expectNoPiece(lines(first).join('\n'), token('utf16name'));
  });

  it('gets through a merge that deletes such a file, and compares with every parent', () => {
    expect(first.stderr).not.toContain('could not run');
    expect(lines(first).filter((l) => l.startsWith(`commit ${commits.secondMerge}`))).toEqual([]);
  });

  it('reads a big-endian file with a byte left over', () => {
    expect(reported(first, 'odd')).toEqual(['odd.log:1']);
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

  it('fails an accepted entry dated in the future, by the day it is given', () => {
    const entry = { type: 'secret', kind: 'npm-token', fingerprint: '0123456789ab', reason: 'made up', date: '2026-01-02', by: 'ada@pc' };
    write('accepted-findings.json', JSON.stringify([entry]));
    expect(() => checkWorktree(t.a, '2026-01-01')).toThrow('in the future');
    expect(() => checkWorktree(t.a, '2026-01-02')).not.toThrow();
    commit('accepted-findings.json', JSON.stringify([entry]));
    expect(pushBlock(t.a, 'HEAD', '2026-01-01')).toContain('in the future');
    expect(pushBlock(t.a, 'HEAD', '2026-01-02')).not.toContain('could not run');
    remove('accepted-findings.json');
    write('accepted-findings.json', JSON.stringify([{ ...entry, date: '2999-01-01' }]));
    const r = run(t.a, 'check-secrets.mjs');
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('in the future');
    write('accepted-findings.json', '[]');
  });

  // B3: errors included. Git puts a broken setting's value into its message.
  const broken = (setting, value, fn) => {
    const config = join(t.a, '.git', 'config');
    const kept = readFileSync(config, 'utf8');
    git(t.a, 'config', setting, value);
    try {
      return fn();
    } finally {
      writeFileSync(config, kept);
    }
  };
  const thrown = (fn) => {
    try {
      fn();
    } catch (error) {
      return error.message;
    }
    return 'nothing was thrown';
  };

  it('cleans Git\'s own message, and the name of what was being read', () => {
    const value = token('giterror');
    const name = token('refname');
    git(t.a, 'branch', name);
    const message = broken('log.date', value, () => thrown(() => scanCommits(t.a, `refs/heads/${name}`)));
    expect(message).toContain('while reading the commits of refs/heads/<hidden>');
    expect(message).toContain('unknown date format <hidden>');
    expectNoPiece(message, value);
    expectNoPiece(message, name);
    git(t.a, 'branch', '-D', name);
  });

  it('cleans the message of an error before the reading starts', () => {
    const value = token('earlyerror');
    const r = broken('core.bare', value, () => run(t.a, 'check-secrets.mjs'));
    expect(r.status).toBe(1);
    expect(r.stderr).toContain('could not run');
    expect(r.stderr).toContain('<hidden>');
    expectNoPiece(`${r.stdout}${r.stderr}`, value);
  });

  it('cleans whatever a push check throws', () => {
    const value = token('pusherror');
    // Stands in for any error that reaches it with a value in its message.
    const ref = { toString: () => { throw new Error(`no ${value}`); } };
    const message = pushBlock(t.a, ref);
    expect(message).toContain('could not run no <hidden>');
    expectNoPiece(message, value);
  });

  it('passes what the working tree\'s accepted file lists', () => {
    const listed = new Set(lines(first).map((l) => / {2}([a-z-]+) {2}([0-9a-f]{12})/.exec(l)).filter(Boolean).map((m) => `${m[1]} ${m[2]}`));
    const entries = [...listed].map((entry) => {
      const [kind, fingerprint] = entry.split(' ');
      return { type: 'secret', kind, fingerprint, reason: 'made up', date: '2026-01-01', by: 'ada@pc' };
    });
    write('accepted-findings.json', JSON.stringify(entries));
    const r = run(t.a, 'check-secrets.mjs');
    expect(r.status, r.stderr).toBe(0);
    expect(r.stdout).toContain('nothing found');
  });
});
