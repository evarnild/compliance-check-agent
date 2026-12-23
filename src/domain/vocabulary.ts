// The closed lists of the domain. The database repeats them as check
// constraints (src/db/migrations); src/db/schema.test.ts fails when they differ.

export const VERDICTS = ['met', 'partly_met', 'missing', 'not_applicable'] as const;
export type Verdict = (typeof VERDICTS)[number];

export const ROUTINGS = ['auto_accepted', 'expert_review'] as const;
export type Routing = (typeof ROUTINGS)[number];

export const REVIEW_DECISIONS = ['accept', 'edit', 'reject'] as const;
export type ReviewDecision = (typeof REVIEW_DECISIONS)[number];

export const EVAL_CASE_SOURCES = ['seed', 'expert_review'] as const;
export type EvalCaseSource = (typeof EVAL_CASE_SOURCES)[number];

/** Whether a saved embedding is of a passage or of a search query. */
export const EMBEDDING_KINDS = ['document', 'query'] as const;
export type EmbeddingKind = (typeof EMBEDDING_KINDS)[number];

/** The typed edges of the graph: which relation may join which two kinds. */
export const EDGE_TRIPLES = [
  { from: 'device', relation: 'applies_to', to: 'requirement' },
  { from: 'finding', relation: 'checks', to: 'requirement' },
  { from: 'finding', relation: 'cites', to: 'section' },
] as const;
export type EdgeTriple = (typeof EDGE_TRIPLES)[number];
