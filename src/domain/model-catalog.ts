// The models the agent knows, their prices and the one place their choice is
// set (§3 spec, B16 and B18).

/** List prices of this day, linked in §3's spec. Free allowances are not deducted. */
export const PRICES_DATED = '2026-12-23';

export interface Tokens {
  input: number;
  output: number;
}

/** Dollars per million tokens. A model on this computer costs nothing. */
const PRICES = {
  'ollama:qwen3-embedding:0.6b': { input: 0, output: 0 },
  'voyage:voyage-4-large': { input: 0.12, output: 0 },
  'voyage:voyage-4-lite': { input: 0.02, output: 0 },
  none: { input: 0, output: 0 },
  'voyage:rerank-3': { input: 0.05, output: 0 },
  'anthropic:claude-haiku-5-5': { input: 0.1, output: 0.5 },
} satisfies Record<string, Tokens>;

export const EMBEDDING_MODELS = ['ollama:qwen3-embedding:0.6b', 'voyage:voyage-4-large', 'voyage:voyage-4-lite'] as const;
export type EmbeddingModelName = (typeof EMBEDDING_MODELS)[number];

export const RERANKERS = ['none', 'voyage:rerank-3', 'anthropic:claude-haiku-5-5'] as const;
export type RerankerName = (typeof RERANKERS)[number];

export type ModelName = keyof typeof PRICES;

export interface Choice {
  embedding: EmbeddingModelName;
  reranker: RerankerName;
}

/** Free and keyless until the measurement picks the winner (§3 spec, B14). */
export const DEFAULT_CHOICE: Choice = { embedding: 'ollama:qwen3-embedding:0.6b', reranker: 'none' };

/** An unset or empty variable leaves the default. The value given is never echoed: it could be a mistyped key. */
function named<T extends string>(env: Record<string, string | undefined>, variable: string, known: readonly T[], standard: T): T {
  const value = env[variable];
  if (!value) return standard;
  const found = known.find((name) => name === value);
  if (found) return found;
  throw new Error(`${variable} names no known model. Known: ${known.join(', ')}`);
}

export function resolveChoice(env: Record<string, string | undefined>): Choice {
  return {
    embedding: named(env, 'CCA_EMBEDDING_MODEL', EMBEDDING_MODELS, DEFAULT_CHOICE.embedding),
    reranker: named(env, 'CCA_RERANKER', RERANKERS, DEFAULT_CHOICE.reranker),
  };
}

export function costUsd(model: ModelName, tokens: Tokens): number {
  const price = PRICES[model];
  return (tokens.input * price.input + tokens.output * price.output) / 1_000_000;
}

/**
 * What the winner rule means by "lowest price": the list prices per million
 * tokens of the route's models, added up. It doesn't depend on what a run
 * happened to send.
 */
export function listPrice({ embedding, reranker }: Choice): number {
  return [PRICES[embedding], PRICES[reranker]].reduce((sum, p) => sum + p.input + p.output, 0);
}

/** The tokens a run used, by model. */
export type Usage = Partial<Record<ModelName, Tokens>>;

export function addUsage(usage: Usage, model: ModelName, tokens: Tokens): void {
  const before = usage[model] ?? { input: 0, output: 0 };
  usage[model] = { input: before.input + tokens.input, output: before.output + tokens.output };
}

/** One line per model and a total, for printing. */
export function usageLines(usage: Usage): string[] {
  const used = Object.entries(usage) as [ModelName, Tokens][];
  const lines = used.map(([model, t]) => `${model}: ${t.input} input and ${t.output} output tokens, $${costUsd(model, t).toFixed(4)}`);
  const total = used.reduce((sum, [model, t]) => sum + costUsd(model, t), 0);
  return [...lines, `total: $${total.toFixed(4)} at the list prices of ${PRICES_DATED}, free allowances not deducted`];
}
