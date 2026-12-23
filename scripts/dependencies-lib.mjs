// Judges an `npm audit --json` answer (report version 2) against the lockfile
// and the one the change started from. Pure: no git, no fs, no npm.
import { vulnerabilityAccepted } from './accepted-lib.mjs';

const SEVERITIES = ['info', 'low', 'moderate', 'high', 'critical'];
const BLOCKING = new Set(['high', 'critical']);

// ---- versions -----------------------------------------------------------------

function parseVersion(text) {
  const m = /^v?(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?(?:\+[0-9A-Za-z.-]+)?$/.exec(text);
  return m && { numbers: [Number(m[1]), Number(m[2]), Number(m[3])], pre: m[4] };
}

function compare(a, b) {
  for (let i = 0; i < 3; i += 1) if (a.numbers[i] !== b.numbers[i]) return a.numbers[i] - b.numbers[i];
  if (!a.pre || !b.pre) return a.pre ? -1 : b.pre ? 1 : 0; // a release is after its pre-releases
  return a.pre.localeCompare(b.pre, 'en', { numeric: true });
}

const HOLDS = { '<': (c) => c < 0, '<=': (c) => c <= 0, '>': (c) => c > 0, '>=': (c) => c >= 0, '=': (c) => c === 0 };

/** One `||` part of a range: whether it holds `v`. A part with a form not read here holds it. */
function holds(v, part) {
  const bounds = part
    .trim()
    // `< 2.0.0` is `<2.0.0`.
    .replace(/(<=|>=|<|>|=)\s+/g, '$1')
    .split(/\s+/)
    .map((text) => {
      const m = /^(<=|>=|<|>|=)?(.+)$/.exec(text);
      const bound = m && parseVersion(m[2]);
      return bound && { operator: m[1] ?? '=', bound };
    });
  return bounds.some((b) => !b) || bounds.every((b) => HOLDS[b.operator](compare(v, b.bound)));
}

/** Whether `version` is in an advisory's `range`. A form not read here counts as in it. */
export function inRange(version, range) {
  const v = parseVersion(version);
  if (!v || typeof range !== 'string') return true;
  return range.split('||').some((part) => holds(v, part));
}

// ---- what npm and the lockfile say --------------------------------------------

/**
 * The advisories of npm's answer, one per advisory and package: a package that
 * is only affected through another is not counted again. Null when the answer
 * is missing, is an error or has a form not known here.
 */
export function parseAudit(text) {
  let answer;
  try {
    answer = JSON.parse(text);
  } catch {
    return null;
  }
  const listed = answer?.vulnerabilities;
  if (answer?.auditReportVersion !== 2 || !listed || typeof listed !== 'object') return null;
  const found = new Map();
  for (const [name, entry] of Object.entries(listed)) {
    if (!Array.isArray(entry?.via) || !Array.isArray(entry.nodes)) return null;
    for (const via of entry.via) {
      if (typeof via === 'string') {
        if (!Object.hasOwn(listed, via)) return null;
        continue;
      }
      const advisory = /GHSA-[\w-]+$/.exec(via?.url ?? '')?.[0] ?? (via?.source ? String(via.source) : null);
      if (!advisory || !SEVERITIES.includes(via.severity)) return null;
      found.set(`${advisory} ${name}`, { advisory, package: name, severity: via.severity, range: via.range, nodes: entry.nodes, fix: entry.fixAvailable });
    }
  }
  if (!found.size && Object.keys(listed).length) return null;
  return [...found.values()];
}

/** A lockfile's packages by their folder: `Map` of `{name, version}`. Throws on text that is none. */
export function lockedPackages(text) {
  let packages;
  try {
    packages = JSON.parse(text)?.packages;
  } catch {
    // The parser's own message quotes the file, and a cut-off value can't be recognised in it.
    throw new Error('package-lock.json is not valid JSON');
  }
  if (!packages || typeof packages !== 'object') throw new Error('package-lock.json lists no "packages"');
  const byFolder = new Map();
  for (const [folder, p] of Object.entries(packages)) {
    if (!folder || !p.version) continue;
    byFolder.set(folder, { name: p.name ?? folder.slice(folder.lastIndexOf('node_modules/') + 'node_modules/'.length), version: p.version });
  }
  return byFolder;
}

// ---- the verdict ----------------------------------------------------------------

// Text from outside goes to a terminal.
const plain = (text) => String(text).replace(/[^\w.@/:+~^<>=|() -]/g, '?');

function fixText({ fix, range, package: name }, versions) {
  if (fix && typeof fix === 'object') return `fixed by ${plain(fix.name)}@${plain(fix.version)}`;
  // The upper bound of the part of the range that holds an installed version.
  const bounds = String(range ?? '')
    .split('||')
    .filter((part) => versions.some((p) => inRange(p.version, part)))
    .map((part) => /(?:^|\s)<\s*(\d[\w.+-]*)/.exec(part)?.[1])
    .filter(Boolean);
  if (bounds.length) return `fixed in ${bounds.map((bound) => `${plain(name)}@${plain(bound)}`).join(', ')}`;
  return fix ? 'fixed by npm audit fix' : 'no fix yet';
}

/** One advisory: its versions, whether the change adds one of them, and whether that fails. */
function judgeOne(a, { lock, base, accepted, today }) {
  const at = a.nodes.map((folder) => lock.get(folder) ?? { name: a.package, version: 'unknown' });
  const inIt = at.filter((p) => inRange(p.version, a.range));
  const versions = [...new Map((inIt.length ? inIt : at).map((p) => [p.version, p])).values()];
  const added = versions.filter((p) => !base?.has(`${p.name}@${p.version}`));
  const ok = vulnerabilityAccepted(accepted, a, today);
  const expired = !ok && accepted.some((e) => e.type === 'vulnerability' && e.advisory === a.advisory && e.package === a.package);
  const status = ok ? 'accepted' : BLOCKING.has(a.severity) && added.length ? 'FAIL' : 'warning';
  const shown = versions.map((p) => `${plain(p.version)}${added.includes(p) ? ' (added here)' : ''}`).join(', ');
  const note = expired ? '  (its acceptance has expired)' : '';
  return { status, severity: a.severity, line: `${status}  ${a.severity}  ${plain(a.package)} ${shown}  ${plain(a.advisory)}  ${fixText(a, versions)}${note}` };
}

/**
 * `advisories` from parseAudit, `lock` from lockedPackages, `base` a Set of
 * `name@version` or null (then everything is new), `changed` whether the
 * lockfile differs from the base's. Returns `{lines, warnings, failed}`.
 */
export function judge({ advisories, lock, base, changed, accepted, today }) {
  if (advisories === null) {
    const why = 'not checked: npm could not be reached, or its answer could not be read';
    return changed
      ? { lines: [`FAIL  ${why}; package-lock.json changed, so this fails`], warnings: 0, failed: true }
      : { lines: [`warning  ${why}`], warnings: 1, failed: false };
  }
  const judged = advisories
    .map((a) => judgeOne(a, { lock, base, accepted, today }))
    .sort((a, b) => (a.status === 'FAIL' ? 0 : 1) - (b.status === 'FAIL' ? 0 : 1) || SEVERITIES.indexOf(b.severity) - SEVERITIES.indexOf(a.severity));
  return {
    lines: judged.map((j) => j.line),
    warnings: judged.filter((j) => j.status === 'warning').length,
    failed: judged.some((j) => j.status === 'FAIL'),
  };
}
