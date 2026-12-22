import { defineConfig } from 'vitest/config';

// Product tests only. The kit's tests run on Node alone (`npm run test:kit`).
export default defineConfig({
  test: {
    include: ['src/**/*.test.ts'],
    // Makes the throwaway database; fails the run when the server is down.
    globalSetup: ['src/db/testing.ts'],
  },
});
