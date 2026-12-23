// The logic behind `npm run ingest`; src/cli/ingest.ts is the thin entry point.
import { resolveChoice, usageLines } from '../domain/model-catalog.ts';
import { embeddedLines, errorMessage, requireModels, type ModelRunDeps } from './model-run.ts';

const USAGE = 'usage: npm run ingest';

export async function runIngest(argv: readonly string[], deps: ModelRunDeps): Promise<number> {
  if (argv.length) {
    deps.error(USAGE);
    return 1;
  }
  try {
    const { embedding } = resolveChoice(deps.env);
    const embedder = deps.providers.embedder(embedding);
    const { written, embedded } = await deps.load([embedder], (needed) => requireModels(deps.providers, needed.length ? [embedding] : []));
    if (!written && !Object.keys(embedded).length) {
      deps.log(`Nothing to do: the database holds the files already, and every text has its ${embedding} embedding.`);
      return 0;
    }
    deps.log(`Loaded: ${written} rows written.`);
    embeddedLines(embedded).forEach(deps.log);
    return 0;
  } catch (error) {
    deps.error(errorMessage(error));
    return 1;
  } finally {
    // Also after a failure: what was sent was paid for.
    if (Object.keys(deps.usage).length) usageLines(deps.usage).forEach(deps.log);
  }
}
