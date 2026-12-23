// Merges ranked lists by reciprocal rank fusion (§3 spec, B9).

export const RRF_K = 60;

export interface Fused<T> {
  item: T;
  score: number;
  /** The item's place in each list, from 1; null where the list lacks it. */
  places: (number | null)[];
}

/** The order of equal scores (§3 spec, B11), by code units, as SQL's "C" collation does. */
export function byTitleThenPosition(a: { title: string; position: number }, b: { title: string; position: number }): number {
  if (a.title !== b.title) return a.title < b.title ? -1 : 1;
  return a.position - b.position;
}

/**
 * Best first. A section found by both lists is one entry with both its shares:
 * "top 20 plus top 20" can hold the same section twice (§3 spec,
 * "Interpretations"), so the merged list has 20 to 40 entries on a large file.
 */
export function fuse<T>(lists: readonly (readonly T[])[], key: (item: T) => unknown, tie: (a: T, b: T) => number): Fused<T>[] {
  const merged = new Map<unknown, Fused<T>>();
  lists.forEach((list, at) => {
    list.forEach((item, index) => {
      const entry = merged.get(key(item)) ?? { item, score: 0, places: lists.map(() => null) };
      entry.places[at] = index + 1;
      entry.score += 1 / (RRF_K + index + 1);
      merged.set(key(item), entry);
    });
  });
  return [...merged.values()].sort((a, b) => b.score - a.score || tie(a.item, b.item));
}
