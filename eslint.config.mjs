import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';
import prettier from 'eslint-config-prettier';
import { defineConfig, globalIgnores } from 'eslint/config';
import tseslint from 'typescript-eslint';

const web = ['apps/web/**/*.{ts,tsx,mjs}'];

const FRAMEWORK = {
  regex: '^(@nestjs/|drizzle-orm|pg$|express$|nodemailer|openid-client)',
  message: "Domain framework va kutubxonalarga bog'lanmaydi.",
};
const DRIVERS = {
  regex: '^(drizzle-orm|pg$|nodemailer|openid-client)',
  message: 'Tashqi tizimlar bilan faqat infrastructure ishlaydi.',
};
const CONFIG = { regex: '/config/env', message: 'Sozlamalar tashqi qatlamdan beriladi.' };
const OUTER_LAYERS = {
  regex: '/(application|infrastructure|presentation)/',
  message: 'Domain tashqi qatlamlarni import qilmaydi.',
};
const ADAPTERS = {
  regex: '/(infrastructure|presentation)/',
  message: 'Application portlar orqali ishlaydi.',
};
const INFRASTRUCTURE = {
  regex: '/infrastructure/',
  message: 'Application service orqali ishlang.',
};
const PRESENTATION = {
  regex: '/presentation/',
  message: 'Infrastructure HTTP qatlamini bilmaydi.',
};
const OWN_DOMAIN = {
  regex: '^\\.\\./domain/',
  message: 'Controller faqat application service bilan ishlaydi.',
};
const OTHER_CONTEXT = {
  regex: '^\\.\\./\\.\\./[a-z-]+/(domain|infrastructure|presentation)/',
  message: "Boshqa context'ga faqat uning application service'i orqali murojaat qiling.",
};

const layer = (name, patterns) => ({
  files: [`apps/api/src/{modules/*,shared}/${name}/**/*.ts`],
  // Umumiy yadroda presentation va infrastructure'ning o'zi framework bilan ishlaydi
  ignores: ['presentation', 'infrastructure'].includes(name) ? ['apps/api/src/shared/**'] : [],
  rules: { 'no-restricted-imports': ['error', { patterns }] },
});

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
  // DDD chegaralari: presentation → application → domain ← infrastructure
  layer('domain', [FRAMEWORK, CONFIG, OUTER_LAYERS, OTHER_CONTEXT]),
  layer('application', [DRIVERS, CONFIG, ADAPTERS, OTHER_CONTEXT]),
  layer('presentation', [DRIVERS, OWN_DOMAIN, INFRASTRUCTURE, OTHER_CONTEXT]),
  layer('infrastructure', [PRESENTATION, OTHER_CONTEXT]),
  {
    // web tsconfig'da noUnused* yo'q: Next yaratgan .next/dev/types fayllari undan o'tmaydi
    files: ['**/*.{ts,tsx}'],
    plugins: { '@typescript-eslint': tseslint.plugin },
    rules: { '@typescript-eslint/no-unused-vars': ['error', { argsIgnorePattern: '^_' }] },
  },
  prettier,
]);
