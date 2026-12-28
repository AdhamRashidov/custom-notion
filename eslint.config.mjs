import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

const web = ['apps/web/**/*.{ts,tsx,mjs}'];

export default defineConfig([
  globalIgnores([
    '**/dist/**',
    '**/.next/**',
    '**/next-env.d.ts',
    '.local/**',
    'apps/web/src/components/ui/**',
  ]),
  {
    files: web,
    extends: [nextVitals, nextTs],
    settings: { next: { rootDir: 'apps/web' }, react: { version: '19' } },
  },
  { files: ['apps/api/**/*.ts', 'packages/**/*.ts'], extends: [tseslint.configs.recommended] },
  {
    // DDD chegarasi: domain qatlami framework, baza va tashqi qatlamlarni bilmaydi
    files: ['apps/api/src/modules/*/domain/**/*.ts', 'apps/api/src/shared/domain/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['@nestjs/*', 'drizzle-orm*', 'pg', 'express'],
              message: "Domain framework'ga bog'lanmaydi.",
            },
            {
              group: ['**/application/**', '**/infrastructure/**', '**/presentation/**'],
              message: 'Domain tashqi qatlamlarni import qilmaydi.',
            },
          ],
        },
      ],
    },
  },
  {
    files: ['apps/api/src/modules/*/application/**/*.ts'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              group: ['drizzle-orm*', 'pg', 'express'],
              message: 'Application portlar orqali ishlaydi.',
            },
            {
              group: ['**/infrastructure/**', '**/presentation/**'],
              message: 'Application tashqi qatlamlarni import qilmaydi.',
            },
          ],
        },
      ],
    },
  },
  {
    // web tsconfig'da noUnused* yo'q: Next yaratgan .next/dev/types fayllari undan o'tmaydi
    files: ['**/*.{ts,tsx}'],
    plugins: { '@typescript-eslint': tseslint.plugin },
    rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }] },
  },
  prettier,
]);
