# CLAUDE.md

Notion'dan ilhomlangan SaaS. Maqsad: AI'dan tashqari har bir Notion funksiyasi, UI va mantiq bilan birga.
Buyruqlar va tuzilma: [README.md](README.md).

## Arxitektura qoidalari

- API qatlamlari: `presentation → application → domain ← infrastructure`. Chegaralarni ESLint tekshiradi.
- Context'lar bir-biriga faqat application service orqali murojaat qiladi (`page → workspace`, `identity → workspace`).
- API'da konstruktor parametrlari doim `@Inject(Token)` bilan: tsx va vitest `emitDecoratorMetadata` ni qo'llamaydi.
- API ESM: nisbiy importlar `.js` bilan tugaydi.
- Barcha marshrutlar sukut bo'yicha himoyalangan; ochig'i `@Public()`. Har bir amal workspace a'zoligini tekshiradi, begonaga 404.
- Javob: `{ success: true, data }` yoki `{ success: false, error: { code, message, fields? } }`.
- Kiruvchi ma'lumot sxemasi `packages/shared` da bitta; web formasi va API bir xil sxemani ishlatadi.

## Auth qoidalari

- Hisob faqat email egaligi tasdiqlangach (kod yoki Google) yaratiladi; ochiq ro'yxatdan o'tish endpoint'i yo'q.
- Kod 10 daqiqa, 5 urinish, bir martalik; soatiga 6 ta. Limitlar `rate_limits` jadvalida.
- Parol eski parolsiz faqat so'nggi 15 daqiqada email kodi bilan ochilgan sessiyada almashadi; boshqa sessiyalar yopiladi.
- API faqat JSON body qabul qiladi (CSRF himoyasi). `express.urlencoded` ni yoqmang.
- Vitest 3 da qoldirilgan: 5-versiya npm 11.5 da `npm i <paket>` dan keyin native modulini yo'qotadi.

## Sahifalar modeli

- Daraxt `parent_id` + `position` (fractional index, `COLLATE "C"`). Qo'shnilar qayta raqamlanmaydi.
- Daraxtni o'zgartiruvchi har bir amal `lockTree` ostida bajariladi, aks holda sikl yoki takror kalit paydo bo'ladi.
- Trash butun daraxtga `trashed_root_id` qo'yadi; ro'yxatda faqat ildiz ko'rinadi va faqat u tiklanadi/o'chiriladi.

## Web

- Server holati TanStack Query'da, brauzer UI holati `lib/ui-store.ts` da.
- API'ga `/api/*` rewrite orqali murojaat qilinadi; sessiya httpOnly cookie'da, tokenga JS'dan tegilmaydi.
- Ranglar faqat `globals.css` tokenlari orqali. Loading = Skeleton, Error = qayta urinish tugmasi, Empty holati majburiy.
- UI matnlari ingliz tilida (Notion kabi), kod izohlari va hujjatlar o'zbekcha.
