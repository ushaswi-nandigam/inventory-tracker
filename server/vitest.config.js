import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Test files share one Atlas test database, so they must not run at the
    // same time — parallel files would see each other's cleared collections.
    fileParallelism: false,
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
