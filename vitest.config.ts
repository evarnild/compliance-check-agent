import { defineConfig } from 'vitest/config';

// Product tests only. The kit's tests run on Node alone (`npm run test:kit`).
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // A stray `.only` fails the run instead of quietly skipping the other tests.
    allowOnly: false,
    // Dropping a database forces a server checkpoint. With parallel worktrees
    // running verify on the shared server, one took 40 s, and 30 s limits failed
    // correct code.
    testTimeout: 180_000,
    hookTimeout: 180_000,
    // Makes the throwaway database; fails the run when the server is down.
    globalSetup: ['src/db/testing.ts'],
    // No test reaches a provider.
    setupFiles: ['src/testing/no-network.ts'],
  },
});
