import { defineConfig } from 'vitest/config';
import { testDatabaseUrl } from './test/database-url.js';

export default defineConfig({
  test: {
    include: ['test/**/*.test.ts', 'src/**/*.test.ts'],
    testTimeout: 20_000, // scrypt ataylab sekin; band mashinada 5 soniya yetmaydi
    globalSetup: './test/global-setup.ts',
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: testDatabaseUrl(),
    },
  },
});
