import { describe, expect, it } from 'vitest';
import { addUsage, costUsd, DEFAULT_CHOICE, EMBEDDING_MODELS, listPrice, RERANKERS, resolveChoice, usageLines, type Usage } from './model-catalog.ts';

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

  it('adds the list prices of a route', () => {
    expect(listPrice(DEFAULT_CHOICE)).toBe(0);
    expect(listPrice({ embedding: 'voyage:voyage-4-lite', reranker: 'voyage:rerank-3' })).toBeCloseTo(0.07, 12);
    expect(listPrice({ embedding: 'voyage:voyage-4-lite', reranker: 'anthropic:claude-haiku-5-5' })).toBeCloseTo(0.62, 12);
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
});
