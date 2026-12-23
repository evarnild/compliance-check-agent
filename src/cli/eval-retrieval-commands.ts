// The logic behind `npm run eval:retrieval`; src/cli/eval-retrieval.ts is the
// thin entry point.
import { EMBEDDING_MODELS, RERANKERS, resolveChoice, usageLines, type EmbeddingModelName } from '../domain/model-catalog.ts';
import { renderReport, summaryLines, targetResult, type Measurement, type RouteResult } from '../domain/retrieval-report.ts';
import type { Reranker } from '../models/providers.ts';
import { PROMPT_VERSION } from '../retrieve/rerank.ts';
import { embeddedLines, errorMessage, requireModels, type ModelRunDeps } from './model-run.ts';

const USAGE = 'usage: npm run eval:retrieval [-- --compare]';

export interface EvalDeps extends ModelRunDeps {
  measure: (deviceId: string, embedding: EmbeddingModelName, rerankers: Reranker[]) => Promise<RouteResult[]>;
  /** Writes the report and returns its path. */
  writeReport: (file: string, content: string) => string;
  now: () => Date;
}

/** Such as `retrieval-2026-12-23T101500Z.md`: no colon, which Windows refuses. */
export const reportName = (at: Date) => `retrieval-${at.toISOString().replace(/\.\d+Z$/, 'Z').replaceAll(':', '')}.md`;

async function run(compare: boolean, deps: EvalDeps): Promise<number> {
  const configured = resolveChoice(deps.env);
  const embeddings = compare ? EMBEDDING_MODELS : [configured.embedding];
  const names = compare ? RERANKERS : [configured.reranker];
  const rerankers = names.map((name) => deps.providers.reranker(name));
  const at = deps.now();
  // Every key the run needs is checked before its first call.
  const { deviceId, embedded } = await deps.load(
    embeddings.map((name) => deps.providers.embedder(name)),
    (needed) => requireModels(deps.providers, [...embeddings.filter((name) => needed.includes(name)), ...names]),
  );
  embeddedLines(embedded).forEach(deps.log);
  const routes: RouteResult[] = [];
  for (const embedding of embeddings) routes.push(...(await deps.measure(deviceId, embedding, rerankers)));
  const measurement: Measurement = {
    at: at.toISOString(),
    promptVersion: PROMPT_VERSION,
    configured,
    compare,
    routes,
    usage: deps.usage,
  };
  const file = deps.writeReport(reportName(at), renderReport(measurement));
  summaryLines(measurement).forEach(deps.log);
  deps.log(`Report: ${file}`);
  return targetResult(measurement).met && !routes.some((r) => r.failure) ? 0 : 1;
}

export async function runEvalRetrieval(argv: readonly string[], deps: EvalDeps): Promise<number> {
  if (argv.length && argv.join(' ') !== '--compare') {
    deps.error(USAGE);
    return 1;
  }
  try {
    return await run(argv.length > 0, deps);
  } catch (error) {
    deps.error(errorMessage(error));
    // A run that fails halfway has spent tokens too.
    if (Object.keys(deps.usage).length) usageLines(deps.usage).forEach(deps.log);
    return 1;
  }
}
