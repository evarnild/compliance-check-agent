#!/usr/bin/env node
// `npm run verify`: typecheck, lint, the product tests, the kit's tests, and the
// checks for secrets and for vulnerable dependencies.
// The running is in verify-lib.mjs.
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { CHECKS, runChecks } from './verify-lib.mjs';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
process.exitCode = await runChecks(CHECKS, { cwd: root, write: (text) => process.stdout.write(text) });
