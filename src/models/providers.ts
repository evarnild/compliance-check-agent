// The only file that builds a provider or reads a key (§3 spec, B16 and B17).
import { createAnthropic } from '@ai-sdk/anthropic';
import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import { createVoyage } from '@ai-sdk/voyage';
import { embedMany, type EmbeddingModel, type LanguageModel, type RerankingModel } from 'ai';
import { recordRequest, type EmbeddingModelName, type ModelName, type RerankerName, type Usage } from '../domain/model-catalog.ts';
import type { EmbeddingKind } from '../domain/vocabulary.ts';
import type { Embedder } from './embedder.ts';
import { providerError } from './provider-error.ts';

// Set here, so that no variable of the shell can send a key elsewhere.
const ANTHROPIC_URL = 'https://api.anthropic.com/v1';
const VOYAGE_URL = 'https://api.voyageai.com/v1';
const OLLAMA_URL = 'http://127.0.0.1:11434';

/**
 * More than the SDK's 2, to get over a short rate limit. It is not enough for a
 * Voyage account without a payment method (3 requests and 10,000 tokens a
 * minute): add one before a comparison.
 */
export const MAX_RETRIES = 5;

/** qwen3's documented form of a search query; its documents go in as they are. */
const QWEN_QUERY = 'Instruct: Given a web search query, retrieve relevant passages that answer the query\nQuery:';

/** A reranking model of the SDK's current kind, whose reply can be read on the way. */
export type RerankerModel = Extract<RerankingModel, { specificationVersion: 'v4' }>;

export type Reranker =
  | { kind: 'none'; name: 'none' }
  | { kind: 'ranker'; name: RerankerName; model: RerankerModel }
  | { kind: 'llm'; name: RerankerName; model: LanguageModel; providerOptions: { anthropic: { effort: 'low' } } };

export interface Providers {
  embedder: (name: EmbeddingModelName) => Embedder;
  reranker: (name: RerankerName) => Reranker;
  /** What is missing to call these models: keys, or Ollama and its model. */
  problems: (names: readonly ModelName[]) => Promise<string[]>;
}

export interface ProviderSettings {
  env: Record<string, string | undefined>;
  /** Where the tokens of every call are added up. */
  usage: Usage;
  /** For tests; the real one is the runtime's. */
  fetch?: typeof globalThis.fetch;
}

const KEYS = { voyage: 'VOYAGE_API_KEY', anthropic: 'ANTHROPIC_API_KEY' } as const;

/** `voyage:voyage-4-lite` is provider `voyage`, model `voyage-4-lite`. */
const split = (name: string) => {
  const at = name.indexOf(':');
  return { provider: name.slice(0, at), id: name.slice(at + 1) };
};

/** An embedder around an SDK model: the provider's way of telling a query from a document. */
export function embedderFor(name: EmbeddingModelName, model: EmbeddingModel, usage: Usage): Embedder {
  const { provider } = split(name);
  return {
    model: name,
    embed: async (kind: EmbeddingKind, values: string[]) => {
      const sent = provider === 'ollama' && kind === 'query' ? values.map((v) => QWEN_QUERY + v) : values;
      try {
        const result = await embedMany({
          model,
          values: sent,
          maxRetries: MAX_RETRIES,
          providerOptions: provider === 'voyage' ? { voyage: { inputType: kind, outputDimension: 1024 } } : undefined,
        });
        recordRequest(usage, name, result.usage.tokens);
        return result.embeddings;
      } catch (error) {
        recordRequest(usage, name);
        throw providerError(name, error);
      }
    },
  };
}

async function ollamaProblem(model: string, fetch: typeof globalThis.fetch): Promise<string | null> {
  try {
    const reply = await fetch(`${OLLAMA_URL}/api/tags`, { signal: AbortSignal.timeout(10_000) });
    const { models } = (await reply.json()) as { models: { name: string }[] };
    if (models.some((m) => m.name === model)) return null;
    return `Ollama doesn't have ${model}. Fetch it with \`ollama pull ${model}\`.`;
  } catch {
    return `Ollama isn't answering at ${OLLAMA_URL}. Install and start it, then \`ollama pull ${model}\`.`;
  }
}

export function createProviders({ env, usage, fetch }: ProviderSettings): Providers {
  // An empty key, never the SDK's own look into the environment.
  const voyage = () => createVoyage({ apiKey: env[KEYS.voyage] ?? '', baseURL: VOYAGE_URL, fetch });
  return {
    embedder(name) {
      const { provider, id } = split(name);
      const model =
        provider === 'voyage'
          ? voyage().embeddingModel(id)
          : createOpenAICompatible({ name: 'ollama', baseURL: `${OLLAMA_URL}/v1`, fetch }).embeddingModel(id);
      return embedderFor(name, model, usage);
    },
    reranker(name) {
      if (name === 'none') return { kind: 'none', name };
      const { provider, id } = split(name);
      if (provider === 'voyage') return { kind: 'ranker', name, model: voyage().rerankingModel(id) };
      const anthropic = createAnthropic({ apiKey: env[KEYS.anthropic] ?? '', baseURL: ANTHROPIC_URL, fetch });
      return { kind: 'llm', name, model: anthropic(id), providerOptions: { anthropic: { effort: 'low' } } };
    },
    async problems(names) {
      const problems = new Set<string>();
      for (const name of names) {
        const { provider, id } = split(name);
        if (provider === 'voyage' || provider === 'anthropic') {
          if (!env[KEYS[provider]]?.trim()) problems.add(`${name} needs ${KEYS[provider]}, which is not set.`);
        } else if (provider === 'ollama') {
          const problem = await ollamaProblem(id, fetch ?? globalThis.fetch);
          if (problem) problems.add(problem);
        }
      }
      return [...problems];
    },
  };
}
