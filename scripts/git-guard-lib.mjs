// Which shell commands the git guard refuses, and why (§14, intents/14-block-
// unsafe-git/spec.md). Pure: the caller says what a folder is. The guard is a
// safety net that reads a command's text, not a wall: a git call in a script,
// an alias or a variable is not seen.
import { posix } from 'node:path';
import { splitCommands } from './shell-words.mjs';

export const CLOSING = "Don't look for a way around. If a maintainer asked for this, give them the exact command to run themselves.";

const FLOWS = 'CLAUDE.md, "How work flows"';
const MERGING = 'REVIEW-POLICY.md, "Merging"';

/** One entry per refused form: what it is, what to use instead, which rule says so. */
export const REFUSALS = {
  push: { what: 'a push by hand', use: "Use `npm run push-branch -- <id>` for the intent's own branch.", rule: FLOWS },
  reset: { what: 'discards uncommitted work', use: 'Commit the work first, or use `git reset --soft <commit>`.', rule: FLOWS },
  clean: { what: 'deletes untracked files', use: 'List them with `git clean -n` and remove the files you mean by name.', rule: FLOWS },
  restore: { what: 'discards uncommitted work', use: 'Restore from a copy of the file; `git restore --staged <file>` only unstages.', rule: FLOWS },
  'checkout-discard': { what: 'discards uncommitted work', use: 'Restore from a copy of the file; `git restore --staged <file>` only unstages.', rule: FLOWS },
  'switch-discard': { what: 'discards uncommitted work', use: 'Commit the work first, then `git switch` without force, in a worktree.', rule: FLOWS },
  stash: { what: 'deletes stashed work', use: 'Keep the stash (`git stash list` shows it), or ask the maintainer.', rule: FLOWS },
  branch: { what: 'deletes or overwrites a branch', use: 'Leave the branch; `npm run deliver -- <id>` removes a merged one on a maintainer\'s request.', rule: MERGING },
  'worktree-remove': { what: 'removes a worktree with its uncommitted work', use: "Use `npm run spawn -- <id> --remove` on a maintainer's request.", rule: MERGING },
  rewrite: { what: "rewrites git's own records", use: 'Read them with `git reflog`, or ask the maintainer.', rule: FLOWS },
  'switch-main': { what: 'switches branches in the main checkout', use: "Work in the intent's worktree (`npm run spawn -- <id>`).", rule: FLOWS },
  merge: { what: 'a merge by hand in the main checkout', use: "Use `npm run deliver -- <id>` on a maintainer's request.", rule: MERGING },
  rebase: { what: 'a rebase in the main checkout', use: "Rebase in the intent's worktree (`npm run spawn -- <id>`).", rule: MERGING },
  'cherry-pick': { what: 'a cherry-pick in the main checkout', use: "Use `npm run deliver -- <id>` on a maintainer's request.", rule: MERGING },
  pull: { what: 'a pull that may merge in the main checkout', use: 'Use `git pull --ff-only`.', rule: MERGING },
};

/** The verbs a refusal can be about: what an unreadable command is searched for (B8). */
const GUARDED = /(?<![\w-])(push|reset|clean|restore|checkout|switch|stash|branch|worktree|update-ref|filter-branch|reflog|merge|rebase|cherry-pick|pull)(?![\w-])/;

/** Short options that take the rest of their group as a value, per verb. */
const VALUE_LETTERS = { clean: 'e', push: 'o', checkout: 'bB', switch: 'cC', branch: 'u', restore: 's' };

/** The options of one git call: `has('-f', '--force')`, short groups read letter by letter. */
function options(verb, args) {
  const found = new Set();
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === '--') break;
    if (verb === 'branch' && a === '--sort') i++; // its value may start with `-`
    if (a.startsWith('--')) found.add(a.split('=')[0]);
    else if (a.startsWith('-')) {
      for (const letter of a.slice(1)) {
        found.add(`-${letter}`);
        if (VALUE_LETTERS[verb]?.includes(letter)) break;
      }
    }
  }
  return (...names) => names.some((n) => found.has(n));
}

