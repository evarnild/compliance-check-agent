import { describe, expect, it } from 'vitest';
import { appliesTo, ruleSchema, type DeviceFacts } from './applicability.ts';

const pump: DeviceFacts = { class: 'IIb', is_active: true, has_software: true, is_sterile: false };

describe('appliesTo', () => {
  it('always applies an empty rule', () => {
    expect(appliesTo({}, pump)).toBe(true);
  });

  it.each(['is_active', 'has_software', 'is_sterile'] as const)('matches %s in both directions', (fact) => {
    for (const value of [true, false]) {
      expect(appliesTo({ [fact]: value }, { ...pump, [fact]: value })).toBe(true);
      expect(appliesTo({ [fact]: value }, { ...pump, [fact]: !value })).toBe(false);
    }
  });

  it('matches a class that is in the list, wherever it stands', () => {
    expect(appliesTo({ class: ['IIb', 'III'] }, pump)).toBe(true);
    expect(appliesTo({ class: ['III', 'IIb'] }, pump)).toBe(true);
    expect(appliesTo({ class: ['I', 'IIa'] }, pump)).toBe(false);
  });

  it('needs every fact of a rule to match', () => {
    expect(appliesTo({ is_active: true, has_software: true, class: ['IIb'] }, pump)).toBe(true);
    expect(appliesTo({ is_active: true, is_sterile: true }, pump)).toBe(false);
    expect(appliesTo({ is_sterile: true, is_active: true }, pump)).toBe(false);
    expect(appliesTo({ class: ['III'], is_active: true }, pump)).toBe(false);
  });
});

describe('ruleSchema', () => {
  it.each([{}, { class: ['IIb', 'III'] }, { is_active: true, has_software: false, is_sterile: true }])('accepts %j', (rule) => {
    expect(ruleSchema.safeParse(rule).success).toBe(true);
  });

  it.each([
    { is_implantable: true },
    { class: 'IIb' },
    { class: [] },
    { class: ['IV'] },
    { is_active: 'true' },
    null,
    [],
  ])('refuses %j', (rule) => {
    expect(ruleSchema.safeParse(rule).success).toBe(false);
  });
});
