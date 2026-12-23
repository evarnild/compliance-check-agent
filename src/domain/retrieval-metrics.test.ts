import { describe, expect, it } from 'vitest';
import { averageScore, meetsTarget, recallAt5, reciprocalRank, winner } from './retrieval-metrics.ts';

const ranked = [1, 2, 3, 4, 5, 6, 7];

describe('recallAt5', () => {
  it.each<[number[], number]>([
    [[5], 1],
    [[6], 0],
    [[1, 6], 0.5],
    [[1, 2, 6, 9], 0.5],
    [[2, 3, 4, 5], 1],
    [[1, 2, 3, 7], 0.75],
  ])('of %j is %f', (expected, recall) => {
    expect(recallAt5(ranked, expected)).toBe(recall);
  });

  it('counts over fewer than five passages too', () => {
    expect(recallAt5([3], [3, 4])).toBe(0.5);
  });
});

describe('reciprocalRank', () => {
  it('uses the place of the first expected section in the whole list', () => {
    expect(reciprocalRank(ranked, [7, 4])).toBe(1 / 4);
    expect(reciprocalRank(ranked, [7])).toBe(1 / 7);
  });

  it('is 0 when none is found', () => {
    expect(reciprocalRank(ranked, [9])).toBe(0);
  });
});

describe('averageScore', () => {
  it('counts each case the same, however many sections it expects', () => {
    const cases = [
      { ranked, expected: [1] },
      { ranked, expected: [2, 6, 7, 9] },
    ];
    expect(averageScore(cases)).toEqual({ recall: 0.625, mrr: 0.75 });
  });
});

describe('meetsTarget', () => {
  it.each<[string, number, number, boolean]>([
    ['just met', 0.95, 0.9, true],
    ['met through a rounding error', 0.95 - 1e-12, 0.9, true],
    ['just missed', 0.949, 0.9, false],
    ['met, but below keyword search', 0.96, 0.97, false],
    ['equal to keyword search', 0.96, 0.96, true],
  ])('%s', (_name, recall, keyword, met) => {
    expect(meetsTarget(recall, keyword)).toBe(met);
  });
});

describe('winner', () => {
  const candidate = (name: string, recall: number, mrr: number, price: number) => ({ name, score: { recall, mrr }, price });
  const best = (...all: ReturnType<typeof candidate>[]) => winner(all).name;

  it('takes the highest recall first', () => {
    expect(best(candidate('a', 0.9, 1, 0), candidate('b', 0.95, 0.1, 9))).toBe('b');
  });

  it('then the highest MRR', () => {
    expect(best(candidate('a', 0.9, 0.7, 0), candidate('b', 0.9, 0.8, 9))).toBe('b');
  });

  it('then the lowest price', () => {
    expect(best(candidate('a', 0.9, 0.8, 2), candidate('b', 0.9, 0.8, 1))).toBe('b');
  });

  it('takes the first of two that are equal in all three', () => {
    expect(best(candidate('a', 0.9, 0.8, 1), candidate('b', 0.9, 0.8, 1))).toBe('a');
  });

  it('treats averages that differ by a rounding error as equal', () => {
    expect(best(candidate('a', 0.9, 0.8, 2), candidate('b', 0.9 - 1e-12, 0.8 - 1e-12, 1))).toBe('b');
  });
});
