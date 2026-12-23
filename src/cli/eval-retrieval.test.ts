import { afterAll, beforeAll, expect, it } from 'vitest';
import { connected } from '../db/admin.ts';
import { worktreeRoot } from '../db/config.ts';
import type { Usage } from '../domain/model-catalog.ts';
import { loadFixtures } from '../ingest/fixtures.ts';
import { load } from '../ingest/load.ts';
import { createProviders } from '../models/providers.ts';
import { measure } from '../report/measure.ts';
import { ownDatabase } from '../testing/database.ts';
import { fakeEmbedder } from '../testing/fake-embedder.ts';
import { runEvalRetrieval } from './eval-retrieval-commands.ts';

let db: Awaited<ReturnType<typeof ownDatabase>>;
beforeAll(async () => void (db = await ownDatabase()));
afterAll(() => db.drop());

// The command over the real loading, searching and measuring; only the model is
// fake. The entry point hands these the same way.
it('loads the real files and reports the four stages', async () => {
  const lines: string[] = [];
  const reports: string[] = [];
  const usage: Usage = {};
  const providers = createProviders({ env: {}, usage });
  const code = await runEvalRetrieval([], {
    env: {},
    log: (line) => lines.push(line),
    error: (line) => lines.push(line),
    usage,
    providers: { ...providers, problems: async () => [], embedder: (name) => fakeEmbedder(name) },
    load: (embedders, beforeCalls) => load(db.url, { read: () => loadFixtures(worktreeRoot), embedders, beforeCalls }),
    measure: (deviceId, embedding, rerankers) =>
      connected(db.url, (client) => measure(client, { deviceId, embedding, rerankers, usage, clock: () => 0 })),
    writeReport: (file, content) => (reports.push(content), file),
    now: () => new Date(0),
  });
  // All fake vectors are alike, so vector search says nothing: the target is not the point here.
  expect([0, 1]).toContain(code);
  for (const stage of ['keyword', 'vector', 'merged', 'reranked']) expect(lines.join('\n')).toContain(`${stage}`);
  expect(lines[0]).toBe('57 texts embedded with ollama:qwen3-embedding:0.6b.');
  expect(reports[0]).toContain('17 seed cases with expected sections');
  expect(reports[0]).toContain('moves recall@5 by 0.015 to 0.059');
});
