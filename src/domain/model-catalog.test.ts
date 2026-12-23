import { describe, expect, it } from 'vitest';
import { addUsage, costUsd, DEFAULT_CHOICE, EMBEDDING_MODELS, estimateTokens, recordRequest, RERANKERS, resolveChoice, usageLines, type Usage } from './model-catalog.ts';

describe('resolveChoice', () => {
  it('takes the default, and each variable on its own', () => {
    expect(resolveChoice({})).toEqual(DEFAULT_CHOICE);
    expect(resolveChoice({ CCA_EMBEDDING_MODEL: '', CCA_RERANKER: '' })).toEqual(DEFAULT_CHOICE);
    expect(resolveChoice({ CCA_EMBEDDING_MODEL: 'voyage:voyage-4-lite' })).toEqual({ ...DEFAULT_CHOICE, embedding: 'voyage:voyage-4-lite' });
    expect(resolveChoice({ CCA_RERANKER: 'voyage:rerank-3' })).toEqual({ ...DEFAULT_CHOICE, reranker: 'voyage:rerank-3' });
  });

  it.each([
    ['CCA_EMBEDDING_MODEL', EMBEDDING_MODELS],
    ['CCA_RERANKER', RERANKERS],
  ])('refuses an unknown %s with the known names, and without the value', (variable, known) => {
    const value = ['sk', 'planted'].join('-');
    expect(() => resolveChoice({ [variable]: value })).toThrow(`${variable} names no known model. Known: ${known.join(', ')}`);
    expect(() => resolveChoice({ [variable]: value })).not.toThrow(value);
  });
});

describe('cost', () => {
  it('prices a known number of tokens', () => {
    expect(costUsd('voyage:voyage-4-large', { input: 500_000, output: 0 })).toBeCloseTo(0.06, 12);
    expect(costUsd('anthropic:claude-haiku-5-5', { input: 1_000_000, output: 200_000 })).toBeCloseTo(0.2, 12);
    expect(costUsd('ollama:qwen3-embedding:0.6b', { input: 1_000_000, output: 0 })).toBe(0);
  });

  it('estimates the tokens of texts at 4.5 characters each, all together', () => {
    expect(estimateTokens(['a'.repeat(9), 'b'.repeat(36)])).toBe(10);
    expect(estimateTokens(['abc', 'de'])).toBe(2);
    expect(estimateTokens([])).toBe(0);
  });

  it('sums the tokens by model and prints each with its dollars', () => {
    const usage: Usage = {};
    addUsage(usage, 'voyage:rerank-3', { input: 400_000, output: 0 });
    addUsage(usage, 'voyage:rerank-3', { input: 600_000, output: 0 });
    addUsage(usage, 'anthropic:claude-haiku-5-5', { input: 100_000, output: 20_000 });
    expect(usageLines(usage)).toEqual([
      'voyage:rerank-3: 1000000 input and 0 output tokens, $0.0500',
      'anthropic:claude-haiku-5-5: 100000 input and 20000 output tokens, $0.0200',
      'total: $0.0700 at the list prices of 2026-12-23, free allowances not deducted',
    ]);
  });

  it('keeps both counts of a request, and names one missing request in the singular', () => {
    const usage: Usage = {};
    recordRequest(usage, 'anthropic:claude-haiku-5-5', 100, 10);
    expect(usage).toEqual({ 'anthropic:claude-haiku-5-5': { input: 100, output: 10 } });
    recordRequest(usage, 'anthropic:claude-haiku-5-5');
    expect(usageLines(usage).at(-1)).toContain('; 1 refused or uncounted request is missing from it');
  });

  // B18 calls the total an upper bound: a request without a count must show.
  it('says which requests are missing from the total, and counts none as 0', () => {
    const usage: Usage = {};
    recordRequest(usage, 'voyage:rerank-3', 1000, 0);
    recordRequest(usage, 'voyage:rerank-3');
    recordRequest(usage, 'voyage:rerank-3', 0, 0);
    recordRequest(usage, 'anthropic:claude-haiku-5-5', undefined, 7);
    recordRequest(usage, 'voyage:voyage-4-lite', Number.NaN);
    expect(usage).toEqual({
      'voyage:rerank-3': { input: 1000, output: 0, uncounted: 2 },
      'anthropic:claude-haiku-5-5': { input: 0, output: 0, uncounted: 1 },
      'voyage:voyage-4-lite': { input: 0, output: 0, uncounted: 1 },
    });
    expect(usageLines(usage)).toEqual([
      'voyage:rerank-3: 1000 input and 0 output tokens, $0.0001; 2 refused or uncounted requests missing',
      'anthropic:claude-haiku-5-5: 0 input and 0 output tokens, $0.0000; 1 refused or uncounted request missing',
      'voyage:voyage-4-lite: 0 input and 0 output tokens, $0.0000; 1 refused or uncounted request missing',
      'total: $0.0001 at the list prices of 2026-12-23, free allowances not deducted; 4 refused or uncounted requests are missing from it',
    ]);
  });
});
