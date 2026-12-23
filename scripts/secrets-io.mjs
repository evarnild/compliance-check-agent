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

/** The findings in `text`, each placed by `where(line)`. */
const found = (text, where) => findSecrets(text).map(({ kind, line, fingerprint }) => ({ where: where(line), kind, fingerprint }));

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
  const bytes = readFileSync(path);
  return bytes.includes(0) ? null : bytes.toString('utf8');
}

/** Files Git tracks and new files it does not ignore, as they are now. */
export function scanFiles(root) {
  const names = new Set(read(root, 'ls-files', '-z', '--cached', '--others', '--exclude-standard').split('\0').filter(Boolean));
  return [...names].flatMap((name) => {
    const text = reading(name, () => fileText(join(root, name)));
    return text === null ? [] : found(text, (line) => `${redact(name)}:${line}`);
  });
}

/**
 * The added lines of `git log -p -c -U0` output, as blocks of neighbouring
 * lines: `[{commit, file, start, text}]`. In a merge only a line that no parent
 * has counts (a `+` in every column); the others are their own commit's.
 */
export function addedBlocks(log) {
  const blocks = [];
  let commit = '';
  let file = '';
  let columns = 0; // 0: outside a hunk
  let line = 0;
  let block = null;
  let section = blocks.length; // where this file's blocks begin
  let binary = false;
  const endFile = () => {
    if (binary) blocks.length = section;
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
  return blocks;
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

  // --text: a `.gitattributes` line can't hide a file. Renames and prefixes are fixed, whatever the config says.
  const diff = log('-p', '-c', '-U0', '--root', '-M', '--text', '--no-textconv', '--no-ext-diff', '--no-color', '--src-prefix=a/', '--dst-prefix=b/', '--format=%x00%H');
  const lines = addedBlocks(diff).flatMap(({ commit, file, start, text }) =>
    found(text, (line) => `commit ${short(commit)}, ${redact(file)}:${start + line - 1}`),
  );
  return [...messages, ...lines];
}

/** The accepted findings as `tip` holds them, or as the working tree does when `tip` is null. */
export function readAccepted(root, tip = null) {
  return parseAccepted(
    reading(ACCEPTED_FILE, () => {
      if (tip === null) return fileText(join(root, ACCEPTED_FILE));
      return read(root, 'ls-tree', tip, '--', ACCEPTED_FILE) ? read(root, 'cat-file', 'blob', `${tip}:${ACCEPTED_FILE}`) : null;
    }),
  );
}

/** One line per finding that nobody accepted. */
export const report = (findings, accepted) =>
  findings.filter((f) => !secretAccepted(accepted, f)).map((f) => `${f.where}  ${f.kind}  ${f.fingerprint}`);

/** What `npm run check:secrets` finds: the files as they are, and the commits of HEAD that are not on origin. */
export function checkWorktree(root) {
  const accepted = readAccepted(root);
  const head = tryGit(root, 'rev-parse', '--verify', '--quiet', 'HEAD');
  return report([...scanFiles(root), ...(head ? scanCommits(root, head) : [])], accepted);
}

/**
 * Asked right before a push of `ref`: null to go on, else why nothing is pushed.
 * It never throws: a check that can't run holds the push back.
 */
export function pushBlock(root, ref) {
  try {
    const tip = reading(ref, () => read(root, 'rev-parse', '--verify', `${ref}^{commit}`).trim());
    const lines = report(scanCommits(root, tip), readAccepted(root, tip));
    if (!lines.length) return null;
    return [`nothing was pushed: the secrets check found something in the commits to send.`, ...lines, ADVICE].join('\n');
  } catch (error) {
    return `nothing was pushed: the secrets check could not run ${redact(error.message)}`;
  }
}
