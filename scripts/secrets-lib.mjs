// Finds what looks like a secret in a text and names it without showing it.
// Pure: no git, no fs. A value never leaves this file: callers get a kind, a
// line and a fingerprint (the start of the value's SHA-256).
import { createHash } from 'node:crypto';

// Not inside a longer word: `risk-management-summary` holds `sk-`.
const START = '(?<![A-Za-z0-9_-])';
const key = (body) => new RegExp(`${START}(?:${body})`, 'g');

// A name whose literal value is taken for a secret.
const NAME = 'api[_-]?key|secret(?:[_-]?key)?|token|password|passwd';

// One row per pattern: the kind and what matches. A named group `value` is the
// secret; without one, the whole match is.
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
  ['address-password', /(?<![A-Za-z0-9+.-])[a-z][a-z0-9+.-]*:\/\/[^\s:@/'"`]*:(?<value>[^\s@/'"`]+)@/gi],
  // A literal in quotes. Text with a space in it is a sentence, not a key.
  ['assigned-secret', new RegExp(`(?:${NAME})["']?(?:[ \\t]*:[ \\t]*string)?[ \\t]*(?::=|=|:)[ \\t]*(?<quote>["'\`])(?<value>(?:(?!\\k<quote>)\\S){12,})\\k<quote>`, 'gi')],
  // The same without quotes, as YAML, .env and shell files write it: a name in capitals that starts its line.
  [
    'assigned-secret',
    /^[ \t]*(?:-[ \t]+)?(?:export[ \t]+)?[A-Z0-9_]*(?:API_?KEY|SECRET(?:_KEY)?|TOKEN|PASSWORD|PASSWD)(?:=|:[ \t])[ \t]*(?<value>[^\s"'`#]{12,})[ \t]*(?:#.*)?$/gm,
  ],
];

export const KINDS = [...new Set(PATTERNS.map(([kind]) => kind))];

// `$NAME`, `${…}`, `<…>`, or only `*` or `x`: stands for a value, is none.
const PLACEHOLDER = /^(?:\$[A-Za-z_]\w*|\$\{.*\}|<.*>|\*+|x+)$/i;

const fingerprint = (value) => createHash('sha256').update(value).digest('hex').slice(0, 12);

function* matches(text) {
  for (const [kind, pattern] of PATTERNS) {
    for (const match of text.matchAll(pattern)) {
      const value = match.groups?.value ?? match[0];
      const interpolated = match.groups?.quote === '`' && value.includes('${');
      if (!PLACEHOLDER.test(value) && !interpolated) yield { kind, value, index: match.index };
    }
  }
}

/** `[{kind, line, fingerprint}]` in line order; `line` counts from 1. */
export function findSecrets(text) {
  const plain = text.replace(/\r\n/g, '\n');
  const lineAt = (index) => plain.slice(0, index).split('\n').length;
  return [...matches(plain)]
    .map(({ kind, value, index }) => ({ kind, line: lineAt(index), fingerprint: fingerprint(value) }))
    .sort((a, b) => a.line - b.line);
}

/** `text` with every value hidden: for a file name or an error message before it is printed. */
export function redact(text) {
  let out = String(text).replace(/\r\n/g, '\n');
  for (const { value } of [...matches(out)]) out = out.split(value).join('<hidden>');
  return out;
}
