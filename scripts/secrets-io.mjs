// The git/fs half of the secrets check, for `npm run check:secrets`,
// push-branch and deliver. It only reads. The patterns are in secrets-lib.mjs.
import { execFileSync } from 'node:child_process';
import { lstatSync, readFileSync, readlinkSync } from 'node:fs';
import { join } from 'node:path';
import { ACCEPTED_FILE, parseAccepted, secretAccepted } from './accepted-lib.mjs';
import { findSecrets, redact } from './secrets-lib.mjs';
import { hasOrigin, tryGit } from './branch-copy-io.mjs';

export const ADVICE = [
  'Take it out. In a commit that is not on origin yet, rewrite that commit: removing it in a later one is not enough.',
  'If it was ever pushed, revoke the key first.',
  `Only a maintainer may accept a finding (${ACCEPTED_FILE}); change a password rather than accept it.`,
].join('\n');

// Untrimmed, and large: a whole history can pass through.
const read = (root, ...args) =>
  execFileSync('git', ['--no-replace-objects', ...args], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 1024 ** 3 });

/** Runs `read`, and on an error says what was being read. */
function reading(what, fn) {
  try {
    return fn();
  } catch (error) {
    throw new Error(`while reading ${redact(what)}: ${redact(error.message)}`);
  }
}

/** The findings in `text`, each placed by `where(line)`. `file` is its file's name; a message has none. */
const found = (text, where, file = '') => findSecrets(text, file).map(({ kind, line, fingerprint }) => ({ where: where(line), kind, fingerprint }));

/** A file's bytes as text: UTF-16 after its mark, else UTF-8. Null for a binary one (a zero byte). */
function decode(bytes) {
  const [a, b] = bytes;
  if (a === 0xff && b === 0xfe) return bytes.subarray(2).toString('utf16le');
  if (a === 0xfe && b === 0xff) return Buffer.from(bytes.subarray(2, bytes.length - (bytes.length % 2))).swap16().toString('utf16le');
  return bytes.includes(0) ? null : bytes.toString('utf8');
}

