#!/usr/bin/env node
// `npm run check:secrets`: looks for secrets in the files Git tracks or would
// add, and in this branch's commits that are not on origin. It only reads.
// Exit 1 on a finding, or when it can't look. The reading is in secrets-io.mjs.
import { git } from './session-io.mjs';
import { redact } from './secrets-lib.mjs';
import { ADVICE, checkWorktree } from './secrets-io.mjs';

try {
  const lines = checkWorktree(git(process.cwd(), 'rev-parse', '--show-toplevel'));
  if (lines.length) {
    console.error([`check:secrets: ${lines.length} finding(s)`, ...lines, ADVICE].join('\n'));
    process.exitCode = 1;
  } else console.log('check:secrets: nothing found');
} catch (error) {
  console.error(`check:secrets: could not run ${redact(error.message)}`);
  process.exitCode = 1;
}
