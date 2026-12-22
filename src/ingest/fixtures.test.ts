import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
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
