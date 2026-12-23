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

/** How an embedding's tokens are estimated where none are counted. */
export const CHARS_PER_TOKEN = 4.5;

export const estimateTokens = (texts: readonly string[]) => Math.ceil(texts.join('').length / CHARS_PER_TOKEN);

/** Tokens, and the requests whose tokens no reply told. */
export interface Spent extends Tokens {
  uncounted?: number;
}

/** The tokens a run used, by model. */
export type Usage = Partial<Record<ModelName, Spent>>;

export function addUsage(usage: Usage, model: ModelName, spent: Spent): void {
  const before = usage[model] ?? { input: 0, output: 0 };
  const uncounted = (before.uncounted ?? 0) + (spent.uncounted ?? 0);
  usage[model] = { input: before.input + spent.input, output: before.output + spent.output, ...(uncounted && { uncounted }) };
}

/**
 * One request's tokens. Every request sends text, so no input count, or 0, means
 * that nobody counted it: it is kept as missing, never as free (§3 spec, B18).
 */
export function recordRequest(usage: Usage, model: ModelName, input?: number, output?: number): void {
  addUsage(usage, model, input ? { input, output: output || 0 } : { input: 0, output: 0, uncounted: 1 });
}

export const requests = (count: number) => `${count} refused or uncounted request${count === 1 ? '' : 's'}`;

/** One line per model and a total, for printing. */
export function usageLines(usage: Usage): string[] {
  const used = Object.entries(usage) as [ModelName, Spent][];
  const lines = used.map(([model, t]) => {
    const line = `${model}: ${t.input} input and ${t.output} output tokens, $${costUsd(model, t).toFixed(4)}`;
    return t.uncounted ? `${line}; ${requests(t.uncounted)} missing` : line;
  });
  const total = used.reduce((sum, [model, t]) => sum + costUsd(model, t), 0);
  const missing = used.reduce((sum, [, t]) => sum + (t.uncounted ?? 0), 0);
  const line = `total: $${total.toFixed(4)} at the list prices of ${PRICES_DATED}, free allowances not deducted`;
  return [...lines, missing ? `${line}; ${requests(missing)} ${missing === 1 ? 'is' : 'are'} missing from it` : line];
}
