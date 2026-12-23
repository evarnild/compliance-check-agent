// What loading needs of an embedding model; providers.ts makes them.
import type { EmbeddingKind } from '../domain/vocabulary.ts';

export interface Embedder {
  /** The name the embeddings are saved under, such as `voyage:voyage-4-lite`. */
  model: string;
  /** One embedding per value, in the values' order. */
  embed: (kind: EmbeddingKind, values: string[]) => Promise<number[][]>;
}
