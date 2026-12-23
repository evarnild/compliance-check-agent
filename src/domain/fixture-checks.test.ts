import { describe, expect, it } from 'vitest';
import { checkFixtures, type FixtureSources } from './fixture-checks.ts';

const words = (count: number) => Array.from({ length: count }, (_, i) => `w${i}`).join(' ');

const source = (headings: string[], title = 'Manual', count = 60) =>
  [`# ${title}`, '', 'Version: 1.0', '', ...headings.flatMap((heading) => [`## ${heading}`, '', words(count), ''])].join('\n');

const HEADINGS = ['Use', 'Care', 'Alarms', 'Label'];
const use = { document: 'Manual', heading: 'Use' };
const care = { document: 'Manual', heading: 'Care' };

const requirement = (reference: string, rule: object = {}) => ({
  source: 'A law',
  reference,
  version: '2026-01-01',
  text_paraphrase: 'It works.',
  applicability_rule: rule,
});
const element = (section: object | null) => ({ text: 'an element', section });
const seedCase = (reference: string, verdict: string, sections: object[], elements: object[]) => ({
  reference,
  expected_verdict: verdict,
  reason: 'A reason.',
  expected_sections: sections,
  elements,
});

/** A small set that passes, with two `met` cases so that one can be broken alone. */
function valid() {
  return {
    device: { name: 'Pump', class: 'IIb', is_active: true, has_software: true, is_sterile: false, version: '1.0' },
    requirements: [requirement('1'), requirement('2'), requirement('3'), requirement('4'), requirement('5', { is_sterile: true })],
    cases: [
      seedCase('1', 'met', [use], [element(use)]),
      seedCase('2', 'met', [use, care], [element(use), element(care), element(use)]),
      seedCase('3', 'partly_met', [care], [element(care), element(null)]),
      seedCase('4', 'missing', [], [element(null)]),
      seedCase('5', 'not_applicable', [], []),
    ],
    documents: [{ file: 'manual.md', source: source(HEADINGS) }],
  };
}

type Sample = ReturnType<typeof valid>;
const check = (change: (sample: Sample) => void = () => {}) => {
  const sample = valid();
  change(sample);
  return checkFixtures(sample as FixtureSources);
};
const setCase = (index: number, change: object) => (sample: Sample) => {
  Object.assign(sample.cases[index]!, change);
};
const setDocument = (text: string) => (sample: Sample) => {
  sample.documents[0]!.source = text;
};

