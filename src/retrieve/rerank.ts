// Orders passages with either kind of reranker (§3 spec, B10). It can only
// order: a reply that is not a full ordering is asked for once more, then fails.
// There is no silent fall-back to the merged order.
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { generateText, InvalidResponseDataError, NoObjectGeneratedError, NoOutputGeneratedError, Output, rerank } from 'ai';
import { z } from 'zod';
import { byTitleThenPosition } from '../domain/fusion.ts';
import { recordRequest, type Usage } from '../domain/model-catalog.ts';
import { orderingProblem } from '../domain/rerank-reply.ts';
import { searchText } from '../domain/search-text.ts';
import { providerError } from '../models/provider-error.ts';
import { MAX_RETRIES, type Reranker, type RerankerModel } from '../models/providers.ts';
import type { Passage } from './search.ts';

export const PROMPT_VERSION = 'rerank-v1';
const PROMPT_FILE = path.resolve(import.meta.dirname, `../../prompts/${PROMPT_VERSION}.md`);
/** Room for low-effort thinking and a list of numbers. */
const MAX_OUTPUT_TOKENS = 8000;

/** One entry of a new order; `score` is null where the reranker gives none. */
export interface Ranked<P> {
  passage: P;
  score: number | null;
}

/** Positions into the passages, best first; a string says why the reply can't be used. */
type Reply = { at: number; score: number | null }[] | string;

// Not `.int()`: it adds bounds to the schema that is sent. orderingProblem checks.
const asked = z.object({ order: z.array(z.number()) });

/** The requirement and the passages, numbered from 1 and marked off as material. */
export function rerankPrompt(query: string, passages: readonly Passage[]): string {
  const sections = passages.map((p, i) => `<section number="${i + 1}">\n${searchText(p.heading, p.text)}\n</section>`);
  return `<requirement>\n${query}\n</requirement>\n\n<sections>\n${sections.join('\n')}\n</sections>`;
}

async function askLlm(reranker: Extract<Reranker, { kind: 'llm' }>, query: string, passages: readonly Passage[], usage: Usage): Promise<Reply> {
  const count = (input?: number, output?: number) => recordRequest(usage, reranker.name, input, output);
  try {
    const result = await generateText({
      model: reranker.model,
      instructions: readFileSync(PROMPT_FILE, 'utf8'),
      prompt: rerankPrompt(query, passages),
      output: Output.object({ schema: asked }),
      providerOptions: reranker.providerOptions,
      maxOutputTokens: MAX_OUTPUT_TOKENS,
      maxRetries: MAX_RETRIES,
    });
    count(result.usage.inputTokens, result.usage.outputTokens);
    return result.output.order.map((number) => ({ at: number - 1, score: null }));
  } catch (error) {
    if (NoObjectGeneratedError.isInstance(error)) {
      count(error.usage?.inputTokens, error.usage?.outputTokens);
      return 'is not the list asked for';
    }
    if (NoOutputGeneratedError.isInstance(error)) return 'is empty';
    count();
    throw providerError(reranker.name, error);
  }
}

/**
 * The model, keeping each reply's body. The SDK throws a reply that names an
 * unknown position away, and its token count with it (§3 spec, B18).
 */
function keepingBody(model: RerankerModel, keep: (body: unknown) => void): RerankerModel {
  return {
    specificationVersion: model.specificationVersion,
    provider: model.provider,
    modelId: model.modelId,
    doRerank: async (options) => {
      const reply = await model.doRerank(options);
      keep(reply.response?.body);
      return reply;
    },
  };
}

async function askRanker(reranker: Extract<Reranker, { kind: 'ranker' }>, query: string, passages: readonly Passage[], usage: Usage): Promise<Reply> {
  const documents = passages.map((p) => searchText(p.heading, p.text));
  // Voyage's provider reports no usage of its own; the reply's body has it.
  let body: unknown;
  const model = keepingBody(reranker.model, (kept) => (body = kept));
  try {
    const { ranking } = await rerank({ model, query, documents, maxRetries: MAX_RETRIES });
    return ranking.map((r) => ({ at: r.originalIndex, score: r.score }));
  } catch (error) {
    // The SDK refuses a position outside the list before we see it.
    if (InvalidResponseDataError.isInstance(error)) return 'names an unknown section';
    throw providerError(reranker.name, error);
  } finally {
    recordRequest(usage, reranker.name, (body as { usage?: { total_tokens?: number } } | undefined)?.usage?.total_tokens);
  }
}

/** The passages in the reranker's order; with reranking off, in the order given. */
export async function order<P extends Passage>(reranker: Reranker, query: string, passages: readonly P[], usage: Usage): Promise<Ranked<P>[]> {
  if (reranker.kind === 'none' || !passages.length) return passages.map((passage) => ({ passage, score: null }));
  let problem = '';
  for (let attempt = 0; attempt < 2; attempt++) {
    const reply =
      reranker.kind === 'llm' ? await askLlm(reranker, query, passages, usage) : await askRanker(reranker, query, passages, usage);
    problem = typeof reply === 'string' ? reply : (orderingProblem(reply.map((r) => r.at), passages.length) ?? '');
    if (typeof reply === 'string' || problem) continue;
    const ranked = reply.map((r) => ({ passage: passages[r.at]!, score: r.score }));
    // Equal scores by title, then position (§3 spec, B11).
    if (reply.some((r) => r.score === null)) return ranked;
    return ranked.sort((a, b) => b.score! - a.score! || byTitleThenPosition(a.passage, b.passage));
  }
  throw new Error(`${reranker.name} gave no usable order, twice. Its reply ${problem}.`);
}
