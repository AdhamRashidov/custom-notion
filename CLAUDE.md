# CLAUDE.md

Notion'dan ilhomlangan SaaS. Maqsad: Notion'ning asosiy qismi, UI va mantiq bilan birga; AI va pullik funksiyalarsiz.
Buyruqlar va tuzilma: [README.md](README.md). Nima quriladi, nima yo'q: [docs/SCOPE.md](docs/SCOPE.md). UI o'lchovlari: [docs/DESIGN.md](docs/DESIGN.md).

## Git

- Ish faqat `adham` branch'ida (dev muhit). `main` ga merge'ni loyiha egasi qiladi yoki AI faqat uning aniq ruxsati bilan.
- Conventional Commits (`feat:`, `fix:`, `refactor:`, `docs:`, `chore:`).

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
- Kod uni so'ragan brauzerga bog'langan (`nova_flow` cookie), 10 daqiqa, 5 urinish, bir martalik.
- Kirish limitlari `identity/domain/rate-limit.ts` da, taklif limiti `workspace/domain/members.ts` da. `RateLimiter` va `Mailer`
  portlari umumiy: `shared/application`.
- Parol eski parolsiz faqat so'nggi 15 daqiqada email kodi bilan ochilgan sessiyada almashadi; boshqa sessiyalar yopiladi.
- Parolga tayanib yozadigan har bir amal foydalanuvchi qatorini qulflab, xeshni qayta tekshiradi.
- API bo'sh ulanishni oldidagi proksidan uzoqroq ushlaydi (`main.ts`): teskarisida tasodifiy 500 chiqadi.
- Baza xatolari logga so'rov parametrlarisiz yoziladi (`shared/database-error.ts`): ularda parol xeshi bo'lishi mumkin.
- Testlarda klient `browser(t)` yoki `signUp(t)` orqali olinadi: har biri alohida IP, limitlar aralashmaydi.
- API faqat JSON body qabul qiladi, o'zgartiruvchi so'rovni begona `Origin` dan rad etadi (`ForeignOriginGuard`): CSRF himoyasi.
  `express.urlencoded` ni yoqmang.
- `esbuild` ildizdagi `overrides` bilan bitta versiyada: aks holda `npm install` `tsx` ning binar faylini o'chirib yuboradi.
- Vitest 3 da qoldirilgan: 5-versiya npm 11.5 da `npm i <paket>` dan keyin native modulini yo'qotadi.

## Hisoblar va a'zolar

- Bir brauzerda 5 tagacha hisob: faoli `nova_session`, qolganlari `nova_accounts` cookie'sida. Ro'yxatni faqat
  `BrowserAccountsService` o'zgartiradi.
- Har bir oyna o'z hisobiga bog'langan (`bindToUser` → `x-nova-user` sarlavhasi): boshqa oynada hisob almashsa ham yozuv
  begona nomidan ketmaydi. Sarlavha faqat shu brauzer cookie'laridagi hisoblardan tanlaydi, huquq bermaydi.
- Hisob almashganda, chiqqanda va workspace'dan ketganda `reloadAt`: xotirada oldingi ma'lumot qolmaydi.
- Email taklifi hisob bo'lsa darrov, bo'lmasa shu email bilan birinchi kirishda a'zolikka aylanadi (`acceptInvites`).
- Rol va a'zolikni o'zgartiruvchi amal workspace'ni qulflaydi: kamida bitta egasi qoladi (`assertCanLoseOwner`).

## Sahifalar modeli

- Daraxt `parent_id` + `position` (fractional index, `COLLATE "C"`). Qo'shnilar faqat kalit 200 belgidan oshganda qayta raqamlanadi.
- Daraxtni o'zgartiruvchi har bir amal `lockTree` ostida bajariladi, aks holda sikl yoki takror kalit paydo bo'ladi.
  Sarlavha va ikonka daraxtga tegmaydi: ular qulfsiz yoziladi.
- Trash butun daraxtga `trashed_root_id` qo'yadi; ro'yxatda faqat ildiz ko'rinadi va faqat u tiklanadi/o'chiriladi.
  Ildiz butunlay o'chirilganda ostidagi alohida o'chirilgan sahifalar Trash'da mustaqil qoladi.

## Ruxsatlar

- Sahifaga kim nima qila olishini faqat `PageAccessService.open(id, userId, daraja)` hal qiladi; qoidalarning o'zi sof
  `page/domain/access.ts` da (testi yonida). Sahifaga tegadigan yangi amal albatta shundan o'tadi.
