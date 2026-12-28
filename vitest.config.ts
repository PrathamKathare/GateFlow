import { configDefaults, defineConfig } from 'vitest/config';

// Fast tests that need no running services.
export default defineConfig({
  test: { exclude: [...configDefaults.exclude, '**/*.int.test.ts', 'e2e/**'] },
});
