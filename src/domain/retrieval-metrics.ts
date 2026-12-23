// Recall@5, MRR, the winner rule and the target (§3 spec, B13-B15).

export const TOP = 5;
export const TARGET_RECALL = 0.95;
/** Averages of the same fractions can differ in their last digits. */
const EPSILON = 1e-9;

export interface Score {
  recall: number;
  mrr: number;
}

export interface Ranking<K> {
  /** One stage's whole list, best first. */
  ranked: readonly K[];
  /** At least one: cases without evidence aren't measured. */
  expected: readonly K[];
}

/** The share of the expected sections among the first five. */
export function recallAt5<K>(ranked: readonly K[], expected: readonly K[]): number {
  const top = new Set(ranked.slice(0, TOP));
  return expected.filter((item) => top.has(item)).length / expected.length;
}

/** 1 / the place of the first expected section in the whole list; 0 when there is none. */
export function reciprocalRank<K>(ranked: readonly K[], expected: readonly K[]): number {
  const at = ranked.findIndex((item) => expected.includes(item));
  return at < 0 ? 0 : 1 / (at + 1);
}

const mean = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;

export function averageScore<K>(cases: readonly Ranking<K>[]): Score {
  return {
    recall: mean(cases.map((c) => recallAt5(c.ranked, c.expected))),
    mrr: mean(cases.map((c) => reciprocalRank(c.ranked, c.expected))),
  };
}

/** At least 0.95, and not below keyword search alone. */
export function meetsTarget(recall: number, keywordRecall: number): boolean {
  return recall >= TARGET_RECALL - EPSILON && recall >= keywordRecall - EPSILON;
}

/** Positive when `a` is higher than `b` by more than a rounding error. */
const higher = (a: number, b: number) => (Math.abs(a - b) < EPSILON ? 0 : a - b);

/** Highest recall@5, then MRR, then lowest price; the first of equals. */
export function winner<C extends { score: Score; price: number }>(candidates: readonly C[]): C {
  return [...candidates].sort(
    (a, b) => higher(b.score.recall, a.score.recall) || higher(b.score.mrr, a.score.mrr) || higher(a.price, b.price),
  )[0]!;
}
