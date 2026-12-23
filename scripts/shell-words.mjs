// Splits the text of a Bash or PowerShell command into its simple commands and
// their words, as far as the git guard needs (git-guard-lib.mjs). It reads what
// agents write here, not the whole shell language. Pure.
//
// Returns `{ items, unclosed }`. An item is `{ words }` (one simple command,
// each word `{ value, quoted }`), or `{ open: true }` / `{ close: true }`
// around a bracket or a command substitution, whose commands come before the
// command that holds it. A substitution leaves `$()` in its word. `unclosed`
// says that a quote or a substitution never ended. Here-document bodies,
// comments and redirections are dropped.

const HEREDOC = /<<(-?)[ \t]*(?:'([^'\n]+)'|"([^"\n]+)"|\\?([A-Za-z_][\w.-]*))/y;
const PS_HERE_STRING = /@(['"])[ \t]*\n/y;
const REF_BRACES = /@\{[^\s{}]*\}/y; // stash@{0}, HEAD@{1}, @{u}
const REDIRECT = /[<>]+[&|]?/y;
const WORD_END = /^($|[\s;&|()<>])/;

export function splitCommands(text, dialect = 'bash') {
  const s = String(text).replace(/\r\n?/g, '\n');
  const ps = dialect === 'powershell';
  const escape = ps ? '`' : '\\';
  const items = [];
  let unclosed = false;
  let i = 0;

  const at = (re) => {
    re.lastIndex = i;
    return re.exec(s);
  };

  /** A bracketed list of commands, or a substitution (which must end). */
  function nested(end, mustEnd) {
    items.push({ open: true });
    list(end, mustEnd);
    items.push({ close: true });
  }

  function singleQuoted() {
    let out = '';
    for (i++; i < s.length; i++) {
      if (s[i] !== "'") out += s[i];
      else if (ps && s[i + 1] === "'") out += s[i++];
      else {
        i++;
        return out;
      }
    }
    unclosed = true;
    return out;
  }

  /** `$'…'`: a Bash string with backslash escapes. */
  function ansiQuoted() {
    let out = '';
    for (i += 2; i < s.length; i++) {
      if (s[i] === '\\') out += s[++i] ?? '';
      else if (s[i] === "'") {
        i++;
        return out;
      } else out += s[i];
    }
    unclosed = true;
    return out;
  }

  function doubleQuoted() {
    let out = '';
    i++;
    while (i < s.length) {
      const c = s[i];
      if (c === '"' && !(ps && s[i + 1] === '"')) {
        i++;
        return out;
      }
      if (c === '"') {
        out += '"';
        i += 2;
      } else if (c === escape && (ps || '"\\$`\n'.includes(s[i + 1]))) {
        if (s[i + 1] !== '\n') out += s[i + 1] ?? '';
        i += 2;
      } else if (c === '$' && s[i + 1] === '(') {
        out += '$()';
        i += 2;
        nested(')', true);
      } else if (c === '`') {
        out += '$()';
        i++;
        nested('`', true);
      } else {
        out += c;
        i++;
      }
    }
    unclosed = true;
    return out;
  }

  /** Reads commands until `end` (`)` or a backtick), or to the end of the text. */
  function list(end, mustEnd) {
    let words = [];
    let word = null;
    let redirect = false; // the next word is a redirection's target
    const heredocs = [];

    const add = (value, quoted = false) => {
      word ??= { value: '', quoted: false };
      word.value += value;
      word.quoted ||= quoted;
    };
    const endWord = () => {
      if (!word) return;
      if (redirect) redirect = false;
      else words.push(word);
      word = null;
    };
    const endCommand = () => {
      endWord();
      redirect = false;
      if (words.length) items.push({ words });
      words = [];
    };
    const skipHeredocs = () => {
      for (const { delimiter, tabs } of heredocs.splice(0)) {
        while (i < s.length) {
          const newline = s.indexOf('\n', i);
          const stop = newline < 0 ? s.length : newline;
          const line = tabs ? s.slice(i, stop).replace(/^\t+/, '') : s.slice(i, stop);
          if (end === ')' && line.startsWith(`${delimiter})`)) {
            i = s.indexOf(`${delimiter})`, i) + delimiter.length;
            break;
          }
          i = stop + 1;
          if (line === delimiter) break;
        }
      }
    };

    while (i < s.length) {
      const c = s[i];
      const next = s[i + 1];
      let m;
      if (c === end) {
        i++;
        endCommand();
        return;
      }
      if (c === ' ' || c === '\t') {
        endWord();
        i++;
      } else if (c === '\n') {
        endCommand();
        i++;
        skipHeredocs();
      } else if (c === '#' && !word) {
        const newline = s.indexOf('\n', i);
        i = newline < 0 ? s.length : newline;
      } else if (ps && c === '<' && next === '#') {
        const close = s.indexOf('#>', i + 2);
        i = close < 0 ? s.length : close + 2;
      } else if (ps && c === '@' && (m = at(PS_HERE_STRING))) {
        const close = s.indexOf(`\n${m[1]}@`, i + m[0].length - 1);
        if (close < 0) unclosed = true;
        add(s.slice(i + m[0].length, close < 0 ? s.length : close), true);
        i = close < 0 ? s.length : close + 3;
      } else if (c === escape) {
        if (next !== '\n') add(next ?? '');
        i += 2;
      } else if (c === "'") add(singleQuoted(), true);
      else if (c === '"') add(doubleQuoted(), true);
      else if (!ps && c === '$' && next === "'") add(ansiQuoted(), true);
      else if (c === '$' && next === '(') {
        add('$()');
        i += 2;
        nested(')', true);
      } else if (c === '`') {
        add('$()');
        i++;
        nested('`', true);
      } else if (c === '$' && next === '{') {
        const close = s.indexOf('}', i);
        const stop = close < 0 ? s.length : close + 1;
        add(s.slice(i, stop));
        i = stop;
      } else if (c === '@' && (m = at(REF_BRACES))) {
        add(m[0]);
        i += m[0].length;
      } else if (!ps && c === '<' && next === '<' && s[i + 2] !== '<' && (m = at(HEREDOC))) {
        endWord();
        heredocs.push({ delimiter: m[2] ?? m[3] ?? m[4], tabs: m[1] === '-' });
        i += m[0].length;
      } else if (c === '<' || c === '>') {
        if (word && !word.quoted && /^(\d+|\*)$/.test(word.value)) word = null; // the 2 of 2>
        else endWord();
        i += at(REDIRECT)[0].length;
        redirect = true;
      } else if (c === '&' && next === '>') {
        endWord();
        i++;
      } else if (c === '(') {
        endCommand();
        i++;
        nested(')', false);
      } else if (';&|)'.includes(c) || ((c === '{' || c === '}') && (ps || (!word && WORD_END.test(next ?? ''))))) {
        // in Bash a brace groups only as a word of its own: `-I{}` and `^{commit}` are words
        endCommand();
        i++;
      } else {
        add(c);
        i++;
      }
    }
    if (mustEnd) unclosed = true;
    endCommand();
  }

  list(null, false);
  return { items, unclosed };
}
