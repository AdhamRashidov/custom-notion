# Nova

Notion'dan ilhomlangan workspace ilovasi (AI funksiyalarisiz). npm workspaces + Turborepo monorepo.

## Ishga tushirish

Kerak: Node 22.12+ va PostgreSQL 16+.

```bash
npm install                               # packages/shared ham yig'iladi: tiplar, migratsiya va testlar shunga tayanadi
cp apps/api/.env.example apps/api/.env    # DATABASE_URL ga o'z parolingiz va bazangizni yozing
createdb -h localhost -U postgres custom_notion
npm run db:migrate
npm run dev                               # web :3000, api :4000
```

Testlar shu serverdagi alohida `<baza>_test` bazasida ishlaydi (o'zi yaratiladi), dev ma'lumotlariga tegmaydi.
CI yoki masofaviy server uchun `TEST_DATABASE_URL` bering.

Postgres serveri sozlanmagan bo'lsa: `npm run db:start` loyiha ichida alohida server ko'taradi,
`DATABASE_URL=postgres://nova@127.0.0.1:5433/nova`.

| Buyruq                                 | Vazifasi                                          |
| -------------------------------------- | ------------------------------------------------- |
| `npm run typecheck` / `lint` / `build` | Tekshiruvlar                                      |
| `npm test`                             | API testlari (`<baza>_test` bazasida)             |
| `npm run db:generate`                  | `schema.ts` o'zgarganda yangi migratsiya yaratish |
| `npm run db:stop`                      | `db:start` serverini to'xtatish                   |

## Kirish (auth)

Email → hisobda parol bo'lsa parol, bo'lmasa emailga 6 xonali kod → yangi foydalanuvchi uchun onboarding.

- Lokal ishda `SMTP_URL` bo'sh bo'lsa kod API terminaliga yoziladi. `WEB_URL` localhost bo'lmasa `SMTP_URL` majburiy.
- Google tugmasi `GOOGLE_CLIENT_ID` va `GOOGLE_CLIENT_SECRET` berilganda ko'rinadi.
  Google Console'dagi redirect URI: `{WEB_URL}/api/v1/auth/google/callback`.

## Production

```bash
export API_URL=http://api:4000            # web uchun build'da ham, ishga tushganda ham kerak
npm run build
npm run db:migrate:prod -w @nova/api
npm run start -w @nova/api
npm run start -w @nova/web
```

- API uchun `DATABASE_URL`, `WEB_URL` (https), `SMTP_URL` va `MAIL_FROM` majburiy; ularsiz ishga tushmaydi.
- API porti internetga ochilmaydi: unga faqat web orqali (`/api/*`) murojaat qilinadi.
- API bitta jarayonda ishlaydi: birga tahrirlash holati uning xotirasida.
- `/api/v1/live` WebSocket: oldidagi proksi `Upgrade` sarlavhasini o'tkazishi va jim ulanishni kamida 60 soniya ushlashi kerak.
- Web oldida nginx yoki CDN bo'lishi va `X-Forwarded-For` ni mijozning haqiqiy IP'si bilan o'zi yozishi shart.
  Next.js bu sarlavhani tekshirmay uzatadi, shusiz IP bo'yicha limitlarni aylanib o'tish mumkin.
  Yana proksi qo'shilsa, `TRUST_PROXY_HOPS` ni oshiring (sukut bo'yicha 1).

## Tuzilma

```text
apps/web          Next.js (App Router), Tailwind, shadcn/ui, TanStack Query, RHF + Zod
  src/app         faqat marshrutlar
  src/features    auth, workspaces, pages, sidebar
  src/components  umumiy UI (ui/ = shadcn)
apps/api          NestJS, Drizzle, PostgreSQL
  src/modules     bounded context'lar: identity, workspace, page
    domain          biznes qoidalari va repository interfeyslari
    application     use case'lar
    infrastructure  repository'larning Drizzle implementatsiyasi
    presentation    controller, guard
  src/shared      umumiy yadro: xatolar, tranzaksiya, baza, filterlar
packages/shared   web va api uchun umumiy Zod sxemalari va tiplar
```
