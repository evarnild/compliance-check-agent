// Entry point for `npm run eval:retrieval`; the logic is in eval-retrieval-commands.ts.
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { connected } from '../db/admin.ts';
import { worktreeRoot } from '../db/config.ts';
import { measure } from '../report/measure.ts';
import { runEvalRetrieval } from './eval-retrieval-commands.ts';
import { modelDeps } from './model-deps.ts';

const REPORTS = 'evals/reports';
const { deps, url } = modelDeps();

process.exitCode = await runEvalRetrieval(process.argv.slice(2), {
  ...deps,
  measure: (deviceId, embedding, rerankers) =>
    connected(url(), (client) => measure(client, { deviceId, embedding, rerankers, usage: deps.usage, clock: () => performance.now() })),
  writeReport: (file, content) => {
    mkdirSync(path.join(worktreeRoot, REPORTS), { recursive: true });
    writeFileSync(path.join(worktreeRoot, REPORTS, file), content);
    return `${REPORTS}/${file}`;
  },
  now: () => new Date(),
});
