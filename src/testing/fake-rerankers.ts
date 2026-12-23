// Rerankers on the SDK's mocks: they call nothing, and record what they got.
import { MockLanguageModelV4, MockRerankingModelV4 } from 'ai/test';
import type { Reranker } from '../models/providers.ts';

/** A language model that answers each call with the next of `replies`, then the last. */
export function fakeLlm(...replies: string[]) {
  const model: MockLanguageModelV4 = new MockLanguageModelV4({
    doGenerate: async () => ({
      content: [{ type: 'text', text: replies[model.doGenerateCalls.length - 1] ?? replies.at(-1)! }],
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
