import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['apps/**/*.int.test.ts'],
    globalSetup: './tests/integration/setup.ts',
    // The files share one database, so they must not run at the same time.
    fileParallelism: false,
  },
});
