// Whether a reranker's reply is a full ordering: it can only order (§3 spec, B10).

/** What is wrong with `order`, which names positions 0 to count - 1; null when nothing is. */
export function orderingProblem(order: readonly number[], count: number): string | null {
  if (order.some((at) => !Number.isInteger(at) || at < 0 || at >= count)) return 'names an unknown section';
  if (new Set(order).size !== order.length) return 'names a section twice';
  return order.length === count ? null : 'leaves a section out';
}
