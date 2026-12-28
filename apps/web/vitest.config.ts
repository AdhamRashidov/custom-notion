import { defineConfig } from 'vitest/config';

/** Faqat sof mantiq (`*.test.ts`); interfeys brauzerda tekshiriladi. */
export default defineConfig({ test: { include: ['src/**/*.test.ts'] } });
