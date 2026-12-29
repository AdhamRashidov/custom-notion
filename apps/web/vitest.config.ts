import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

/** Faqat sof mantiq (`*.test.ts`); interfeys brauzerda tekshiriladi. */
export default defineConfig({
  resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
  test: { include: ['src/**/*.test.ts'] },
});
