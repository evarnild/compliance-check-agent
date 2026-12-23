import { describe, expect, it } from 'vitest';
import type { EmbeddingModelName, Usage } from '../domain/model-catalog.ts';
import type { RouteResult } from '../domain/retrieval-report.ts';
import type { LoadResult } from '../ingest/load.ts';
import { createProviders, type Reranker } from '../models/providers.ts';
import { reportName, runEvalRetrieval, type EvalDeps } from './eval-retrieval-commands.ts';
import { runIngest } from './ingest-commands.ts';

const KEY = ['pk', 'planted'].join('-');

interface Setup {
  env?: Record<string, string>;
  /** The embedding models with something to embed; none means the database is up to date. */
  missing?: string[];
  written?: number;
  /** Whether the measured routes return the expected section. */
  found?: boolean;
  /** The reranker whose routes fail. */
  failing?: string;
}

/** Fake effects: a load that embeds what is "missing", and a measurement with a known result. */
function setup({ env = {}, missing = [], written = 0, found = true, failing }: Setup = {}) {
  const lines: string[] = [];
  const errors: string[] = [];
  const reports: { file: string; content: string }[] = [];
  const steps: string[] = [];
  const usage: Usage = {};
  const ollama = (async () => new Response(JSON.stringify({ models: [{ name: 'qwen3-embedding:0.6b' }] }))) as typeof globalThis.fetch;
  const deps: EvalDeps = {
    env,
    log: (line) => lines.push(line),
    error: (line) => errors.push(line),
    usage,
    providers: createProviders({ env, usage, fetch: ollama }),
    load: async (embedders, beforeCalls) => {
      const needed = embedders.map((e) => e.model).filter((model) => missing.includes(model));
      await beforeCalls(needed);
      steps.push(`load ${embedders.map((e) => e.model).join(', ')}`);
      const embedded: LoadResult['embedded'] = Object.fromEntries(needed.map((model) => [model, 57]));
      return { deviceId: '1', written, embedded };
    },
    measure: async (deviceId: string, embedding: EmbeddingModelName, rerankers: Reranker[]): Promise<RouteResult[]> => {
      steps.push(`measure ${deviceId} ${embedding} ${rerankers.map((r) => r.name).join(', ')}`);
      const list = found ? ['a'] : ['b'];
      return rerankers.map((r) => ({
        choice: { embedding, reranker: r.name },
        seconds: 1,
        cases: [{ reference: '3', expected: ['a'], stages: { keyword: list, vector: list, merged: list, reranked: list }, passages: [] }],
        embeddingTokens: 100,
        reranking: { input: 0, output: 0 },
        failure: r.name === failing ? { reference: '3', message: `${r.name} failed (HTTP 429)` } : null,
      }));
    },
    writeReport: (file, content) => {
      reports.push({ file, content });
      return `evals/reports/${file}`;
    },
    now: () => new Date('2026-12-23T10:15:00.123Z'),
  };
  return { deps, lines, errors, reports, steps };
}

const LOCAL = 'ollama:qwen3-embedding:0.6b';

describe('npm run ingest', () => {
  it('says what it loaded', async () => {
    const { deps, lines, errors } = setup({ missing: [LOCAL], written: 88 });
    expect(await runIngest([], deps)).toBe(0);
    expect(lines).toEqual(['Loaded: 88 rows written.', `57 texts embedded with ${LOCAL}.`]);
    expect(errors).toEqual([]);
  });

  it('says when there is nothing to do, and needs no key for that', async () => {
    const { deps, lines } = setup({ env: { CCA_EMBEDDING_MODEL: 'voyage:voyage-4-lite' } });
    expect(await runIngest([], deps)).toBe(0);
    expect(lines).toEqual(['Nothing to do: the database holds the files already, and every text has its voyage:voyage-4-lite embedding.']);
  });

  it('names the missing key and stops before the load', async () => {
    const { deps, lines, errors, steps } = setup({ env: { CCA_EMBEDDING_MODEL: 'voyage:voyage-4-lite' }, missing: ['voyage:voyage-4-lite'] });
    expect(await runIngest([], deps)).toBe(1);
    expect(errors).toEqual(['voyage:voyage-4-lite needs VOYAGE_API_KEY, which is not set.']);
    expect([lines, steps]).toEqual([[], []]);
  });

  it('refuses an unknown model and an argument', async () => {
    const unknown = setup({ env: { CCA_EMBEDDING_MODEL: KEY } });
    expect(await runIngest([], unknown.deps)).toBe(1);
    expect(unknown.errors).toEqual([expect.stringContaining('names no known model')]);
    expect(unknown.errors.join()).not.toContain(KEY);
    const argument = setup();
    expect(await runIngest(['--compare'], argument.deps)).toBe(1);
    expect(argument.errors).toEqual(['usage: npm run ingest']);
  });

  it('prints the tokens of a run that fails halfway, and only the message', async () => {
    const { deps, lines, errors } = setup();
    deps.load = async () => {
      deps.usage['voyage:voyage-4-lite'] = { input: 1000, output: 0 };
      throw new Error('voyage:voyage-4-lite failed (HTTP 429)', { cause: new Error(KEY) });
    };
    expect(await runIngest([], deps)).toBe(1);
    expect(errors).toEqual(['voyage:voyage-4-lite failed (HTTP 429)']);
    expect(lines).toEqual([expect.stringContaining('1000 input'), expect.stringContaining('total')]);
  });
});

