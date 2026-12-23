import { describe, expect, it } from 'vitest';
import { parseDocument } from './markdown.ts';

const lines = [
  '# Manual',
  '',
  'Version: 1.2',
  '',
  '## Use',
  '',
  'Press start.',
  '',
  'Then wait.',
  '',
  '## Care',
  '',
  'Wipe it.',
  '',
];
const sample = lines.join('\n');
const parsed = {
  title: 'Manual',
  version: '1.2',
  text: sample,
  sections: [
    { heading: 'Use', text: 'Press start.\n\nThen wait.', start: 32, end: 56 },
    { heading: 'Care', text: 'Wipe it.', start: 67, end: 75 },
  ],
  problems: [],
};

const problemsOf = (source: string) => parseDocument(source).problems;
const replaced = (line: string, by: string) => sample.replace(line, by);

describe('parseDocument', () => {
  it('reads the title, the version and the sections', () => {
    expect(parseDocument(sample)).toEqual(parsed);
  });

  it('reads CRLF like LF, with or without a byte order mark', () => {
    expect(parseDocument(lines.join('\r\n'))).toEqual(parsed);
    expect(parseDocument(`\uFEFF${sample}`)).toEqual(parsed);
  });

  it.each([
    ['a missing title', replaced('# Manual\n', ''), 'no "# Title" line at the start'],
    ['a missing version', replaced('Version: 1.2\n', ''), 'no "Version: x.y" line under the title'],
    ['a version of another form', replaced('Version: 1.2', 'Version: draft'), 'no "Version: x.y" line under the title'],
    ['text before the first section', replaced('Version: 1.2', 'Version: 1.2\n\nA preface.'), 'line 5: text before the first section'],
    ['a deeper heading', replaced('Then wait.', '### Waiting'), 'line 9: only "##" headings may follow the title'],
    ['a much deeper heading', replaced('Then wait.', '  #### Waiting'), 'line 9: only "##" headings may follow the title'],
    ['a second title', replaced('## Care', '# Care'), 'line 11: only "##" headings may follow the title'],
    ['a repeated heading', replaced('## Care', '## Use'), 'line 11: the heading "Use" repeats'],
    ['an empty heading', replaced('## Care', '##'), 'line 11: a heading without text'],
  ])('reports %s', (_name, source, problem) => {
    expect(problemsOf(source)).toContain(problem);
  });

  it.each(['##Care', '  ##Care', '#Care', '###Care', '######Care'])('reports "%s", a heading without its space', (line) => {
    expect(problemsOf(replaced('## Care', line))).toEqual(['line 11: a heading needs a space after its "#"']);
  });

  it('does not take a "#" inside a line for a heading', () => {
    expect(problemsOf(replaced('Wipe it.', 'Wipe unit #2.'))).toEqual([]);
  });
});

// §3 spec, B2: `text.slice(start, end)` is the body, on either line end.
describe('the offsets of a section', () => {
  const awkward = [
    '# Manual',
    'Version: 1.0',
    '',
    '## Alarms',
    '',
    '   ',
    '  An alarm \u{1F514} sounds.  ',
    '',
    'It is loud.',
    '',
    '',
    '## Care',
    'Wipe it \u{1F9FD}.',
  ];
  const bodies = ['An alarm \u{1F514} sounds.  \n\nIt is loud.', 'Wipe it \u{1F9FD}.'];

  it.each([
    ['LF', awkward.join('\n')],
    ['CRLF', awkward.join('\r\n')],
    ['a byte order mark', `\uFEFF${awkward.join('\r\n')}\r\n`],
  ])('give each body exactly, with %s', (_name, source) => {
    const { text, sections } = parseDocument(source);
    expect(text.replace(/\n$/, '')).toBe(awkward.join('\n'));
    expect(sections.map((s) => s.text)).toEqual(bodies);
    expect(sections.map((s) => text.slice(s.start, s.end))).toEqual(bodies);
  });

  it('count JavaScript string positions, so an emoji is two', () => {
    const { sections } = parseDocument('# T\nVersion: 1.0\n## A\n\u{1F514}');
    expect(sections[0]!.end - sections[0]!.start).toBe(2);
  });

  it('give an empty body an empty range', () => {
    const { text, sections } = parseDocument('# T\nVersion: 1.0\n## A\n\n## B\nx');
    expect(text.slice(sections[0]!.start, sections[0]!.end)).toBe('');
    expect(sections[0]!.end).toBe(sections[0]!.start);
  });
});