describe('checkFixtures', () => {
  it('gives no message for a valid set', () => {
    expect(check()).toEqual([]);
  });

  describe('forms', () => {
    it.each<[string, (sample: Sample) => void, RegExp]>([
      ['the device', (s) => Object.assign(s.device, { is_implantable: false }), /^device: .*is_implantable/],
      ['a requirement', (s) => Object.assign(s.requirements[1]!, { applicability_rule: { is_implantable: true } }), /^requirement 2: applicability_rule: /],
      ['a case', setCase(1, { reason: '' }), /^case 2: reason: /],
      ['a verdict outside the list', setCase(1, { expected_verdict: 'mostly_met' }), /^case 2: expected_verdict: /],
    ])('names %s that does not have the form', (_name, change, message) => {
      expect(check(change)).toEqual([expect.stringMatching(message)]);
    });

    it('names an entry without a reference by its position', () => {
      expect(check((s) => s.requirements.push({} as never))).toContainEqual(expect.stringMatching(/^requirement #6: /));
    });

    it.each(['requirements', 'cases'] as const)('refuses %s that are not a list', (key) => {
      expect(check((s) => Object.assign(s, { [key]: {} }))).toContain(`${key}: not a list`);
    });
  });

  describe('documents', () => {
    it('names the file of a broken document', () => {
      expect(check(setDocument(source(HEADINGS).replace('Version: 1.0\n', '')))).toEqual([
        'document manual.md: no "Version: x.y" line under the title',
      ]);
    });

    it.each([
      [3, ['document manual.md: 3 sections, not 4 to 8']],
      [4, []],
      [8, []],
      [9, ['document manual.md: 9 sections, not 4 to 8']],
    ])('takes %i sections or says why not', (count, messages) => {
      const headings = ['Use', 'Care', ...Array.from({ length: count - 2 }, (_, i) => `Extra ${i}`)];
      expect(check(setDocument(source(headings)))).toEqual(messages);
    });

    it.each([
      [59, false],
      [60, true],
      [200, true],
      [201, false],
    ])('judges a section of %i words', (count, passes) => {
      const text = source(HEADINGS).replace(`## Label\n\n${words(60)}`, `## Label\n\n${words(count)}`);
      expect(check(setDocument(text))).toEqual(passes ? [] : [`document manual.md: section "Label" has ${count} words, not 60 to 200`]);
    });

    it('counts words across line breaks', () => {
      const lines = words(201).replaceAll(' ', '\n');
      const text = source(HEADINGS).replace(`## Label\n\n${words(60)}`, `## Label\n\n${lines}`);
      expect(check(setDocument(text))).toEqual(['document manual.md: section "Label" has 201 words, not 60 to 200']);
    });

    it('refuses two documents with one title', () => {
      expect(check((s) => s.documents.push({ file: 'copy.md', source: source(HEADINGS) }))).toEqual([
        'document copy.md: the title "Manual" is already manual.md\'s',
      ]);
    });
  });

  describe('paraphrases and references', () => {
    it.each([
      [60, []],
      [61, ['requirement 1: the paraphrase has 61 words, more than 60']],
    ])('judges a paraphrase of %i words', (count, messages) => {
      expect(check((s) => Object.assign(s.requirements[0]!, { text_paraphrase: words(count) }))).toEqual(messages);
    });

    it('refuses a reference used twice', () => {
      expect(check((s) => s.requirements.push(requirement('1')))).toEqual(['requirement 1: the reference is used 2 times']);
    });
  });

  describe('cases against requirements and documents', () => {
    it('names a requirement without a case', () => {
      expect(check((s) => s.requirements.push(requirement('6')))).toEqual(['requirement 6: no case']);
    });

    it('names a requirement with two cases', () => {
      expect(check((s) => s.cases.push(structuredClone(s.cases[0]!)))).toEqual(['requirement 1: 2 cases']);
    });

    it('names a case for an unknown requirement', () => {
      expect(check((s) => s.cases.push(seedCase('9', 'met', [use], [element(use)])))).toEqual(['case 9: unknown requirement']);
    });

    it.each([
      ['document', { document: 'Leaflet', heading: 'Use' }, 'case 1: unknown document "Leaflet"'],
      ['section', { document: 'Manual', heading: 'Storage' }, 'case 1: unknown section "Storage" in "Manual"'],
    ])('names an unknown %s', (_name, section, message) => {
      expect(check(setCase(0, { expected_sections: [section], elements: [element(section)] }))).toEqual([message]);
    });

    it.each([
      ['all supported', 0, 'partly_met', 'met'],
      ['some supported', 2, 'met', 'partly_met'],
      ['some supported', 2, 'missing', 'partly_met'],
      ['none supported', 3, 'partly_met', 'missing'],
    ])('holds the verdict to its elements: %s', (_name, index, verdict, follows) => {
      const messages = check((s) => {
        s.cases[index]!.expected_verdict = verdict;
        // Keeps every verdict in the set, so only this fault shows.
        s.requirements.push(requirement('6'), requirement('7'), requirement('8'));
        s.cases.push(
          seedCase('6', 'met', [use], [element(use)]),
          seedCase('7', 'partly_met', [use], [element(use), element(null)]),
          seedCase('8', 'missing', [], [element(null)]),
        );
      });
      expect(messages).toEqual([`case ${index + 1}: the verdict ${verdict} does not follow from its elements, which give ${follows}`]);
    });

    it('refuses an applicable case without elements', () => {
      expect(check(setCase(0, { expected_sections: [], elements: [] }))).toEqual(['case 1: an applicable case needs elements']);
    });

    it.each([
      ['one is missing', [use]],
      ['one is extra', [use, care, { document: 'Manual', heading: 'Label' }]],
      ['one is listed twice', [use, care, care]],
      ['one is another', [use, { document: 'Manual', heading: 'Label' }]],
    ])('holds the sections to the elements: %s', (_name, sections) => {
      expect(check(setCase(1, { expected_sections: sections }))).toEqual([
        'case 2: expected_sections differ from the sections its elements name',
      ]);
    });

    it('tells two documents with the same headings apart', () => {
      const messages = check((s) => {
        s.documents.push({ file: 'leaflet.md', source: source(HEADINGS, 'Leaflet') });
        s.cases[0]!.expected_sections = [{ document: 'Leaflet', heading: 'Use' }];
      });
      expect(messages).toEqual(['case 1: expected_sections differ from the sections its elements name']);
    });

    it('does not mind the order of the sections', () => {
      expect(check(setCase(1, { expected_sections: [care, use] }))).toEqual([]);
    });
  });

  describe('applicability', () => {
    it('refuses not_applicable for a requirement that applies', () => {
      expect(check((s) => Object.assign(s.requirements[4]!, { applicability_rule: {} }))).toEqual([
        'case 5: not_applicable, but the requirement applies to this device',
      ]);
    });

    it('refuses a verdict for a requirement that does not apply', () => {
      expect(check((s) => Object.assign(s.requirements[0]!, { applicability_rule: { is_sterile: true } }))).toEqual([
        'case 1: the requirement does not apply to this device, so the verdict is not_applicable',
      ]);
    });

    it.each([
      ['elements', { elements: [element(null)] }],
      ['sections', { expected_sections: [use] }],
    ])('refuses %s on a not_applicable case', (_name, change) => {
      expect(check(setCase(4, change))).toEqual(['case 5: a not_applicable case has no elements and no sections']);
    });
  });

  it.each([
    ['met', [0, 1]],
    ['partly_met', [2]],
    ['missing', [3]],
    ['not_applicable', [4]],
  ])('says so when no case is %s', (verdict, indexes) => {
    const messages = check((s) => {
      for (const index of [...indexes].reverse()) {
        s.cases.splice(index, 1);
        s.requirements.splice(index, 1);
      }
    });
    expect(messages).toEqual([`cases: no case has the verdict ${verdict}`]);
  });
});
