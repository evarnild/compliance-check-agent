import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { worktreeRoot } from '../db/config.ts';
import type { Requirement, SeedCase } from '../domain/fixtures.ts';
import { parseDocument } from '../domain/markdown.ts';
import { loadFixtures } from './fixtures.ts';

const folders: string[] = [];
afterAll(() => folders.forEach((folder) => rmSync(folder, { recursive: true, force: true })));

/** A root with the given files, by their path below it. */
function rootWith(files: Record<string, string>): string {
  const root = mkdtempSync(path.join(tmpdir(), 'cca-fixtures-'));
  folders.push(root);
  for (const [name, content] of Object.entries(files)) {
    mkdirSync(path.dirname(path.join(root, name)), { recursive: true });
    writeFileSync(path.join(root, name), content);
  }
  return root;
}

describe('loadFixtures', () => {
  it('names each file it cannot read, and a folder without documents', () => {
    const { problems } = loadFixtures(rootWith({ 'fixtures/flowsure-300/device.json': '{' }));
    expect(problems).toEqual(
      expect.arrayContaining([
        expect.stringMatching(/^fixtures\/flowsure-300\/device\.json: /),
        expect.stringMatching(/^fixtures\/requirements\.json: /),
        expect.stringMatching(/^evals\/cases\/flowsure-300\.json: /),
        'fixtures/flowsure-300: no documents',
      ]),
    );
  });

  it('runs the checks on what it read', () => {
    const { problems, sources } = loadFixtures(
      rootWith({
        'fixtures/flowsure-300/device.json': '{}',
        'fixtures/flowsure-300/manual.md': '# Manual\n',
        'fixtures/requirements.json': '[]',
        'evals/cases/flowsure-300.json': '[]',
      }),
    );
    expect(sources.documents).toEqual([{ file: 'manual.md', source: '# Manual\n' }]);
    expect(problems).toContain('document manual.md: no "Version: x.y" line under the title');
    expect(problems).toContainEqual(expect.stringMatching(/^device: /));
  });
});

describe('the shipped fixtures', () => {
  const { sources, problems } = loadFixtures(worktreeRoot);
  const references = [
    ...['3', '4', '5', '6', '7', '8', '11.4', '11.5', '14.1', '17.1', '17.2', '17.4'],
    ...['18.1', '18.2', '18.3', '18.6', '18.7', '18.8', '20.6', '21.1', '21.2', '23.1(d)', '23.3', '23.4(z)'],
  ];

  it('pass every check', () => {
    expect(problems).toEqual([]);
  });

  it('are the pump and its six documents', () => {
    expect(sources.device).toEqual({
      name: 'FlowSure 300',
      class: 'IIb',
      is_active: true,
      has_software: true,
      is_sterile: false,
      version: expect.any(String),
    });
    expect(sources.documents.map((d) => parseDocument(d.source).title).sort()).toEqual([
      'Clinical evaluation summary',
      'Device description',
      'Intended use',
      'Labelling and instructions for use',
      'Risk management summary',
      'Software description',
    ]);
  });

  it('hold the 24 requirements of the spec', () => {
    expect((sources.requirements as Requirement[]).map((r) => r.reference)).toEqual(references);
  });

  it('judge the planned number of elements, with the planned number supported', () => {
    const elements = (sources.cases as SeedCase[]).flatMap((c) => c.elements);
    expect([elements.length, elements.filter((e) => e.section !== null).length]).toEqual([45, 34]);
  });

  it('expect the planned number of each verdict', () => {
    const count: Record<string, number> = {};
    for (const { expected_verdict } of sources.cases as SeedCase[]) count[expected_verdict] = (count[expected_verdict] ?? 0) + 1;
    expect(count).toEqual({ met: 13, partly_met: 4, missing: 4, not_applicable: 3 });
  });
});
