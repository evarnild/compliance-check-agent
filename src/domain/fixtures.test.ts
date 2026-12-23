import { describe, expect, it } from 'vitest';
import { caseSchema, deviceSchema, requirementSchema } from './fixtures.ts';

const device = { name: 'Pump', class: 'IIb', is_active: true, has_software: true, is_sterile: false, version: '1.0' };
const requirement = {
  source: 'A law',
  reference: '1',
  version: '2026-01-01',
  text_paraphrase: 'It works.',
  applicability_rule: {},
};
const seedCase = {
  reference: '1',
  expected_verdict: 'met',
  reason: 'Stated.',
  expected_sections: [{ document: 'Manual', heading: 'Use' }],
  elements: [{ text: 'it works', section: { document: 'Manual', heading: 'Use' } }],
};

describe.each([
  ['deviceSchema', deviceSchema, device],
  ['requirementSchema', requirementSchema, requirement],
  ['caseSchema', caseSchema, seedCase],
] as const)('%s', (_name, schema, valid) => {
  it('accepts a complete entry', () => {
    expect(schema.safeParse(valid).success).toBe(true);
  });

  it('refuses an unknown key', () => {
    expect(schema.safeParse({ ...valid, extra: 1 }).success).toBe(false);
  });

  it.each(Object.keys(valid))('refuses an entry without %s', (key) => {
    const rest = Object.fromEntries(Object.entries(valid).filter(([name]) => name !== key));
    expect(schema.safeParse(rest).success).toBe(false);
  });
});

describe('forms', () => {
  it('takes a null section for an element with no support', () => {
    expect(caseSchema.safeParse({ ...seedCase, elements: [{ text: 'absent', section: null }] }).success).toBe(true);
  });

  it('refuses a text of only spaces', () => {
    expect(requirementSchema.safeParse({ ...requirement, text_paraphrase: '   ' }).success).toBe(false);
  });

  it('refuses an unknown key inside an element', () => {
    const elements = [{ text: 'x', section: null, note: 'y' }];
    expect(caseSchema.safeParse({ ...seedCase, elements }).success).toBe(false);
  });

  it('refuses an element that does not say whether it has a section', () => {
    expect(caseSchema.safeParse({ ...seedCase, elements: [{ text: 'x' }] }).success).toBe(false);
  });

  it.each(['is_active', 'has_software', 'is_sterile'])('takes %s only as true or false', (flag) => {
    expect(deviceSchema.safeParse({ ...device, [flag]: 'false' }).success).toBe(false);
  });

  it('takes only a verdict of the domain', () => {
    expect(caseSchema.safeParse({ ...seedCase, expected_verdict: 'mostly_met' }).success).toBe(false);
  });

  it('refuses an unknown key inside a section name', () => {
    const elements = [{ text: 'x', section: { document: 'Manual', heading: 'Use', line: 3 } }];
    expect(caseSchema.safeParse({ ...seedCase, elements }).success).toBe(false);
  });

  it('takes a consolidated version only as a date', () => {
    expect(requirementSchema.safeParse({ ...requirement, version: 'latest' }).success).toBe(false);
  });
});