/** `{ id, mainOnly }` when this git call is one to refuse (B2, B3), else null. */
function ruleFor(verb, args) {
  const has = options(verb, args);
  const first = args.find((a) => !a.startsWith('-'));
  const anywhere = (id) => ({ id, mainOnly: false });
  const inMain = (id) => ({ id, mainOnly: true });
  switch (verb) {
    case 'push':
      return has('--dry-run', '-n') ? null : anywhere('push');
    case 'reset':
      return has('--hard', '--merge') ? anywhere('reset') : null;
    case 'clean':
      return has('--dry-run', '-n') ? null : anywhere('clean');
    case 'restore':
      return has('--staged', '-S') && !has('--worktree', '-W') ? null : anywhere('restore');
    case 'checkout':
      if (has('-B')) return anywhere('branch'); // overwrites a branch, as `branch -f` does (B2, A1)
      return has('--force', '-f') || args.some((a) => a === '--' || a === '.' || a === './') ? anywhere('checkout-discard') : inMain('switch-main');
    case 'switch':
      if (has('-C', '--force-create')) return anywhere('branch');
      return has('--force', '-f', '--discard-changes') ? anywhere('switch-discard') : inMain('switch-main');
    case 'stash':
      return args[0] === 'drop' || args[0] === 'clear' ? anywhere('stash') : null;
    case 'branch':
      return has('-d', '-D', '-f', '-M', '-C', '--delete', '--force') ? anywhere('branch') : null;
    case 'worktree':
      return args[0] === 'remove' && has('--force', '-f') ? anywhere('worktree-remove') : null;
    case 'update-ref':
    case 'filter-branch':
      return anywhere('rewrite');
    case 'reflog':
      return first === 'expire' || first === 'delete' ? anywhere('rewrite') : null;
    case 'merge':
    case 'rebase':
    case 'cherry-pick':
      return has('--abort') ? null : inMain(verb);
    case 'pull':
      return has('--ff-only') ? null : inMain('pull');
    default:
      return null;
  }
}

const basename = (value) => value.split(/[\\/]/).pop().toLowerCase().replace(/\.exe$/, '');
const ASSIGNMENT = /^([A-Za-z_]\w*)=(.*)$/s;
const PS_VARIABLE = /^\$((?:env:)?\w+)(?:=(.*))?$/is;
const GIT_FOLDER_VARIABLE = /^(env:)?GIT_(DIR|WORK_TREE)$/i;
const KEYWORDS = new Set(['then', 'do', 'else', 'elif', 'if', 'while', 'until', '!', 'time', 'builtin', 'command', 'export']);
const CHANGE_DIR = new Set(['cd', 'chdir', 'pushd', 'set-location', 'sl', 'push-location']);
const BACK = new Set(['popd', 'pop-location']);
const PRINTS = new Set(['echo', 'printf', 'grep', 'rg']);
const SHELLS = new Set(['bash', 'sh', 'zsh', 'dash']);

/** A path as `C:/…` or `/…`: backslashes, and Git Bash's `/c/…` on Windows. */
function slashes(path, win32) {
  const p = path.replace(/\\/g, '/');
  return win32 ? p.replace(/^\/(?:cygdrive\/)?([a-z])(?=\/|$)/i, (_, drive) => `${drive.toUpperCase()}:/`) : p;
}

/** A path as Bash reads it: on Windows, Git Bash's `/tmp` is the temporary folder. */
function bashPath(path, ctx) {
  const p = ctx.win32 && ctx.tmp ? path.replace(/^\/tmp(?=\/|$)/, () => ctx.tmp) : path;
  return slashes(p, ctx.win32);
}

/** `text` with its `$name` and `${name}` filled in, as far as `lookup` knows them. */
const fillVariables = (text, lookup) =>
  text.replace(/\$\{((?:env:)?\w+)\}|\$((?:env:)?\w+)/gi, (all, braced, plain) => lookup(braced ?? plain) ?? all);

/** `target` as a path, absolute or still relative, or null when it cannot be read from the text. */
function readPath(target, ctx) {
  const t = fillVariables(target.replace(/^~(?=$|[\\/])/, () => ctx.home), ctx.lookup);
  if (/[$*?{}]/.test(t) || t.startsWith('~')) return null; // braces: `-C {}` under xargs
  return ctx.ps ? slashes(t, ctx.win32) : bashPath(t, ctx);
}

// A folder is known only when the whole command has been read (a later `mkdir`
// counts), so it is kept as where it was reached from: a path, null when
// unreadable, or `{ to, from, moved }`, `moved` for a `cd` as opposed to `-C`.
const step = (from, target, ctx, moved) => ({ from, moved, to: target === null ? null : readPath(target, ctx) });

/**
 * The folder a node stands for. A `cd` to a folder that isn't there fails, and
 * the shell stays where it was (B4, A1), unless the command creates folders.
 */
