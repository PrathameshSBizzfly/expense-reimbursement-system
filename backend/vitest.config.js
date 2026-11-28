import { defineConfig } from 'vitest/config';
import { testEnv } from './tests/testEnv.js';

export default defineConfig({
  test: {
    environment: 'node',
    globalSetup: './tests/globalSetup.js',
    fileParallelism: false, // test files share one database
    testTimeout: 20000,
    hookTimeout: 120000,
    env: testEnv,
  },
});
