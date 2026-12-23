// Entry point for `npm run ingest`; the logic is in ingest-commands.ts.
import { runIngest } from './ingest-commands.ts';
import { modelDeps } from './model-deps.ts';

process.exitCode = await runIngest(process.argv.slice(2), modelDeps().deps);