- Darajalar: `view < content < edit < full`. Eng yaqin sozlama ustun; odamning o'ziga berilgani hammanikidan ustun
  (a'zoga `view` berilsa faqat o'qiydi, Notion'da esa kattasi yutadi); `workspace_access = 'none'` merosni uzadi.
  Workspace egasi ham begona shaxsiy sahifani ko'rmaydi.
- Alohida huquq email bo'yicha (`page_grants`): hisobi yo'q odam o'sha email bilan kirgach ishlaydi.
- Daraxt yoki a'zolar o'zgarganda `AccessKeeperService` ishlaydi: `detach` (otasidan ajralganda huquqlar o'ziga ko'chadi),
  `absorb` (ota beradigan takror huquqlar olinadi), `ensureManaged` (ichki sahifalarda ham `full` huquqli a'zo qoladi).
  Mehmon boshqaruvchi hisoblanmaydi. A'zo ketsa yolg'iz boshqargan sahifalari egasiga o'tadi (`onDeparture`).
- Sahifani boshqa otaga ko'chirish `full` talab qiladi: joy bilan huquqlar ham almashadi.
- O'chirayotgan odamga ko'rinmaydigan ichki sahifa o'chmaydi, ildizga chiqadi.
- Mehmon = `guest` roli: `requireMember` uni rad etadi, `requireParticipant` qabul qiladi.
- Havola orqali o'qish ro'yxatlarga kirmaydi. Marshrutda `@OptionalAuth()` va `@ViewerId()`; web'da `proxy.ts` kirmagan
  odamga shu manzilning o'zida `SharedPage` ni ko'rsatadi.
- Web'da tugma va maydonlar `can(page, daraja)` bilan ochiladi. Ko'ruvchiga ko'rinmas otaning id'si berilmaydi.
- Sahifa komponentlarini kirmagan odam ham ochadi: ularda himoyalangan so'rov shartsiz yuborilmaydi, 401 login'ga olib ketadi.
- "Move to" joylari va huquq o'zgarishi sof `features/pages/move-targets.ts` da (testi yonida).

## Sahifa kontenti va birga tahrirlash

- Matn Yjs hujjati: `page_contents.state`. Eski `blocks` faqat birinchi ochilishda o'giriladi (`initial-content.ts`).
  REST'da matn endpoint'i yo'q: hammasi bitta WebSocket orqali (`/api/v1/live`, protokoli `packages/shared/live.ts`).
- Serverda ochiq sahifa = `Room` (`modules/live`). `saved` faqat bazaga yozilgach yuboriladi. Huquq har o'zgarishda va
  daqiqada bir qayta tekshiriladi; havola orqali o'qiyotgan odam boshqalarni ko'rmaydi va ko'rinmaydi.
- Yjs'da ko'chirish va tur almashtirish = o'chirib, nusxasini qo'yish. Shu lahzada boshqa odam yozgani yo'qolmasligini
  faqat server ta'minlaydi (`live/domain/merge.ts`, testi yonida). Xonadagi hujjatda `gc` ataylab o'chiq; o'chirilgan
  matn brauzerga yuborilmaydi (`compact`).
- Web'da `live/page-room.ts`: o'z tahriri qabul qilinguncha begonasini ushlab turadi, saqlanmaganini `unsent-edits.ts`
  orqali brauzerda qoldiradi. `use-shared-blocks.ts` ni olib tashlamang: `y-prosemirror` busiz blok id'larini almashtiradi.
- Ma'lumot o'zgartiradigan yangi amal tranzaksiya ichida `Changes.publish` chaqiradi: commit'dan keyin boshqalarning
  ochiq oynalari shu qismni qayta oladi (`use-live-updates.ts`).
- Bitta API jarayoni mo'ljallangan: `Changes` va xonalar xotirada. Ikkinchisi qo'shilsa ular orasiga umumiy kanal kerak.
- Blok turlari ro'yxati va tartibi bitta joyda: `editor/schema.ts` (`BLOCK_MENU`).

## Database (Table)

- Database ham, uning qatori ham oddiy sahifa: `pages.kind = 'database'`, qator `parent_id` orqali ulanadi. Sarlavha, ikonka,
  tartib va trash sahifalar modelidan keladi; `modules/table` faqat ustunlar, ko'rinish va qiymatlarni saqlaydi.
- Bir database'da bir nechta ko'rinish (`views`): Table, Board, Calendar, Timeline, List, Gallery. Hammasi bitta `LayoutProps` oladi
  (`features/database/layouts.tsx`): filtr, qidiruv va saralash allaqachon qo'llangan. Board'ga guruh, Calendar va Timeline'ga
  sana ustuni kerak: yo'q bo'lsa server o'zi yaratadi (`Table.settled`). Yangi sozlama `viewSettings` va `defaultView` ga qo'shiladi.
- Aylantirish bir tomonlama va server tasdig'idan keyin ko'rsatiladi (`useTurnIntoDatabase`): ungacha jadval so'rovi 404 oladi.
- Qiymatni o'qish va turini almashtirish qoidalari `packages/shared/property-value.ts` da: API ham, "necha qiymat yo'qoladi"
  savoli ham shundan foydalanadi. Qiymat doim `cellValue()` orqali o'qiladi: o'chirilgan variantlarni shu tashlaydi.
- Filtr, saralash va qidiruv brauzerda, sof funksiyalarda: `features/database/query.ts` (testi yonida). Sanalar mahalliy matn.
- Odamlar: `usePersonName()` ismni, `useAssignablePeople` tanlash ro'yxatini beradi. `DatabaseDto.people` da faqat jadvalda
  uchraydigan odamlar, email'siz: uni kirmagan odam ham oladi. Ketgan odamning ismi qoladi, qayta qo'shib bo'lmaydi.
- Sana matni faqat `formatDate(value, property)` orqali: format ustunniki. Eslatma vaqti (`reminder.at`) brauzerda UTC lahza
  qilib hisoblanadi (`reminders.ts`), server vaqt mintaqasini bilmaydi.
- Sukutdagi holat saqlanmaydi; u almashsa server eski kataklarga avvalgisini yozib qo'yadi (`keepingStatuses`).
- Kataklar va ko'rinish `useDatabaseActions` orqali o'zgaradi: darhol ko'rinadi, serverga bitta navbatda boradi.
- Guruhlash sof `group/group.ts` da, hisoblar `calculate.ts` da (testlari yonida). Qatorni guruhlar orasida va ichida
  ko'chirish hamma ko'rinishda bitta `useRowMoves` orqali; sudrashning o'zi `use-drag.ts`.
- Ko'rinish turlari `layouts.tsx` da ro'yxatga olinadi: tarkibi va Layout bo'limidagi sozlamalari (`Settings`).
- Ommaviy amal (`/databases/:id/values`, `/pages/trash`, `/pages/restore`) bitta tranzaksiya, ko'pi bilan `BULK_MAX` qator.
- Darhol saqlanadigan matn maydonlari `useDraft` orqali: Escape bekor qiladi, maydon yoki sahifa yopilsa saqlanadi.
- Menyudan maydon yoki oyna ochadigan ish `useAfterClose` orqali, aks holda yopilayotgan menyu fokusni tortib oladi.

## Fayllar

- Fayl bazada (`files`, `file_chunks`), 2 MB bo'laklarda; huquqi sahifasidan keladi. Yagona JSON bo'lmagan so'rov
  `PUT /files/:id/chunks/:index`: uni `OwnOriginGuard` himoya qiladi.
- Fayl turini server o'zi aniqlaydi; SVG, HTML va noma'lumi faqat yuklab olinadi. Manzil faqat `fileSrc`/`mediaSrc` orqali.
- Files katagiga faqat shu qatorga yuklangan fayl yoziladi. Yuklangan fayl blokka `editBlock` orqali tushadi.

## Calendar va Timeline

- Ikkalasi `useSchedule` orqali: sana ustuni, sudrash va huquq shu yerda. Sudrash `use-date-drag.ts` da (pointer hodisalari).
- Sanani surish faqat `date-move.ts` da: soat matn sifatida suriladi, `reminder.at` esa boshlanish bilan birga (testi yonida).
- Joylashuv sof funksiyalarda: `calendar/layout.ts`, `timeline/lines.ts`. Timeline faqat ko'rinadigan qator va kunlarni chizadi.
- Yopishgan jadval ustida `scroll-padding` ishlatilmaydi: fokus vaqt o'qini surib yuboradi.

## Eslatma va Inbox

- Bog'liqlik yo'nalishi: `table → notification → page`. Katak yozilishining oqibatlari `CellEffectsService` da, o'sha tranzaksiyada.
- `reminders` jadvali navbat: `ReminderScheduler` 5 soniyada tekshiradi, `take` qator qulfi bilan bir martalikni ta'minlaydi.
  O'chib turgan paytdagilari yoqilgach ketadi, Trash'dagisi tiklanguncha kutadi, o'tgan vaqtga qo'yilgani yuborilmaydi.
- Xabarni faqat sahifani ocha oladigan odam oladi va ko'radi; `{ notified }` faqat o'sha odamning oynalariga boradi.

## Web

- Server holati TanStack Query'da, brauzer UI holati `lib/ui-store.ts` da.
- API'ga `/api/*` rewrite orqali murojaat qilinadi; sessiya httpOnly cookie'da, tokenga JS'dan tegilmaydi.
- Saqlanmagan sahifa tahrirlari `features/pages/page-drafts.ts` da: server ro'yxati ustidan qo'yiladi, faqat saqlangach o'chadi.
- Komponent yo'qolgandan keyin ham kerak ish (navigatsiya, toast) `mutate` ga emas, `useMutation` ning o'ziga yoziladi.
- Ichki manzillar `lib/routes.ts` orqali; `?next=` faqat `safePath` dan o'tkaziladi (ochiq redirect bo'lmasin).
- Auth formalarida `SubmitButton`: hydration'gacha o'chiq, aks holda parol URL'ga tushishi mumkin.
- Ranglar faqat `globals.css` tokenlari orqali. Loading = Skeleton, Error = qayta urinish tugmasi, Empty holati majburiy.
- UI matnlari ingliz tilida (Notion kabi), kod izohlari va hujjatlar o'zbekcha.
