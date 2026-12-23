// Reads the fixture files and runs the domain's forms and checks on them.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { checkFixtures, type FixtureSources } from '../domain/fixture-checks.ts';

const DEVICE_FOLDER = 'fixtures/flowsure-300';
const DEVICE_FILE = `${DEVICE_FOLDER}/device.json`;
const REQUIREMENTS_FILE = 'fixtures/requirements.json';
const CASES_FILE = 'evals/cases/flowsure-300.json';

/**
 * The content of the files below `root`, and every problem in them. A file that
 * can't be read is a problem, and the checks on its entries follow from that.
 */
export function loadFixtures(root: string): { sources: FixtureSources; problems: string[] } {
  const problems: string[] = [];
  const readJson = (file: string): unknown => {
    try {
      return JSON.parse(readFileSync(path.join(root, file), 'utf8'));
    } catch (error) {
      problems.push(`${file}: ${(error as Error).message}`);
      return undefined;
    }
  };
  const folder = path.join(root, DEVICE_FOLDER);
  const files = existsSync(folder) ? readdirSync(folder).filter((name) => name.endsWith('.md')).sort() : [];
  if (!files.length) problems.push(`${DEVICE_FOLDER}: no documents`);

  const sources: FixtureSources = {
    device: readJson(DEVICE_FILE),
    requirements: readJson(REQUIREMENTS_FILE),
    cases: readJson(CASES_FILE),
    documents: files.map((file) => ({ file, source: readFileSync(path.join(folder, file), 'utf8') })),
  };
  return { sources, problems: [...problems, ...checkFixtures(sources)] };
}
