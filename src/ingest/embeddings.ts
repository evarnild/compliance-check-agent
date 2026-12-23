// Makes the embeddings that are missing, and saves them batch by batch (§3 spec,
// B7). The database computes each text's key, md5, so it has one definition.
import type { Client } from 'pg';
import type { EmbeddingKind } from '../domain/vocabulary.ts';
import type { Embedder } from '../models/embedder.ts';

/** Small, so that a failure loses little. */
export const BATCH_SIZE = 16;

/** The texts without a saved embedding for this model and kind, each once. */
export async function missingTexts(client: Client, model: string, kind: EmbeddingKind, texts: string[]): Promise<string[]> {
  const sql = `SELECT t AS text FROM unnest($1::text[]) WITH ORDINALITY AS wanted(t, at)
    WHERE NOT EXISTS (SELECT 1 FROM embedding WHERE model = $2 AND kind = $3 AND text_md5 = md5(t))
    GROUP BY t ORDER BY min(at)`;
  const { rows } = await client.query<{ text: string }>(sql, [texts, model, kind]);
  return rows.map((row) => row.text);
}

/**
 * Embeds `texts` and saves each batch at once. The connection must be outside a
 * transaction: a finished batch is kept when a later one fails.
 */
export async function saveEmbeddings(client: Client, embedder: Embedder, kind: EmbeddingKind, texts: string[]): Promise<void> {
  const sql = `INSERT INTO embedding (model, kind, text_md5, embedding)
    SELECT $1, $2, md5(t), v::vector FROM unnest($3::text[], $4::text[]) AS made(t, v)
    ON CONFLICT DO NOTHING`;
  for (let at = 0; at < texts.length; at += BATCH_SIZE) {
    const batch = texts.slice(at, at + BATCH_SIZE);
    const vectors = await embedder.embed(kind, batch);
    if (vectors.length !== batch.length) throw new Error(`${embedder.model} returned ${vectors.length} embeddings for ${batch.length} texts`);
    await client.query(sql, [embedder.model, kind, batch, vectors.map((vector) => JSON.stringify(vector))]);
  }
}
