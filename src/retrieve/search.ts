// Keyword and vector search over one device's current sections (§3 spec, B8,
// B9, B11 and B12).
import type { Client } from 'pg';

export const CANDIDATES = 20;

export interface Passage {
  sectionId: string;
  /** The document's title, and the section's place in it. */
  title: string;
  position: number;
  heading: string;
  /** The body, found at `start` to `end` of its document's text. */
  text: string;
  start: number;
  end: number;
}

/** A passage with the score one search gave it. */
export interface Found extends Passage {
  score: number;
}

const COLUMNS = `s.id AS "sectionId", d.title, s.ordinal AS position, s.heading, s.text, s.start_offset AS start, s.end_offset AS "end"`;
const CURRENT = 'FROM section s JOIN document d ON d.id = s.document_id AND d.device_id = $1 AND d.replaced_at IS NULL';
// Equal scores by title, then position, so that a result can be repeated.
const TIES = 'd.title COLLATE "C", s.ordinal';

/** Sections with any of the query's words, by English stems, best first. */
export async function keywordSearch(client: Client, deviceId: string, query: string): Promise<Found[]> {
  // PostgreSQL reads a sentence as "all these words"; the operators are turned
  // into "any of them". A stem holds no space, so ' & ' is only the operator.
  const sql = `WITH asked AS (SELECT replace(plainto_tsquery('english', $2)::text, ' & ', ' | ')::tsquery AS words)
    SELECT ${COLUMNS}, ts_rank(s.tsv, asked.words) AS score ${CURRENT} CROSS JOIN asked
     WHERE s.tsv @@ asked.words ORDER BY score DESC, ${TIES} LIMIT ${CANDIDATES}`;
  return (await client.query<Found>(sql, [deviceId, query])).rows;
}

/** The sections nearest to the query's saved embedding; the score is the cosine similarity. */
export async function vectorSearch(client: Client, deviceId: string, model: string, query: string): Promise<Found[]> {
  const sql = `SELECT ${COLUMNS}, 1 - (e.embedding <=> q.embedding) AS score ${CURRENT}
      LEFT JOIN embedding e ON e.model = $2 AND e.kind = 'document' AND e.text_md5 = s.search_md5
      LEFT JOIN embedding q ON q.model = $2 AND q.kind = 'query' AND q.text_md5 = md5($3)
     ORDER BY e.embedding <=> q.embedding NULLS FIRST, ${TIES} LIMIT ${CANDIDATES}`;
  const { rows } = await client.query<Found & { score: number | null }>(sql, [deviceId, model, query]);
  // A section left out would pass for one that doesn't fit.
  if (rows.some((row) => row.score === null)) throw new Error(`No saved embeddings of ${model} for this search. Run \`npm run ingest\` with that model.`);
  return rows;
}
