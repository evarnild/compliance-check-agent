// Rerankers on the SDK's mocks: they call nothing, and record what they got.
import { MockLanguageModelV4, MockRerankingModelV4 } from 'ai/test';
import type { Reranker } from '../models/providers.ts';

/** A language model that answers each call with what `answer` says to its prompt. */
function answeringLlm(answer: (call: number, prompt: string) => string) {
  const model: MockLanguageModelV4 = new MockLanguageModelV4({
    doGenerate: async ({ prompt }) => ({
      content: [{ type: 'text', text: answer(model.doGenerateCalls.length - 1, JSON.stringify(prompt)) }],
      finishReason: { unified: 'stop', raw: undefined },
      usage: {
        inputTokens: { total: 100, noCache: 100, cacheRead: 0, cacheWrite: 0 },
        outputTokens: { total: 10, text: 10, reasoning: 0 },
      },
      warnings: [],
    }),
  });
  const reranker: Reranker = { kind: 'llm', name: 'anthropic:claude-haiku-5-5', model, providerOptions: { anthropic: { effort: 'low' } } };
  return { model, reranker };
}

/** A language model that answers each call with the next of `replies`, then the last. */
export const fakeLlm = (...replies: string[]) => answeringLlm((call) => replies[call] ?? replies.at(-1)!);

/** A language model that orders the sections of its prompt by `arrange` of their numbers. */
export const arrangingLlm = (arrange: (numbers: number[]) => number[]) =>
  answeringLlm((_call, prompt) => {
    const count = prompt.match(/<section number=/g)!.length;
    return JSON.stringify({ order: arrange(Array.from({ length: count }, (_, i) => i + 1)) });
  });

/** A reranking model that orders whatever it gets by `arrange` of its positions. */
export function arrangingRanker(arrange: (positions: number[]) => number[]) {
  const calls: { query: string; documents: string[] }[] = [];
  const model = new MockRerankingModelV4({
    doRerank: async ({ query, documents }) => {
      calls.push({ query, documents: documents.values as string[] });
      const order = arrange((documents.values as string[]).map((_, at) => at));
      return {
        ranking: order.map((index, place) => ({ index, relevanceScore: 1 - place / 100 })),
        response: { body: { usage: { total_tokens: 1000 } } },
      };
    },
  });
  const reranker: Reranker = { kind: 'ranker', name: 'voyage:rerank-3', model };
  return { calls, reranker };
}

/** A reranking model that gives each call the next of `replies`, as [index, score] pairs. */
export function fakeRanker(...replies: [number, number][][]) {
  const calls: { query: string; documents: unknown }[] = [];
  const model = new MockRerankingModelV4({
    doRerank: async ({ query, documents }) => {
      calls.push({ query, documents: documents.values });
      const reply = replies[calls.length - 1] ?? replies.at(-1)!;
      return {
        ranking: reply.map(([index, relevanceScore]) => ({ index, relevanceScore })),
        response: { body: { usage: { total_tokens: 50 } } },
      };
    },
  });
  const reranker: Reranker = { kind: 'ranker', name: 'voyage:rerank-3', model };
  return { calls, reranker };
}
