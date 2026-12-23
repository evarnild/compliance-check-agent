// What the two commands that call models share.
import type { ModelName, Usage } from '../domain/model-catalog.ts';
import type { LoadOptions, LoadResult } from '../ingest/load.ts';
import type { Embedder } from '../models/embedder.ts';
import type { Providers } from '../models/providers.ts';

export interface ModelRunDeps {
  env: Record<string, string | undefined>;
  log: (line: string) => void;
  error: (line: string) => void;
  /** Where the providers add up their tokens. */
  usage: Usage;
  providers: Providers;
  /** Loads the fixture files, with these embedders (src/ingest/load.ts). */
  load: (embedders: Embedder[], beforeCalls: NonNullable<LoadOptions['beforeCalls']>) => Promise<LoadResult>;
}

/** Stops the run before its first call when a key or Ollama is missing (§3 spec, B17). */
export async function requireModels(providers: Providers, names: readonly ModelName[]): Promise<void> {
  const problems = await providers.problems(names);
  if (problems.length) throw new Error(problems.join('\n'));
}

export const embeddedLines = (embedded: LoadResult['embedded']) =>
  Object.entries(embedded).map(([model, count]) => `${count} texts embedded with ${model}.`);

/**
 * The message only, never the error object: a cause could carry a request.
 * Provider errors are already fixed text (src/models/provider-error.ts).
 */
export const errorMessage = (error: unknown) => (error instanceof Error ? error.message : String(error));
