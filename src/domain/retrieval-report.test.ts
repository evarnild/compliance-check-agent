import { describe, expect, it } from 'vitest';
import type { Choice } from './model-catalog.ts';
import { renderReport, routePrice, summaryLines, targetResult, winningRoute, type Measurement, type RouteResult } from './retrieval-report.ts';

const free: Choice = { embedding: 'ollama:qwen3-embedding:0.6b', reranker: 'none' };
const paid: Choice = { embedding: 'voyage:voyage-4-lite', reranker: 'voyage:rerank-3' };
const all = ['a', 'b', 'c', 'd', 'e', 'f'];
/** The list with `section` moved out of the first five. */
const without = (section: string) => [...all.filter((s) => s !== section), section];

/** Two cases; `reranked` is what the route returns for both. */
const route = (choice: Choice, reranked: string[], keyword = all, more: Partial<RouteResult> = {}): RouteResult => ({
  choice,
  seconds: 1.25,
  cases: [
    { reference: '3', expected: ['a', 'b'], stages: { keyword, vector: all, merged: all, reranked }, passages: [] },
    { reference: '4', expected: ['c'], stages: { keyword, vector: all, merged: all, reranked }, passages: [] },
  ],
  embeddingTokens: 6000,
  reranking: { input: 0, output: 0 },
  failure: null,
  ...more,
});

const failure = { reference: '4', message: 'voyage:rerank-3 failed (HTTP 429)' };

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
      passages: [],
    })),
    embeddingTokens: 0,
    reranking: { input: 0, output: 0 },
    failure: null,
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
    expect(winningRoute([route(paid, all), route(free, all)])!.choice).toEqual(free);
    expect(winningRoute([route(free, without('a')), route(paid, all)])!.choice).toEqual(paid);
  });

  // By list prices, lite with rerank-3 (0.07) would beat large alone (0.12).
  it('takes the price of what each route sends, not the list prices', () => {
    const large = route({ embedding: 'voyage:voyage-4-large', reranker: 'none' }, all);
    const lite = route(paid, all, all, { reranking: { input: 75_000, output: 0 } });
    expect(routePrice(large).total).toBeCloseTo(0.00072, 12);
    expect(routePrice(lite)).toEqual({ embedding: expect.closeTo(0.00012, 12), reranking: expect.closeTo(0.00375, 12), total: expect.closeTo(0.00387, 12) });
    expect(winningRoute([lite, large])!.choice).toEqual(large.choice);
  });

  it('is never a failed route', () => {
    const failed = route(free, all, all, { failure });
    expect(winningRoute([failed, route(paid, without('a'))])!.choice).toEqual(paid);
    expect(winningRoute([failed])).toBeNull();
  });
});

describe('a failed route', () => {
  const haiku: Choice = { embedding: 'voyage:voyage-4-lite', reranker: 'anthropic:claude-haiku-5-5' };
  const partly = measurement([route(free, all), route(paid, [], all, { failure })], { compare: true });

  it('is named on screen with its message, its other stages still scored', () => {
    const lines = summaryLines(partly);
    expect(lines).toContain('  merged: recall@5 1.000, MRR 0.667');
    expect(lines).toContain('  reranked: failed at requirement 4: voyage:rerank-3 failed (HTTP 429)');
    expect(lines).toContainEqual(expect.stringContaining(`Winner: ${free.embedding} + none`));
    expect(lines).toContain('1 of 2 routes failed, so the command exits 1.');
    expect(lines).toContainEqual(expect.stringContaining('Target met'));
  });

  it('is named in the report, without a recall or a price', () => {
    const report = renderReport(partly);
    expect(report).toContain('| voyage:voyage-4-lite + voyage:rerank-3 | failed | failed | - |');
    expect(report).toContain('Failed at requirement 4: voyage:rerank-3 failed (HTTP 429). Not scored, not priced, and not a candidate.');
    // In the route's own stage table.
    expect(report).toContain('| reranked | failed | failed |\n');
    // And per case: no score and no list of missed sections.
    expect(report).toContain('| 3 | 1.000 / 1.000 | 1.000 / 1.000 | 1.000 / 1.000 | failed | failed |');
  });

  it('is said plainly when it is the configured route', () => {
    const own = measurement([route(free, all), route(paid, [], all, { failure })], { configured: paid, compare: true });
    expect(targetResult(own)).toEqual({
      met: false,
      line: 'Target not met: the configured route voyage:voyage-4-lite + voyage:rerank-3 failed at requirement 4: voyage:rerank-3 failed (HTTP 429)',
    });
  });

  it('leaves no winner when every route failed', () => {
    const none = measurement([route(paid, [], all, { failure }), route(haiku, [], all, { failure })], { configured: paid, compare: true });
    expect(summaryLines(none)).toContain('No winner: every route failed.');
    expect(summaryLines(none)).toContain('2 of 2 routes failed, so the command exits 1.');
    expect(renderReport(none)).toContain('No winner: every route failed.');
  });
});

