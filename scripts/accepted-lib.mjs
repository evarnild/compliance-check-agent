// The accepted findings (`accepted-findings.json`): reading, checking and asking.
// Pure: no git, no fs. Only a maintainer's words add an entry (CLAUDE.md).
// No message here quotes the file: it could hold the very value it was meant
// to leave out.
import { KINDS, redact } from './secrets-lib.mjs';

export const ACCEPTED_FILE = 'accepted-findings.json';

/** A vulnerability counts again after this many days. */
export const VULNERABILITY_DAYS = 90;

const FIELDS = {
  secret: ['type', 'kind', 'fingerprint', 'reason', 'date', 'by'],
  vulnerability: ['type', 'advisory', 'package', 'reason', 'date', 'by'],
};

const dayOf = (date) => {
  const ms = Date.parse(`${date}T00:00:00Z`);
  // The round trip refuses 2026-02-30.
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && !Number.isNaN(ms) && new Date(ms).toISOString().startsWith(date) ? ms / 86_400_000 : null;
};

function problem(entry, today) {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) return 'is not an object';
  if (!Object.hasOwn(FIELDS, entry.type)) return 'has a type other than "secret" or "vulnerability"';
  const fields = FIELDS[entry.type];
  const unknown = Object.keys(entry).find((name) => !fields.includes(name));
  if (unknown !== undefined) return `has an unknown field "${redact(unknown)}"`;
  const missing = fields.find((name) => typeof entry[name] !== 'string' || !entry[name].trim());
  if (missing) return `needs a text in "${missing}"`;
  if (dayOf(entry.date) === null) return 'has a "date" that is not a day as YYYY-MM-DD';
  // A mistyped year would keep a vulnerability accepted for longer than the 90 days.
  if (dayOf(entry.date) > dayOf(today)) return `has a "date" in the future (today is ${today}, UTC)`;
  if (entry.type === 'secret' && !KINDS.includes(entry.kind)) return `has a "kind" the check does not know (${KINDS.join(', ')})`;
  if (entry.type === 'secret' && !/^[0-9a-f]{12}$/.test(entry.fingerprint)) return 'has a "fingerprint" that is not 12 hexadecimal digits';
  return null;
}

/** The entries of the file's text; `null` (no file) is none. Throws on anything malformed. `today` is YYYY-MM-DD, UTC. */
export function parseAccepted(text, today) {
  if (text === null) return [];
  let entries;
  try {
    entries = JSON.parse(text);
  } catch {
    throw new Error(`${ACCEPTED_FILE} is not valid JSON`);
  }
  if (!Array.isArray(entries)) throw new Error(`${ACCEPTED_FILE} must hold a list of entries`);
  entries.forEach((entry, i) => {
    const wrong = problem(entry, today);
    if (wrong) throw new Error(`${ACCEPTED_FILE}: entry ${i + 1} ${wrong}`);
  });
  return entries;
}

export const secretAccepted = (entries, { kind, fingerprint }) =>
  entries.some((e) => e.type === 'secret' && e.kind === kind && e.fingerprint === fingerprint);

/** `today` is YYYY-MM-DD. */
export const vulnerabilityAccepted = (entries, { advisory, package: name }, today) =>
  entries.some(
    (e) => e.type === 'vulnerability' && e.advisory === advisory && e.package === name && dayOf(today) - dayOf(e.date) <= VULNERABILITY_DAYS,
  );