function folderPath(node, keep) {
  if (node === null || typeof node === 'string') return node;
  if (node.path !== undefined) return node.path;
  const { from, moved, to } = node;
  let path = null;
  if (to !== null) {
    if (/^([a-z]:)?\//i.test(to)) path = posix.normalize(to);
    else {
      const base = folderPath(from, keep);
      if (base !== null) path = posix.join(base, to);
    }
  }
  if (path !== null && /^[a-z]:$/i.test(path)) path += '/'; // `C:` alone means the drive's current folder
  if (path !== null && moved && !keep(path)) path = folderPath(from, keep);
  node.path = path;
  return path;
}

/** The variables and folder of one shell, as the commands go by. */
function newScope(parent) {
  return { dir: parent.dir, vars: new Map(parent.vars), gitEnv: parent.gitEnv, back: [] };
}

/**
 * Every git call of `text` that a rule is about, as `{ rule, label, dir }` (dir
 * null when unreadable), pushed onto `out.calls`.
 */
function collect(text, dialect, start, ctx, out) {
  const { items, unclosed } = splitCommands(text, dialect);
  out.unclosed ||= unclosed;
  const ps = dialect === 'powershell';
  const key = (name) => (ps ? name.toLowerCase() : name);
  let scope = newScope(start);
  const outer = [];

  const assign = (name, value) => {
    if (GIT_FOLDER_VARIABLE.test(name)) scope.gitEnv = true;
    scope.vars.set(key(name), value);
  };
  const lookup = (name) => (name === 'HOME' ? ctx.home : scope.vars.get(key(name)));
  const folderCtx = { ...ctx, ps, lookup };
  const expand = (value) => fillVariables(value.replace(/^~(?=$|\/)/, () => ctx.home), lookup);

  for (const item of items) {
    // A bracket is a subshell in Bash, so its `cd` ends with it; PowerShell has one location.
    if (item.open || item.close) {
      if (ps) continue;
      if (item.open) {
        outer.push(scope);
        scope = newScope(scope);
      } else scope = outer.pop() ?? scope;
      continue;
    }
    let words = item.words;
    let values = words.map((w) => w.value);

    if (ps) {
      const m = PS_VARIABLE.exec(values[0]);
      const rest = m && (m[2] !== undefined ? [m[2], ...values.slice(1)] : values[1] === '=' ? values.slice(2) : null);
      // only a single word is plain text; `$x = git …` is a command, read below
      if (rest) assign(m[1], rest.length === 1 ? expand(rest[0]) : null);
      if (m?.[2] && !words[0].quoted) { // `$x=git …`: the command starts inside the first word
        words = [{ value: m[2], quoted: false }, ...words.slice(1)];
        values = words.map((w) => w.value);
      }
    }

    let from = 0;
    while (from < words.length && !words[from].quoted && KEYWORDS.has(values[from])) from++;
    const assignments = [];
    while (from < words.length && ASSIGNMENT.test(values[from])) assignments.push(ASSIGNMENT.exec(values[from++]));
    if (from === words.length) {
      // assignments alone set the shell's variables; before a command they are that command's only
      for (const [, name, value] of assignments) assign(name, expand(value));
      continue;
    }

    const command = values[from].toLowerCase();
    if (CHANGE_DIR.has(command)) {
      const target = values.slice(from + 1).find((v) => v === '-' || !v.startsWith('-'));
      if (command === 'pushd' || command === 'push-location') scope.back.push(scope.dir);
      if (target === '-' || (target === undefined && command === 'pushd')) scope.dir = null;
      else scope.dir = step(scope.dir, target ?? ctx.home, folderCtx, true);
      continue;
    }
    if (BACK.has(command)) {
      scope.dir = scope.back.pop() ?? null;
      continue;
    }

    if (command === 'mkdir' || (ps && (command === 'md' || (command === 'new-item' && values.some((v) => /(^|:)directory$/i.test(v)))))) {
      out.creates = true;
    }

    findCall(words, from, dialect, scope, folderCtx, out);
  }
}

/**
 * The git call of one simple command, or the commands a shell is handed. `from`
 * is the command's own word: quoted, it still names git (B5, A1); any other
 * quoted word is text.
 */
function findCall(words, from, dialect, scope, ctx, out) {
  for (let g = 0; g < words.length; g++) {
    const name = basename(words[g].value);
    if (words[g].quoted && !(g === from && name === 'git')) continue;
    if (PRINTS.has(name)) return; // what follows is text
    // only now are the words after it copied: doing so for every word is quadratic (F7)
    const after = () => words.slice(g + 1).map((w) => w.value);
    if (SHELLS.has(name)) {
      const rest = after();
      const c = rest.findIndex((a) => /^-[a-z]*c[a-z]*$/i.test(a));
      const script = c < 0 ? undefined : rest.slice(c + 1).find((a) => !a.startsWith('-'));
      if (script !== undefined) return collect(script, 'bash', scope, ctx, out);
    }
    if (name === 'powershell' || name === 'pwsh') {
      const rest = after();
      const c = rest.findIndex((a) => /^-c(o(m(m(a(nd?)?)?)?)?)?$/i.test(a));
      if (c >= 0) return collect(rest.slice(c + 1).join(' '), 'powershell', scope, ctx, out);
    }
    if (name === 'git') return readGit(words.slice(0, g), after(), scope, ctx, out);
  }
}

/** Reads git's own options, the verb and its arguments. */
function readGit(before, args, scope, ctx, out) {
  let dir = scope.dir;
  let hidden = scope.gitEnv || before.some((w) => /^GIT_(DIR|WORK_TREE)=/.test(w.value));
  let i = 0;
  for (; i < args.length && args[i].startsWith('-'); i++) {
    const [option] = args[i].split('=');
    if (option === '--git-dir' || option === '--work-tree') hidden = true;
    if (args[i] === '-C') dir = step(dir, args[++i] ?? '', ctx, false);
    else if (['-c', '--git-dir', '--work-tree', '--namespace', '--config-env'].includes(args[i])) i++;
  }
  const verb = args[i];
  const rest = args.slice(i + 1);
  if (verb === 'worktree' && rest[0] === 'add') out.worktreeAdd = true;
  if (verb === 'clone' || verb === 'init') out.creates = true;
  const rule = ruleFor(verb, rest);
  if (rule) out.calls.push({ ...rule, verb, args: rest, dir: hidden ? null : dir });
}

const refusal = (id, text) => ({ id, message: `git guard: refused ${text}\n${CLOSING}` });

/**
 * The verdict on one command: null to let it through, else `{ id, message }`.
 * `folder(dir)` returns `{ exists, inRepo, isMain }` and `exists(dir)` says only
 * whether the folder is there; they are asked only when a rule could apply.
 */
export function judge({ command, dialect = 'bash', cwd, home, tmp, folder, exists = (dir) => folder(dir).exists, platform = process.platform }) {
  const win32 = platform === 'win32';
  const ctx = { win32, home: slashes(home ?? '', win32), tmp: slashes(tmp ?? '', win32) };
  const out = { calls: [], unclosed: false, worktreeAdd: false, creates: false };
  const start = { dir: cwd ? posix.normalize(bashPath(cwd, ctx)) : null, vars: new Map(), gitEnv: false };
  collect(command, dialect, start, ctx, out);

  if (out.unclosed) {
    if (!/\bgit\b/i.test(command) || !GUARDED.test(command)) return null;
    return refusal('quoting', "a git command whose quoting can't be followed. Close the quote, or write the message to a file and use `git commit -F <file>`.");
  }

  // git is asked once per folder, however many calls act on it (plan S2)
  const answers = new Map();
  const about = (dir) => answers.get(dir) ?? answers.set(dir, folder(dir)).get(dir);
  // a folder that isn't there is kept when this command may make it
  const keep = (dir) => out.creates || out.worktreeAdd || exists(dir);
  for (const call of out.calls) {
    const { what, use, rule } = REFUSALS[call.id];
    const flag = call.args.find((a) => a.startsWith('-') || ['drop', 'clear', 'remove', 'expire', 'delete', '.'].includes(a));
    const label = `\`git ${call.verb}${flag ? ` ${flag}` : ''}\``;
    const unreadable = () =>
      refusal(call.id, `${label} (${what}): the folder it acts on can't be read, so write the path out (\`git -C <full path> …\`). Rule: ${rule}.`);
    const dir = folderPath(call.dir, keep);
    if (dir === null) return unreadable();
    const at = about(dir);
    if (!at.exists) {
      // a folder that isn't there yet is usually a clone made by this command; a new worktree is ours
      if (out.worktreeAdd) return unreadable();
      continue;
    }
    if (!at.inRepo || (call.mainOnly && !at.isMain)) continue;
    return refusal(call.id, `${label} (${what}). ${use} Rule: ${rule}.`);
  }
  return null;
}
