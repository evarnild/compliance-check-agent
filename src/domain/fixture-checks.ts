// Every check that holds the device file, the documents, the requirements and
// the seed cases together (§2 spec, B2, B4 and B8). Each message names the entry.
import type { z } from 'zod';
import { appliesTo } from './applicability.ts';
import { caseSchema, deviceSchema, requirementSchema, type Device, type Requirement, type SectionName, type SeedCase } from './fixtures.ts';
import { parseDocument } from './markdown.ts';
import { VERDICTS, type Verdict } from './vocabulary.ts';

const SECTIONS = { min: 4, max: 8 };
const SECTION_WORDS = { min: 60, max: 200 };
const PARAPHRASE_WORDS = 60;

/** The files' content as read: JSON values unchecked, documents as text. */
export interface FixtureSources {
  device: unknown;
  requirements: unknown;
  cases: unknown;
  documents: { file: string; source: string }[];
}

type Headings = Map<string, Set<string>>;

const countWords = (text: string) => text.split(/\s+/).filter(Boolean).length;
const sectionKey = (s: SectionName) => JSON.stringify([s.document, s.heading]);

function parse<T>(schema: z.ZodType<T>, value: unknown, entry: string, problems: string[]): T | null {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  for (const issue of result.error.issues) problems.push(`${entry}: ${issue.path.join('.') || 'entry'}: ${issue.message}`);
  return null;
}

/**
 * The entries of one list. An entry of the wrong form still counts under its
 * reference, so that one fault is not reported again as a missing entry.
 */
function parseList<T>(schema: z.ZodType<T>, value: unknown, kind: 'requirement' | 'case', problems: string[]) {
  if (!Array.isArray(value)) {
    problems.push(`${kind}s: not a list`);
    return [];
  }
  return value.map((raw: unknown, index) => {
    const named = (raw as { reference?: unknown } | null)?.reference;
    const reference = typeof named === 'string' && named ? named : null;
    return { reference, entry: parse(schema, raw, `${kind} ${reference ?? `#${index + 1}`}`, problems) };
  });
}

function checkDocuments(documents: FixtureSources['documents'], problems: string[]): Headings {
  const headings: Headings = new Map();
  const files = new Map<string, string>();
  for (const { file, source } of documents) {
    const parsed = parseDocument(source);
    const say = (message: string) => problems.push(`document ${file}: ${message}`);
    parsed.problems.forEach(say);
    const count = parsed.sections.length;
    if (count < SECTIONS.min || count > SECTIONS.max) say(`${count} sections, not ${SECTIONS.min} to ${SECTIONS.max}`);
    for (const { heading, text } of parsed.sections) {
      const words = countWords(text);
      if (words < SECTION_WORDS.min || words > SECTION_WORDS.max) {
        say(`section "${heading}" has ${words} words, not ${SECTION_WORDS.min} to ${SECTION_WORDS.max}`);
      }
    }
    if (parsed.title === null) continue;
    const other = files.get(parsed.title);
    if (other) say(`the title "${parsed.title}" is already ${other}'s`);
    else files.set(parsed.title, file);
    headings.set(parsed.title, new Set(parsed.sections.map((s) => s.heading)));
  }
  return headings;
}

/** All supported is `met`, some `partly_met`, none `missing` (B7). */
function verdictFrom(elements: SeedCase['elements']): Verdict {
  const supported = elements.filter((e) => e.section !== null).length;
  if (supported === elements.length) return 'met';
  return supported ? 'partly_met' : 'missing';
}

function checkCase(seed: SeedCase, applies: boolean | null, headings: Headings, problems: string[]): void {
  const say = (message: string) => problems.push(`case ${seed.reference}: ${message}`);
  const named = seed.elements.flatMap((e) => (e.section ? [e.section] : []));
  const unknown = new Set<string>();
  for (const { document, heading } of [...seed.expected_sections, ...named]) {
    const known = headings.get(document);
    if (!known) unknown.add(`unknown document "${document}"`);
    else if (!known.has(heading)) unknown.add(`unknown section "${heading}" in "${document}"`);
  }
  unknown.forEach(say);

  const notApplicable = seed.expected_verdict === 'not_applicable';
  if (applies !== null && applies === notApplicable) {
    say(
      applies
        ? 'not_applicable, but the requirement applies to this device'
        : 'the requirement does not apply to this device, so the verdict is not_applicable',
    );
    return;
  }
  if (notApplicable) {
    if (seed.elements.length || seed.expected_sections.length) say('a not_applicable case has no elements and no sections');
    return;
  }
  if (!seed.elements.length) return void say('an applicable case needs elements');
  const follows = verdictFrom(seed.elements);
  if (seed.expected_verdict !== follows) {
    say(`the verdict ${seed.expected_verdict} does not follow from its elements, which give ${follows}`);
  }
  const listed = seed.expected_sections.map(sectionKey);
  const wanted = new Set(named.map(sectionKey));
  // As long as the set and holding all of it: nothing missing, extra or twice.
  if (listed.length !== wanted.size || [...wanted].some((key) => !listed.includes(key))) {
    say('expected_sections differ from the sections its elements name');
  }
}

function countBy(references: (string | null)[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const reference of references) {
    if (reference !== null) counts.set(reference, (counts.get(reference) ?? 0) + 1);
  }
  return counts;
}

function checkPairs(
  device: Device | null,
  requirements: { reference: string | null; entry: Requirement | null }[],
  cases: { reference: string | null; entry: SeedCase | null }[],
  headings: Headings,
  problems: string[],
): void {
  const known = countBy(requirements.map((r) => r.reference));
  const covered = countBy(cases.map((c) => c.reference));
  for (const [reference, times] of known) {
    if (times > 1) problems.push(`requirement ${reference}: the reference is used ${times} times`);
    const count = covered.get(reference) ?? 0;
    if (count !== 1) problems.push(`requirement ${reference}: ${count ? `${count} cases` : 'no case'}`);
  }
  for (const { reference, entry } of cases) {
    if (reference !== null && !known.has(reference)) problems.push(`case ${reference}: unknown requirement`);
    if (!entry) continue;
    const rule = requirements.find((r) => r.reference === entry.reference)?.entry?.applicability_rule;
    checkCase(entry, device && rule ? appliesTo(rule, device) : null, headings, problems);
  }
}

/** Every problem in the set, not just the first. None means the files fit. */
export function checkFixtures(sources: FixtureSources): string[] {
  const problems: string[] = [];
  const device = parse(deviceSchema, sources.device, 'device', problems);
  const requirements = parseList(requirementSchema, sources.requirements, 'requirement', problems);
  const cases = parseList(caseSchema, sources.cases, 'case', problems);
  const headings = checkDocuments(sources.documents, problems);

  for (const { entry } of requirements) {
    if (!entry) continue;
    const words = countWords(entry.text_paraphrase);
    if (words > PARAPHRASE_WORDS) {
      problems.push(`requirement ${entry.reference}: the paraphrase has ${words} words, more than ${PARAPHRASE_WORDS}`);
    }
  }
  checkPairs(device, requirements, cases, headings, problems);
  for (const verdict of VERDICTS) {
    if (!cases.some((c) => c.entry?.expected_verdict === verdict)) problems.push(`cases: no case has the verdict ${verdict}`);
  }
  return problems;
}
