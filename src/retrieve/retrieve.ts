// The route for one requirement: both searches, merged, reranked, the first five
// (§3 spec, B8-B12).
import type { Client } from 'pg';
import { byTitleThenPosition, fuse, type Fused } from '../domain/fusion.ts';
import type { Usage } from '../domain/model-catalog.ts';
import { TOP } from '../domain/retrieval-metrics.ts';
import type { Reranker } from '../models/providers.ts';
import { order, type Ranked } from './rerank.ts';
import { keywordSearch, vectorSearch, type Found, type Passage } from './search.ts';

export interface Searched {
  keyword: Found[];
  vector: Found[];
  merged: Fused<Found>[];
}

/** Where a passage stood in one stage, from 1, and its score there. */
export interface Stage {
  place: number;
  score: number | null;
}

export interface Retrieved extends Passage {
  stages: { keyword: Stage | null; vector: Stage | null; merged: Stage; reranked: Stage | null };
}

// Both searches and the reranker get the requirement's paraphrase as it stands:
// splitting it into elements would use the seed cases' answers (§3 spec,
// "Interpretations"). Nothing else of a requirement or a case comes in here.
export async function search(client: Client, deviceId: string, model: string, paraphrase: string): Promise<Searched> {
  const keyword = await keywordSearch(client, deviceId, paraphrase);
  const vector = await vectorSearch(client, deviceId, model, paraphrase);
  const merged = fuse([keyword, vector], (found) => found.sectionId, byTitleThenPosition);
  return { keyword, vector, merged };
}

/** The whole merged list in the reranker's order. */
export function rerankMerged(reranker: Reranker, paraphrase: string, searched: Searched, usage: Usage): Promise<Ranked<Found>[]> {
  return order(reranker, paraphrase, searched.merged.map((m) => m.item), usage);
}

function stageOf(list: readonly Found[], sectionId: string): Stage | null {
  const at = list.findIndex((f) => f.sectionId === sectionId);
  return at < 0 ? null : { place: at + 1, score: list[at]!.score };
}

/**
 * The first five passages. "The top 5" is fewer when fewer sections are found
 * (§3 spec, "Interpretations").
 */
export function topPassages(reranker: Reranker, searched: Searched, ranked: readonly Ranked<Found>[]): Retrieved[] {
  return ranked.slice(0, TOP).map(({ passage, score }, index) => {
    const at = searched.merged.findIndex((m) => m.item.sectionId === passage.sectionId);
    // The score of one search stays under its stage, not on the passage.
    const { sectionId, title, position, heading, text, start, end } = passage;
    return {
      ...{ sectionId, title, position, heading, text, start, end },
      stages: {
        keyword: stageOf(searched.keyword, sectionId),
        vector: stageOf(searched.vector, sectionId),
        merged: { place: at + 1, score: searched.merged[at]!.score },
        reranked: reranker.kind === 'none' ? null : { place: index + 1, score },
      },
    };
  });
}

export interface Route {
  deviceId: string;
  /** The embedding model's name; its embeddings are saved by loading. */
  embedding: string;
  reranker: Reranker;
  usage: Usage;
}

export async function retrieve(client: Client, route: Route, paraphrase: string): Promise<Retrieved[]> {
  const searched = await search(client, route.deviceId, route.embedding, paraphrase);
  const ranked = await rerankMerged(route.reranker, paraphrase, searched, route.usage);
  return topPassages(route.reranker, searched, ranked);
}
