// The real effects of the two commands that call models.
import { assertReachable } from '../db/admin.ts';
import { resolveDbConfig, worktreeRoot } from '../db/config.ts';
import type { Usage } from '../domain/model-catalog.ts';
import { loadFixtures } from '../ingest/fixtures.ts';
import { load } from '../ingest/load.ts';
import { createProviders } from '../models/providers.ts';
import type { ModelRunDeps } from './model-run.ts';

export function modelDeps() {
  const usage: Usage = {};
  const url = () => resolveDbConfig(process.env, worktreeRoot).url;
  const deps: ModelRunDeps = {
    env: process.env,
    log: (line) => console.log(line),
    error: (line) => console.error(line),
    usage,
    providers: createProviders({ env: process.env, usage }),
    load: async (embedders, beforeCalls) => {
      await assertReachable(url());
      return load(url(), { read: () => loadFixtures(worktreeRoot), embedders, beforeCalls });
    },
  };
  return { deps, url };
}