/** A tracked or new file's text, or null for a binary one, a folder or one that is gone. */
function fileText(path) {
  let stat;
  try {
    stat = lstatSync(path);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
  if (stat.isSymbolicLink()) return readlinkSync(path);
  if (!stat.isFile()) return null;
  return decode(readFileSync(path));
}

/** Files Git tracks and new files it does not ignore, as they are now. */
export function scanFiles(root) {
  const names = new Set(read(root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0').filter(Boolean));
  return [...names].flatMap((name) => {
    const text = reading(name, () => fileText(join(root, name)));
    return text === null ? [] : found(text, (line) => `${redact(name)}:${line}`, name);
  });
}

/**
 * The added lines of `git log -p -c -U0 --full-index` output, as blocks of
 * neighbouring lines: `blocks` of `{commit, file, start, text}`. In a merge only
 * a line that no parent has counts (a `+` in every column); the others are their
 * own commit's. `unread` lists the files whose lines the log does not give, as
 * `{commit, file, parents, blob}`: "Binary files differ" (a zero byte, or a
 * `.gitattributes` line, in a merge) or a zero byte among the lines (UTF-16).
 */
export function addedBlocks(log) {
  const blocks = [];
  const unread = [];
  let ids = null; // this file's blobs, from its `index` line
  let commit = '';
  let file = '';
  let columns = 0; // 0: outside a hunk
  let line = 0;
  let block = null;
  let section = blocks.length; // where this file's blocks begin
  let binary = false;
  const endFile = () => {
    if (binary) {
      blocks.length = section;
      if (ids) unread.push({ commit, file, ...ids });
    }
    ids = null;
    section = blocks.length;
    binary = false;
    block = null;
    columns = 0;
  };
  for (const text of log.split('\n')) {
    if (text.startsWith('\0')) {
      endFile();
      commit = text.slice(1);
    } else if (text.startsWith('diff ')) {
      endFile();
      file = text.replace(/^diff --(?:git a\/.* b\/|combined |cc )/, '');
    } else if (!columns && text.startsWith('index ')) {
      const [, parents, blob] = /^index ([0-9a-f,]+)\.\.([0-9a-f]+)/.exec(text);
      ids = { parents: parents.split(','), blob };
    } else if (!columns && text.startsWith('Binary files ')) {
      binary = true;
    } else if (text.startsWith('@@')) {
      columns = text.indexOf(' ') - 1;
      line = Number(/ \+(\d+)/.exec(text)[1]);
      block = null;
    } else if (columns && text) {
      const marks = text.slice(0, columns);
      if (marks.includes('-') || marks.startsWith('\\')) continue;
      if (marks === '+'.repeat(columns)) {
        const added = text.slice(columns).replace(/\r$/, '');
        binary ||= added.includes('\0');
        if (block) block.text += `\n${added}`;
        else blocks.push((block = { commit, file, start: line, text: added }));
      } else block = null;
      line += 1;
    }
  }
  endFile();
  return { blocks, unread };
}

const NONE = /^0+$/; // the id of a file that is not there

/** The blobs of `ids`, asked of one git process: `Map` of id and bytes. */
function blobs(root, ids) {
  const out = new Map();
  if (!ids.length) return out;
  const answer = execFileSync('git', ['--no-replace-objects', 'cat-file', '--batch'], { cwd: root, input: `${ids.join('\n')}\n`, stdio: ['pipe', 'pipe', 'pipe'], maxBuffer: 1024 ** 3 });
  let at = 0;
  for (const id of ids) {
    const end = answer.indexOf('\n', at);
    const size = /^[0-9a-f]+ blob (\d+)$/.exec(answer.toString('utf8', at, end))?.[1];
    if (size === undefined) throw new Error(`Git has no file ${id}`);
    out.set(id, answer.subarray(end + 1, end + 1 + Number(size)));
    at = end + Number(size) + 2;
  }
  return out;
}

/** What the files that the log does not give add: what they hold and none of their parents' does. */
function scanUnread(root, unread) {
  const present = unread.filter((u) => !NONE.test(u.blob));
  const read = (ids) => blobs(root, [...new Set(ids.filter((id) => !NONE.test(id)))]);
  const texts = new Map([...read(present.map((u) => u.blob))].map(([id, bytes]) => [id, decode(bytes)]));
  const readable = present.filter((u) => texts.get(u.blob) !== null);
  const parents = read(readable.flatMap((u) => u.parents));
  return readable.flatMap(({ commit, file, blob, parents: before }) => {
    const had = new Set();
    for (const id of before) {
      const text = NONE.test(id) ? null : decode(parents.get(id));
      if (text !== null) for (const f of findSecrets(text, file)) had.add(`${f.kind} ${f.fingerprint}`);
    }
    return found(texts.get(blob), (line) => `commit ${commit.slice(0, 7)}, ${redact(file)}:${line}`, file).filter((f) => !had.has(`${f.kind} ${f.fingerprint}`));
  });
}

/** Messages and added lines of the commits of `tip` that no origin branch holds; all of them without a remote. */
export function scanCommits(root, tip) {
  const range = [tip, ...(hasOrigin(root) ? ['--not', '--remotes=origin'] : []), '--'];
  const log = (...args) => reading(`the commits of ${tip}`, () => read(root, '-c', 'core.quotepath=false', 'log', '--no-show-signature', '--encoding=UTF-8', ...args, ...range));
  const short = (commit) => commit.slice(0, 7);

  const records = log('--format=%H%x00%B%x00').split('\0');
  const messages = [];
  for (let i = 0; i + 1 < records.length; i += 2) {
    const commit = short(records[i].trim());
    messages.push(...found(records[i + 1], (line) => `commit ${commit}, message line ${line}`));
  }

  // --text: a `.gitattributes` line can't hide a file. A merge ignores it, so what
  // the log gives no lines for is read as a whole. Renames and prefixes are fixed, whatever the config says.
  const diff = log('-p', '-c', '-U0', '--root', '-M', '--text', '--full-index', '--no-textconv', '--no-ext-diff', '--no-color', '--src-prefix=a/', '--dst-prefix=b/', '--format=%x00%H');
  const { blocks, unread } = addedBlocks(diff);
  const lines = blocks.flatMap(({ commit, file, start, text }) =>
    found(text, (line) => `commit ${short(commit)}, ${redact(file)}:${start + line - 1}`, file),
  );
  return [...messages, ...lines, ...reading(`the files of ${tip}`, () => scanUnread(root, unread))];
}

/** Today in UTC, as accepted-findings.json writes a date. */
export const utcToday = () => new Date().toISOString().slice(0, 10);

/** The accepted findings as `tip` holds them, or as the working tree does when `tip` is null. */
export function readAccepted(root, { tip = null, today = utcToday() } = {}) {
  const text = reading(ACCEPTED_FILE, () => {
    if (tip === null) return fileText(join(root, ACCEPTED_FILE));
    return read(root, 'ls-tree', tip, '--', ACCEPTED_FILE) ? read(root, 'cat-file', 'blob', `${tip}:${ACCEPTED_FILE}`) : null;
  });
  return parseAccepted(text, today);
}

/** One line per finding that nobody accepted. */
export const report = (findings, accepted) =>
  findings.filter((f) => !secretAccepted(accepted, f)).map((f) => `${f.where}  ${f.kind}  ${f.fingerprint}`);

/** What `npm run check:secrets` finds: the files as they are, and the commits of HEAD that are not on origin. */
export function checkWorktree(root, today = utcToday()) {
  const accepted = readAccepted(root, { today });
  const head = tryGit(root, 'rev-parse', '--verify', '--quiet', 'HEAD');
  return report([...scanFiles(root), ...(head ? scanCommits(root, head) : [])], accepted);
}

/**
 * Asked right before a push of `ref`: null to go on, else why nothing is pushed.
 * It never throws: a check that can't run holds the push back.
 */
export function pushBlock(root, ref, today = utcToday()) {
  try {
    const tip = reading(ref, () => read(root, 'rev-parse', '--verify', `${ref}^{commit}`).trim());
    const lines = report(scanCommits(root, tip), readAccepted(root, { tip, today }));
    if (!lines.length) return null;
    return [`nothing was pushed: the secrets check found something in the commits to send.`, ...lines, ADVICE].join('\n');
  } catch (error) {
    return `nothing was pushed: the secrets check could not run ${redact(error.message)}`;
  }
}
