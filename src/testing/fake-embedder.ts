// An embedding model that calls nothing: it records what it was asked for.
import type { EmbeddingKind } from '../domain/vocabulary.ts';
import type { Embedder } from '../models/embedder.ts';

export const DIMENSIONS = 1024;

/** A vector along the given axes, zero elsewhere. */
export function vector(...parts: number[]): number[] {
  return Array.from({ length: DIMENSIONS }, (_, at) => parts[at] ?? 0);
}

export interface FakeEmbedder extends Embedder {
  calls: { kind: EmbeddingKind; values: string[] }[];
}

/** `vectorOf` gives each text its vector; by default all are alike. */
export function fakeEmbedder(model = 'fake:one', vectorOf: (kind: EmbeddingKind, value: string) => number[] = () => vector(1)): FakeEmbedder {
  const calls: FakeEmbedder['calls'] = [];
  return {
    model,
    calls,
    embed: async (kind, values) => {
      calls.push({ kind, values });
      return values.map((value) => vectorOf(kind, value));
    },
  };
}