describe('the price and the first five sections in the report', () => {
  const place = (at: number, score: number | null) => ({ place: at, score });
  const stages = (merged: number, reranked: ReturnType<typeof place> | null) => ({
    keyword: place(merged + 1, 0.0607),
    vector: merged === 1 ? null : place(1, 0.995),
    merged: place(merged, 1 / (60 + merged)),
    reranked,
  });
  const withPassages = (choice: Choice, passages: RouteResult['cases'][number]['passages'], more: Partial<RouteResult> = {}): RouteResult => ({
    ...route(choice, all, all, more),
    cases: ['3', '4'].map((reference) => ({
      reference,
      expected: ['a'],
      stages: { keyword: all, vector: all, merged: all, reranked: all },
      passages: reference === '3' ? passages : [{ section: `Doc: Of ${reference}`, stages: stages(1, null) }],
    })),
  });
  const localNone: Choice = { embedding: 'voyage:voyage-4-lite', reranker: 'none' };
  const report = renderReport(
    measurement(
      [
        withPassages(localNone, [
          { section: 'Doc: Second', stages: stages(2, null) },
          { section: 'Doc: First', stages: stages(1, null) },
        ]),
        withPassages(paid, [{ section: 'Doc: Second', stages: stages(2, place(1, 0.913)) }], { reranking: { input: 4000, output: 0, uncounted: 1 } }),
        withPassages({ embedding: 'voyage:voyage-4-lite', reranker: 'anthropic:claude-haiku-5-5' }, null, { failure }),
        withPassages({ embedding: 'voyage:voyage-4-large', reranker: 'none' }, [{ section: 'Doc: Third', stages: stages(1, null) }]),
      ],
      { configured: localNone, compare: true },
    ),
  );

  it('lists them once per case and embedding model, a column for each route', () => {
    expect(report).toContain(
      [
        '### Requirement 3, voyage:voyage-4-lite',
        '',
        '| Section | keyword | vector | merged | none | voyage:rerank-3 | anthropic:claude-haiku-5-5 |',
        '| --- | --- | --- | --- | --- | --- | --- |',
        '| Doc: First | 2 (0.0607) | - | 1 (0.0164) | 2 | - | failed |',
        '| Doc: Second | 3 (0.0607) | 1 (0.9950) | 2 (0.0161) | 1 | 1 (0.9130) | failed |',
      ].join('\n'),
    );
  });

  it('gives each case and embedding model its own table', () => {
    expect(report.match(/^### .+$/gm)).toEqual([
      '### Requirement 3, voyage:voyage-4-lite',
      '### Requirement 3, voyage:voyage-4-large',
      '### Requirement 4, voyage:voyage-4-lite',
      '### Requirement 4, voyage:voyage-4-large',
    ]);
    expect(report.match(/Doc: Third/g)).toHaveLength(1);
    expect(report).toContain('| Section | keyword | vector | merged | none |\n| --- | --- | --- | --- | --- |\n| Doc: Third |');
  });

  it('shows how the price of each route is made up', () => {
    expect(report).toContain(
      "Price for the measured set: $0.000320 = $0.000120 to embed every text once (about 6000 tokens, estimated from their length at 4.5 characters each) + $0.000200 for this route's own reranking (4000 input and 0 output tokens). 1 refused or uncounted request is missing from this price.",
    );
    expect(report).toContain('| voyage:voyage-4-lite + none | 1.000 | 1.000 | 0.000120 |');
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
      '| voyage:voyage-4-lite + voyage:rerank-3 | 1.000 | 0.667 | 0.000120 |',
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
