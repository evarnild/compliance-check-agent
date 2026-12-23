import { describe, expect, it } from 'vitest';
import { orderingProblem } from './rerank-reply.ts';

describe('orderingProblem', () => {
  it('accepts every position once, in any order', () => {
    expect(orderingProblem([2, 0, 1], 3)).toBeNull();
    expect(orderingProblem([], 0)).toBeNull();
  });

  it.each<[string, number[]]>([
    ['names an unknown section', [0, 1, 3]],
    ['names an unknown section', [0, 1, -1]],
    ['names an unknown section', [0, 1, 1.5]],
    ['names a section twice', [0, 1, 1]],
    ['leaves a section out', [0, 2]],
  ])('%s: %j', (problem, order) => {
    expect(orderingProblem(order, 3)).toBe(problem);
  });
});
