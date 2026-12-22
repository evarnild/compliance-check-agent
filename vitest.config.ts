import { defineConfig } from 'vitest/config';

// Product tests only. The kit's tests run on Node alone (`npm run test:kit`).
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // Creating a database takes seconds while verify's other checks load the machine.
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // Makes the throwaway database; fails the run when the server is down.
    globalSetup: ['src/db/testing.ts'],
  },
});
