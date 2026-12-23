import { describe, expect, it } from 'vitest';
import { byTitleThenPosition, fuse } from './fusion.ts';

const tie = (a: string, b: string) => a.localeCompare(b);
const run = (...lists: string[][]) => fuse(lists, (item) => item, tie);

describe('fuse', () => {
  it('gives each section 1 / (60 + its place) per list, from place 1', () => {
    expect(run(['a', 'b'], ['b', 'c'])).toEqual([
      { item: 'b', score: 1 / 62 + 1 / 61, places: [2, 1] },
      { item: 'a', score: 1 / 61, places: [1, null] },
      { item: 'c', score: 1 / 62, places: [null, 2] },
    ]);
  });

  it('orders equal scores by the given tie break, whichever list came first', () => {
    expect(run(['z'], ['y']).map((f) => f.item)).toEqual(['y', 'z']);
    expect(run(['b', 'a'], ['a', 'b']).map((f) => f.item)).toEqual(['a', 'b']);
  });

  it('is empty for empty lists', () => {
    expect(run([], [])).toEqual([]);
  });
});

describe('byTitleThenPosition', () => {
  const sorted = (items: [string, number][]) =>
    items.map(([title, position]) => ({ title, position })).sort(byTitleThenPosition).map((i) => `${i.title}${i.position}`);

  it('orders by title, then by position', () => {
    expect(sorted([['b', 1], ['a', 10], ['a', 2], ['B', 1]])).toEqual(['B1', 'a2', 'a10', 'b1']);
  });
});
