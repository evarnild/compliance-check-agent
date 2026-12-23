// Finds what looks like a secret in a text and names it without showing it.
// Pure: no git, no fs. A value never leaves this file: callers get a kind, a
// line and a fingerprint (the start of the value's SHA-256).
import { createHash } from 'node:crypto';

// Also right after an escaped line break or a percent code, as JSON texts and addresses write them.
const ESCAPED = [
  '(?<=\\\\[nrt])|(?<=%[0-9A-Fa-f]{2})',
  // A Unicode escape, and a terminal colour code: raw, or as JSON writes it.
  '(?<=\\\\u[0-9A-Fa-f]{4})',
  '(?<=(?:\\x1b|\\\\u001[Bb])\\[[0-9;]{0,30}m)',
].join('|');
// Not inside a longer word: `risk-management-summary` holds `sk-`.
const START = `(?:(?<![A-Za-z0-9_-])|${ESCAPED})`;
const key = (body) => new RegExp(`${START}(?:${body})`, 'g');

// A name whose literal value is taken for a secret.
const NAME = '(?:api[_-]?key|secret[_-]?access[_-]?key|secret(?:[_-]?key)?|token|password|passwd)';
// What separates the name from its value: not `==`, `=>` or `::`.
const IS = '(?::=|=(?![=>~])|:(?![:=]))';
// What closes the name: a quote, which JSON inside JSON escapes, and a square bracket.
const CLOSERS = `(?:\\\\*["'\`\\]])*`;
// After the name: what closes it, and a type.
const NAMED = `${NAME}${CLOSERS}(?:[ \\t]*:[ \\t]*string)?[ \\t]*${IS}[ \\t]*`;
// A literal in quotes, on one line. A passphrase may hold spaces.
const QUOTED = '(?<quote>\\\\*["\'`])(?<value>(?:(?!\\k<quote>)[^\\n]){12,})\\k<quote>';

/** An unquoted value without what closes a list or a statement, or null when it is too short or is code. */
function unquoted(raw) {
  let value = raw;
  // Not past a stand-in: the brace of `${NAME}` is its own.
  while (!PLACEHOLDER.test(value) && /[,;)\]}\\]$/.test(value)) value = value.slice(0, -1);
  // A call, or a name followed by a property or a lookup.
  const code = value.includes('(') || /^[A-Za-z_$][\w$]*(?:\??\.|\[)/.test(value);
  return value.length >= 12 && !code ? value : null;
}

// One row per pattern: the kind, what matches and, when the match needs a
// second look, what of it is the value. A named group `value` is the secret;
// without one, the whole match is.
const PATTERNS = [
  ['anthropic-key', key('sk-ant-[A-Za-z0-9_-]{20,}')],
  ['voyage-key', key('pa-[A-Za-z0-9_-]{40,}')],
  ['openai-key', key('sk-(?:(?:proj|svcacct|admin)-[A-Za-z0-9_-]{32,}|[A-Za-z0-9]{32,})')],
  ['github-token', key('gh[pousr]_[A-Za-z0-9]{36,}|github_pat_[A-Za-z0-9_]{60,}')],
  ['aws-key', key('(?:AKIA|ASIA)[0-9A-Z]{16}(?![0-9A-Z])')],
  ['google-key', key('AIza[0-9A-Za-z_-]{35}')],
  ['slack-token', key('xox[abeoprs]-[A-Za-z0-9-]{10,}|xapp-[A-Za-z0-9-]{20,}')],
  ['npm-token', key('npm_[A-Za-z0-9]{36}')],
  // To the END line, so that two keys don't share a fingerprint; else the next line.
  ['private-key', /-----BEGIN [A-Z0-9 ]*PRIVATE KEY(?: BLOCK)?-----(?:[\s\S]{0,10000}?-----END [A-Z0-9 ]*-----|.*(?:\n.*)?)/g],
  ['web-token', key('eyJ[A-Za-z0-9_-]{8,}\\.eyJ[A-Za-z0-9_-]{4,}\\.[A-Za-z0-9_-]{10,}')],
  // The password runs to the last `@` before the path, the query, a quote or a space.
  [
    'address-password',
    new RegExp(`(?:(?<![A-Za-z0-9+.-])|${ESCAPED})[a-z][a-z0-9+.-]*:\\/\\/[^\\s:@/?#'"\`]*:(?<value>[^\\s/?#'"\`]{3,})@`, 'gi'),
  ],
  ['assigned-secret', new RegExp(`${NAMED}${QUOTED}`, 'gi')],
  // The same after `||` or `??`: the literal that is used when nothing else is set.
  // The middle stops after 1,000 characters, and reads no space twice: a long line stays quick.
  ['assigned-secret', new RegExp(`${NAME}${CLOSERS}(?:[ \\t]*${IS}[^\\n;,]{0,1000}?|[ \\t]*)(?:\\|\\||\\?\\?)=?[ \\t]*${QUOTED}`, 'gi')],
  // Without quotes: YAML, .env and shell files, and `NAME=value command`.
  ['assigned-secret', new RegExp(`${NAMED}(?<value>[^\\s"'\`]+)`, 'gi'), unquoted],
];

export const KINDS = [...new Set(PATTERNS.map(([kind]) => kind))];

// `$NAME`, `${…}`, `<…>`, or only `*` or `x`: stands for a value, is none.
const PLACEHOLDER = /^(?:\$[A-Za-z_]\w*|\$\{.*\}|<.*>|\*+|x+)$/i;

const fingerprint = (value) => createHash('sha256').update(value).digest('hex').slice(0, 12);

// In a TypeScript or JavaScript file an unquoted value is always code.
const CODE_FILE = /\.(?:ts|tsx|mts|cts|js|jsx|mjs|cjs)$/;

function* matches(text, file = '') {
  const code = CODE_FILE.test(file);
  for (const [kind, pattern, take = (value) => value] of PATTERNS) {
    if (code && take === unquoted) continue;
    for (const match of text.matchAll(pattern)) {
      const value = take(match.groups?.value ?? match[0]);
      // In backticks, `${…}` makes it a template, and a space or a comma first
      // is the text between two code spans of Markdown, not a literal.
      const notLiteral = match.groups?.quote?.endsWith('`') && (value.includes('${') || /^[\s,]/.test(value));
      if (value !== null && !PLACEHOLDER.test(value) && !notLiteral) yield { kind, value, index: match.index };
    }
  }
}

/**
 * `[{kind, line, fingerprint}]` in line order; `line` counts from 1. `file` is the name of the file the text
 * is from, and empty for every other text: a commit message, a name, an error.
 */
export function findSecrets(text, file = '') {
  const plain = text.replace(/\r\n/g, '\n');
  const lineAt = (index) => plain.slice(0, index).split('\n').length;
  return [...matches(plain, file)]
    .map(({ kind, value, index }) => ({ kind, line: lineAt(index), fingerprint: fingerprint(value) }))
    .sort((a, b) => a.line - b.line);
}

/** `text` with every value hidden: for a file name or an error message before it is printed. */
export function redact(text) {
  const plain = String(text).replace(/\r\n/g, '\n');
  // By position, all at once: hiding one value first could leave the ends of another that holds it.
  const spans = [];
  for (const { value } of matches(plain)) {
    for (let at = plain.indexOf(value); at !== -1; at = plain.indexOf(value, at + 1)) spans.push([at, at + value.length]);
  }
  spans.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
  let out = '';
  let done = 0;
  for (const [from, to] of spans) {
    if (from >= done) out += `${plain.slice(done, from)}<hidden>`;
    done = Math.max(done, to);
  }
  return out + plain.slice(done);
}
