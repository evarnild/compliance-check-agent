import { describe, expect, it } from 'vitest';
import type { Choice } from './model-catalog.ts';
import { renderReport, summaryLines, targetResult, winningRoute, type Measurement, type RouteResult } from './retrieval-report.ts';

const free: Choice = { embedding: 'ollama:qwen3-embedding:0.6b', reranker: 'none' };
const paid: Choice = { embedding: 'voyage:voyage-4-lite', reranker: 'voyage:rerank-3' };
const all = ['a', 'b', 'c', 'd', 'e', 'f'];
/** The list with `section` moved out of the first five. */
const without = (section: string) => [...all.filter((s) => s !== section), section];

/** Two cases; `reranked` is what the route returns for both. */
const route = (choice: Choice, reranked: string[], keyword = all): RouteResult => ({
  choice,
  seconds: 1.25,
  cases: [
    { reference: '3', expected: ['a', 'b'], stages: { keyword, vector: all, merged: all, reranked } },
    { reference: '4', expected: ['c'], stages: { keyword, vector: all, merged: all, reranked } },
  ],
});

const measurement = (routes: RouteResult[], more: Partial<Measurement> = {}): Measurement => ({
  at: '2026-12-23T10:00:00.000Z',
  promptVersion: 'rerank-v1',
  configured: free,
  compare: false,
  routes,
  usage: { 'voyage:rerank-3': { input: 1_000_000, output: 0 } },
  ...more,
});

describe('the target', () => {
  it('is met with every expected section among the five', () => {
    const result = targetResult(measurement([route(free, all)]));
    expect(result).toEqual({
      met: true,
      line: 'Target met: the configured route ollama:qwen3-embedding:0.6b + none has recall@5 1.000 (target 0.95, and not below keyword search alone, 1.000).',
    });
  });

  it('is missed when the route loses a section', () => {
    const result = targetResult(measurement([route(free, without('c'))]));
    expect(result.met).toBe(false);
    expect(result.line).toContain('Target missed');
    expect(result.line).toContain('recall@5 0.500');
  });

  it('holds the configured route, not the best one', () => {
    const routes = [route(paid, all), route(free, without('c'))];
    expect(targetResult(measurement(routes)).met).toBe(false);
    expect(targetResult(measurement(routes, { configured: paid })).met).toBe(true);
    expect(() => targetResult(measurement([route(paid, all)]))).toThrow('was not measured');
  });
});

describe('the target and keyword search', () => {
  // Twenty cases with one section each: one miss is recall 0.95.
  const twenty = (missed: number): RouteResult => ({
    choice: free,
    seconds: 1,
    cases: Array.from({ length: 20 }, (_, i) => ({
      reference: String(i),
      expected: ['a'],
      stages: { keyword: all, vector: all, merged: all, reranked: i < missed ? without('a') : all },
    })),
  });

  it('is missed by a route at 0.95 that keyword search beats', () => {
    const result = targetResult(measurement([twenty(1)]));
    expect(result.met).toBe(false);
    expect(result.line).toContain('recall@5 0.950');
    expect(result.line).toContain('keyword search alone, 1.000');
    expect(summaryLines(measurement([twenty(1)], { compare: true }))).toContainEqual(expect.stringContaining('it does not reach the target'));
  });
});

describe('the winner', () => {
  it('is judged on the reranked stage, and the cheaper of two equals', () => {
    expect(winningRoute([route(paid, all), route(free, all)]).choice).toEqual(free);
    expect(winningRoute([route(free, without('a')), route(paid, all)]).choice).toEqual(paid);
  });
});

describe('the lines and the report', () => {
  const compared = measurement([route(free, without('c'), without('a')), route(paid, all)], { compare: true });

  it('print each route with its four stages, the winner, the target and the cost', () => {
    expect(summaryLines(compared)).toEqual([
      'ollama:qwen3-embedding:0.6b + none (2 cases, 1.3 s)',
      '  keyword: recall@5 0.750, MRR 0.750',
      '  vector: recall@5 1.000, MRR 0.667',
      '  merged: recall@5 1.000, MRR 0.667',
      '  reranked (off: the merged list): recall@5 0.500, MRR 0.583',
      'voyage:voyage-4-lite + voyage:rerank-3 (2 cases, 1.3 s)',
      '  keyword: recall@5 1.000, MRR 0.667',
      '  vector: recall@5 1.000, MRR 0.667',
      '  merged: recall@5 1.000, MRR 0.667',
      '  reranked: recall@5 1.000, MRR 0.667',
      'Winner: voyage:voyage-4-lite + voyage:rerank-3, recall@5 1.000, MRR 0.667; it reaches the target.',
      expect.stringContaining('Target missed'),
      'voyage:rerank-3: 1000000 input and 0 output tokens, $0.0500',
      expect.stringContaining('total: $0.0500'),
    ]);
  });

  it('report the models, each case, the missed sections, tokens, cost and time', () => {
    const report = renderReport(compared);
    for (const part of [
      '# Retrieval measurement, 2026-12-23T10:00:00.000Z',
      'Configured route: ollama:qwen3-embedding:0.6b + none. Reranking prompt: rerank-v1.',
      'moves recall@5 by 0.250 to 0.500',
      '| voyage:voyage-4-lite + voyage:rerank-3 | 1.000 | 0.667 | 0.07 |',
      '## ollama:qwen3-embedding:0.6b + none\n\nTime: 1.3 s.',
      '| 4 | 1.000 / 0.500 | 1.000 / 0.333 | 1.000 / 0.333 | 0.000 / 0.167 | c |',
      '- voyage:rerank-3: 1000000 input and 0 output tokens, $0.0500',
    ]) {
      expect(report).toContain(part);
    }
  });

  it('name no winner without a comparison', () => {
    expect(renderReport(measurement([route(free, all)]))).not.toContain('Winner');
  });
});
