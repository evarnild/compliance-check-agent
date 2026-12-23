// What the fixture files say the database should hold (§3 spec, B1, B2 and B6).
// The files have passed checkFixtures; storing this is src/ingest/load.ts's job.
import type { FixtureSources } from './fixture-checks.ts';
import { caseSchema, deviceSchema, requirementSchema, type Device, type SectionName } from './fixtures.ts';
import { parseDocument, type Section } from './markdown.ts';
import type { Verdict } from './vocabulary.ts';

export interface DocumentContent {
  title: string;
  version: string;
  /** LF line ends, no byte order mark: what is hashed, and what offsets count in. */
  text: string;
  sections: Section[];
}

export interface RequirementContent {
  source: string;
  reference: string;
  version: string;
  text_paraphrase: string;
  /** The rule as JSON text, as the database keeps it. */
  applicability_rule: string;
}

export interface CaseContent {
  requirement: RequirementContent;
  verdict: Verdict;
  sections: SectionName[];
}

export interface FixtureContent {
  device: Device;
  documents: DocumentContent[];
  requirements: RequirementContent[];
  cases: CaseContent[];
}

export function fixtureContent(sources: FixtureSources): FixtureContent {
  const requirements = requirementSchema.array().parse(sources.requirements).map((r) => ({
    ...r,
    applicability_rule: JSON.stringify(r.applicability_rule),
  }));
  const cases = caseSchema.array().parse(sources.cases).map((seed) => {
    const requirement = requirements.find((r) => r.reference === seed.reference);
    if (!requirement) throw new Error(`case ${seed.reference}: unknown requirement`);
    return { requirement, verdict: seed.expected_verdict, sections: seed.expected_sections };
  });
  const documents = sources.documents.map(({ file, source }) => {
    const { title, version, text, sections } = parseDocument(source);
    if (title === null || version === null) throw new Error(`document ${file}: no title or version`);
    return { title, version, text, sections };
  });
  return { device: deviceSchema.parse(sources.device), documents, requirements, cases };
}
