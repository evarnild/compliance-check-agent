// The forms of the fixture files: the device, its requirements and the seed
// cases (§2 spec, B1 and B4-B6). Every object is strict: an unknown key fails.
// What the entries say about each other is checked in fixture-checks.ts.
import { z } from 'zod';
import { DEVICE_CLASSES, ruleSchema } from './applicability.ts';
import { VERDICTS } from './vocabulary.ts';

const text = z.string().trim().min(1);

export const deviceSchema = z.strictObject({
  name: text,
  class: z.enum(DEVICE_CLASSES),
  is_active: z.boolean(),
  has_software: z.boolean(),
  is_sterile: z.boolean(),
  version: text,
});
export type Device = z.infer<typeof deviceSchema>;

export const requirementSchema = z.strictObject({
  source: text,
  reference: text,
  /** The date of the consolidated text the paraphrase was written from. */
  version: z.iso.date(),
  text_paraphrase: text,
  applicability_rule: ruleSchema,
});
export type Requirement = z.infer<typeof requirementSchema>;

// A section is named by its document's title and its heading; step 3 turns the
// names into ids.
const sectionNameSchema = z.strictObject({ document: text, heading: text });
export type SectionName = z.infer<typeof sectionNameSchema>;

export const caseSchema = z.strictObject({
  reference: text,
  expected_verdict: z.enum(VERDICTS),
  reason: text,
  expected_sections: z.array(sectionNameSchema),
  elements: z.array(z.strictObject({ text, section: sectionNameSchema.nullable() })),
});
export type SeedCase = z.infer<typeof caseSchema>;