describe('npm run eval:retrieval', () => {
  it('loads, measures the configured route, writes the report and exits 0 when the target is met', async () => {
    const { deps, lines, reports, steps } = setup();
    expect(await runEvalRetrieval([], deps)).toBe(0);
    expect(steps).toEqual([`load ${LOCAL}`, `measure 1 ${LOCAL} none`]);
    expect(reports.map((r) => r.file)).toEqual(['retrieval-2026-12-23T101500Z.md']);
    expect(reports[0]!.content).toContain(`Configured route: ${LOCAL} + none`);
    expect(lines).toContain('Report: evals/reports/retrieval-2026-12-23T101500Z.md');
    expect(lines).toContainEqual(expect.stringContaining('Target met'));
    expect(lines).toContainEqual(expect.stringContaining('total: $0.0000'));
  });

  it('exits 1 when the target is missed, with the report written', async () => {
    const { deps, lines, reports } = setup({ found: false });
    expect(await runEvalRetrieval([], deps)).toBe(1);
    expect(reports).toHaveLength(1);
    expect(lines).toContainEqual(expect.stringContaining('Target missed'));
  });

  const keys = { VOYAGE_API_KEY: KEY, ANTHROPIC_API_KEY: KEY };

  it('compares every candidate: each embedding model once, with every reranker', async () => {
    const { deps, lines, reports, steps } = setup({ env: keys });
    expect(await runEvalRetrieval(['--compare'], deps)).toBe(0);
    const models = [LOCAL, 'voyage:voyage-4-large', 'voyage:voyage-4-lite'];
    expect(steps).toEqual([
      `load ${models.join(', ')}`,
      ...models.map((m) => `measure 1 ${m} none, voyage:rerank-3, anthropic:claude-haiku-5-5`),
    ]);
    expect(lines).toContainEqual(expect.stringContaining(`Winner: ${LOCAL} + none`));
    expect(reports[0]!.content.match(/^## .+ \+ .+$/gm)).toHaveLength(9);
    expect(JSON.stringify([lines, reports])).not.toContain(KEY);
  });

  it('checks every key the run needs before anything is done', async () => {
    const { deps, errors, steps, reports } = setup({ missing: ['voyage:voyage-4-large'] });
    expect(await runEvalRetrieval(['--compare'], deps)).toBe(1);
    expect(errors).toEqual([
      'voyage:voyage-4-large needs VOYAGE_API_KEY, which is not set.\nvoyage:rerank-3 needs VOYAGE_API_KEY, which is not set.\nanthropic:claude-haiku-5-5 needs ANTHROPIC_API_KEY, which is not set.',
    ]);
    expect([steps, reports]).toEqual([[], []]);
  });

  it('needs the reranker key also when nothing is to embed', async () => {
    const { deps, errors, steps } = setup({ env: { CCA_RERANKER: 'anthropic:claude-haiku-5-5' } });
    expect(await runEvalRetrieval([], deps)).toBe(1);
    expect(errors).toEqual(['anthropic:claude-haiku-5-5 needs ANTHROPIC_API_KEY, which is not set.']);
    expect(steps).toEqual([]);
  });

  it('prints the tokens of a run that fails halfway through the measuring', async () => {
    const { deps, lines, errors, reports } = setup();
    deps.measure = async () => {
      deps.usage['voyage:rerank-3'] = { input: 4000, output: 0 };
      throw new Error('the database went away');
    };
    expect(await runEvalRetrieval([], deps)).toBe(1);
    expect(errors).toEqual(['the database went away']);
    expect(lines).toEqual([expect.stringContaining('voyage:rerank-3: 4000 input'), expect.stringContaining('total')]);
    expect(reports).toEqual([]);
  });

  it('writes the report and exits 1 when a route of the comparison failed, though the target is met', async () => {
    const { deps, lines, reports, steps } = setup({ env: keys, failing: 'anthropic:claude-haiku-5-5' });
    expect(await runEvalRetrieval(['--compare'], deps)).toBe(1);
    expect(steps).toHaveLength(4);
    expect(reports[0]!.content).toContain('anthropic:claude-haiku-5-5 failed (HTTP 429)');
    expect(lines).toContainEqual(expect.stringContaining('Target met'));
    expect(lines).toContain('3 of 9 routes failed, so the command exits 1.');
    expect(lines).toContainEqual(expect.stringContaining('Winner:'));
  });

  it('exits 1 with its message when the configured reranker fails', async () => {
    const { deps, lines, reports } = setup({ env: { ...keys, CCA_RERANKER: 'voyage:rerank-3' }, failing: 'voyage:rerank-3' });
    expect(await runEvalRetrieval([], deps)).toBe(1);
    expect(reports).toHaveLength(1);
    expect(lines).toContain(`Target not met: the configured route ${LOCAL} + voyage:rerank-3 failed at requirement 3: voyage:rerank-3 failed (HTTP 429)`);
  });

  it("hands a finished run's tokens to the report and to the screen", async () => {
    const { deps, lines, reports } = setup();
    deps.usage['voyage:rerank-3'] = { input: 4000, output: 0 };
    expect(await runEvalRetrieval([], deps)).toBe(0);
    const spent = 'voyage:rerank-3: 4000 input and 0 output tokens, $0.0002';
    expect(reports[0]!.content).toContain(spent);
    expect(lines).toContain(spent);
  });

  it('refuses another argument', async () => {
    const { deps, errors } = setup();
    expect(await runEvalRetrieval(['--all'], deps)).toBe(1);
    expect(errors).toEqual(['usage: npm run eval:retrieval [-- --compare]']);
  });

  it('names a report without a colon', () => {
    expect(reportName(new Date('2026-01-02T03:04:05.678Z'))).toBe('retrieval-2026-01-02T030405Z.md');
  });
});
