# Dizayn o'lchovlari

Haqiqiy Notion'dan (app.notion.com, 1280px oyna) 2026-12-28 da o'lchangan. Qaysi qismi qurilishi: [SCOPE.md](SCOPE.md).

## Ranglar

| Vazifasi                            | Yorug'                                 | Qorong'i                   |
| ----------------------------------- | -------------------------------------- | -------------------------- |
| Asosiy matn                         | `rgb(44 44 43)`                        | `rgb(240 239 237)`         |
| Sidebar qatori matni                | `rgb(95 94 89)`                        | `rgb(188 186 182)`         |
| Ikkinchi darajali matn (ustun nomi) | `rgb(125 122 117)`                     | `rgb(173 169 163)`         |
| Qidiruv maydoni matni               | `rgb(161 158 153)`                     | `rgb(125 122 117)`         |
| Sahifa foni                         | `rgb(255 255 255)`                     | `rgb(25 25 25)`            |
| Sidebar foni                        | `rgb(249 248 247)`                     | `rgb(32 32 32)`            |
| Sidebar o'ng chizig'i               | `rgb(240 239 237)`                     | `rgb(44 44 43)`            |
| Tanlangan tab foni                  | `rgb(33 27 23 / 0.05)`                 | `rgb(255 255 255 / 0.055)` |
| Asosiy tugma: fon / matn            | `rgb(39 131 222)` / `rgb(243 249 253)` | bir xil                    |

## Login va ro'yxatdan o'tish

- Ustun 360px, markazda; logo tepada. Sarlavha va izoh 22px/26px, 600; izoh kulrang.
- Yorliq 12px/500; maydon 40px, radius 8px, matn 15px, ichki chekka 16px, fokusda ko'k hoshiya.
- "Continue" 40px, radius 8px, 14px/500, ko'k. Pastida "or continue with" va 72px balandlikdagi provayder tugmalari
  (Notion'da qatorida uchta; bizda faqat Google, shuning uchun u to'liq kenglikda), so'ng "New user? Sign up".

## Sidebar

- Kengligi 270px. Yuqorida yopish tugmasi 28×28, radius 6px, chapdan 12px.
- Qidiruv maydoni: 246×32, radius 8px, 14px matn, o'ngda ⌘K belgisi.
- Qator: balandligi 30px (oradagi masofa 1px), radius 6px, chetdan 8px. Ikonka 20×20, matn 46px dan boshlanadi.
- Qator ustiga borilganda: ikonka o'rnida ochish belgisi, o'ngda "+" va "•••".
- Pastda, chiziq ostida workspace almashtirgich.
- Bo'limlar: Workspace, Shared, Private; sarlavhasi 28px, 12px matn, ustiga borilganda o'ngda "+". Bo'sh Shared ko'rinmaydi,
  mehmonda faqat Shared bor.

## Sahifa

- Yuqori panel 44px; tugmalar 28px, radius 6px, 14px matn. Chapda sahifa nomi.
- Share oynasi 430px, tugmaning o'ng chetidan ochiladi: taklif qatori, odamlar, General access (Only people invited,
  Everyone at …, Anyone on the web with link), Copy link. Shaxsiy sahifada tugmada qulf, ulashilganida odamlar belgisi.
- Sahifa nomi yonida uning joyi (Workspace, Shared, Private): 24px, kulrang, bosilsa "Move page to…" ochiladi. Web'ga ochiq
  bo'lsa ko'k "Public"; huquqi ham yoziladi (masalan "Can view", Notion'da bunday yozuv yo'q); egasida va shaxsiy sahifada
  to'liq huquq yozilmaydi.
- Rol: mehmonda sariq "Guest", a'zoda kulrang "Member" belgisi workspace nomi yonida (sidebar, menyu, Share), mehmonga sahifa tepasida yopiladigan eslatma.
- Kontent kengligi 720px, ichki chekka 8px. Sarlavha 40px/48px, qalinligi 700.
- Matn 16px/24px. Checkbox va toggle: belgi ustuni 24px, matn undan keyin.

## Database

- Sarlavha 32px/38.4px, qalinligi 700. Ostida ko'rinish tabi (dumaloq), o'ngda ikonkalar va "New".
- "New" tugmasi: balandligi 28px, radius 6px, 14px, qalinligi 500, yonida ochiladigan qismi.
- View settings paneli: o'ngda, sarlavhasi 12px qalinligi 500; qator 274×28, radius 6px, 14px matn, 29px qadam;
  o'ngda joriy qiymat va "›".

- Ustun sarlavhasi 36px, 14px matn; qator taxminan 37px. Name ustuni 280px, yangi ustun 200px.

### Calendar (haqiqiy Notion'dan, 2026-12-29)

- Haftalar sahifaning o'zida to'xtovsiz aylanadi, ochilganda bugungi hafta tepada. Oy nomi (14px/600) va hafta kunlari
  yuqorida yopishib turadi, nomi aylantirishga ergashadi. O'ngda "No date (N)", "‹ Today ›".
- Hafta kamida 118px, dam olish kunlari sidebar rangida. Kun raqami o'ngda 14px, bugun qizil doira, boshqa oy kulrang,
  oyning birinchisi "Jan 1". Kun ustiga borilganda chapda 24px "+".
- Karta: 28px, radius 6px, matn 14px/600, yonlari 6px, orasi 3px; ustunlar nom ostida. Yangi ko'rinishda faqat nom.
- Sahifa o'rtada ochiladi. Hafta dushanbadan boshlanadi (Notion'da yakshanbadan ham bo'ladi).
- Telefonda kunlarda nuqtalar, tanlangan kunning sahifalari ostida.

### Timeline (haqiqiy Notion'dan, 2026-12-29)

- To'liq kenglikda. Kun kengligi Month'da 38px. Sarlavhada oylar 14px/600 (yil faqat chapdagisida), kunlar 12px; bugun
  qizil doira, "hozir" qizil chiziq va nuqta.
- Qator 35px, karta 34px, radius 6px; sig'magan nom kartadan o'ngga chiqib turadi. Ustiga borilganda kunlari sarlavhada
  kulrang bilan belgilanadi. Ekrandan tashqaridagi karta uchun chetda 16px strelka.
- Jadval sukut bo'yicha yopiq: "»" ochadi, "«" yopadi, nom ustuni 268px. Sahifa yonda ochiladi.

## Muharrir

| Blok                   | Matn                     | Blok balandligi (1 qator)          |
| ---------------------- | ------------------------ | ---------------------------------- |
| Text                   | 16px/24px, 400           | 40px                               |
| Heading 1              | 30px/39px, 600           | 79px                               |
| Heading 2              | 24px/31.2px, 600         | 67px                               |
| Heading 3              | 20px/26px, 600           | 58px                               |
| Ro'yxat, to-do, toggle | 16px/24px, 400           | 30px (guruh chetida biroz ko'proq) |
| Quote                  | 16px/24px, chapda chiziq | 40px                               |
| Divider                | –                        | 13px                               |

- Ichki daraja har safar 32px suriladi. Markdown belgilari: `#`…`####`, `-`, `1.`, `[]`, `>`, `"`, `---`, ` ``` `.
- **"/" menyusi:** 324px keng, radius 10px, qator 32px, radius 6px. Blok ichida "Type to search" yozuvi chiqadi, pastida
  "Close menu" (esc). Tartibi: Text, Heading 1–4, Bulleted, Numbered, To-do, Toggle, Page, Callout, Quote, Table,
  Divider, Link to page, Image, Video, Audio, Code, File, Web bookmark, Table view, Board view.
- **Blok tutqichi:** ustiga borilganda chapda "+" va "⋮⋮". Bosilsa blok ko'k bo'lib belgilanadi va qidiruvli menyu ochiladi:
  Turn into, Color, Copy link, Duplicate (⌘D), Move to (⌘⇧P), Delete.
- **Matn belgilanganda:** blok turi, rang, B, I, U, formatni tozalash, havola, chizilgan, kod, formula.
- Sarlavhada Enter birinchi blokka o'tadi. Bo'sh ro'yxat qatorida Enter ro'yxatdan chiqaradi, ichkaridagisi avval bir
  daraja tashqariga suriladi. Ochiq toggle'dan keyingi Enter uning ichiga yozadi.

**Bizda hali yo'q:** blok menyusida "Copy link" va "Move to", menyuda qidiruv.

## Rasm va fayllar

2026-12-29 da haqiqiy Notion'dan o'lchangan.

- **Bo'sh blok:** "/image" + Enter to'liq kenglikda 46px och kulrang joy qo'yadi, ichida ikonka va kulrang yozuv: "Add an
  image", "Embed or upload a video", "Embed or upload an audio file", "Upload or embed a file". Ostida, o'rtada darhol
  518px oyna ochiladi: Upload ("Upload file" tugmasi) va Link tablari, faolining ostida chiziq. Joy bosilsa oyna qayta
  ochiladi, Escape faqat oynani yopadi.
- **Muqova:** yuqori panel ostida, to'liq kenglikda, balandligi 30vh (ko'pi bilan 280px); ikonka uning pastki chetiga chiqib
  turadi. Sarlavha ustiga borilganda "Add icon" va "Add cover"; Add cover galereyadan tasodifiysini qo'yadi. Muqova ustiga
  borilganda o'ng yuqorida (12px) qo'shilgan tugmalar: Change, Reposition, yuklab olish. Reposition'da "Save position",
  "Cancel" va "Drag image to reposition".
- **Change oynasi:** 515px; Gallery, Upload, Link, o'ngda "Remove". "Color & Gradient" bo'limi: 4 ustun, plitka 117×61,
  radius 4px, orasi 6px; 4 ta rang va 5 ta gradient (`--cover-*`). Qorong'i mavzudagi qiymatlari taxminiy.

O'lchanmagan, taxminan qilingan: rasm ustidagi tugmalar tartibi, yuklash foizi va xatosi ko'rinishi, Files katagi oynasi.

**Bizda yo'q:** Unsplash va GIPHY tablari, ikonkada tayyor belgilar to'plami.

## Birga tahrirlash

- Sahifani ochgan boshqalar yuqorida, Share chap tomonida: 24px avatarlar ustma-ust, ko'pi bilan 4 ta, qolgani `+N`.
  Bosilsa o'sha odam turgan blokka suradi. Shu sahifani o'zi ikki oynada ochsa, o'zi ko'rinmaydi.
- Kim qaysi blokda yozayotgani blokning chap chetida 20px avatar. Notion'dagi kabi boshqalarning kursori chizilmaydi.

## Database xatti-harakati

- Birinchi ustun qo'shilganda panelga filtr, saralash va qidiruv ikonkalari chiqadi.
- **Ustun turlari:** Text, Number, Select, Multi-select, Status, Date, Person, Files, Checkbox, URL, Phone, Email, Formula,
  Button, ID, Place, Created/Last edited time va by. (Ro'yxat o'rtasi to'liq ko'rilmagan.)
- **Status:** uch guruh (To-do, In progress, Complete); yangi qatorga o'zi "Not started" qo'yiladi. Oynasida tepada tanlangani
  va kursor, chiziq bilan ajratilgan guruhlar, oxirida "Edit property": nom, guruhlar "+" bilan, qatorda tutqich, pill,
  "DEFAULT" va strelka (nom, rang, guruh, sukut, o'chirish), Wrap content, Display as (Select / Checkbox).
- **Sana oynasi:** kiritish (vaqt yoqilsa ikki yarim: sana | vaqt), kalendar (tanlangan kun ko'k, bugun qizil doira) ustida
  "Today", vaqt yoqilganda "Now". Keyin End date, Date format, Include time (sukut 9:00 AM), Time format, Remind, chiziq, Clear.
  Qiymat o'ngda kulrang, ro'yxati yonida ochiladi.
- **Sana formati** ustunniki: Full date (`January 5, 2027 9:00 AM`, sukut), Short date, Month/Day/Year, Day/Month/Year,
  Year/Month/Day, Relative; vaqti 12 yoki 24 soat.
- **Remind:** vaqtsiz sanada None, On day of event, 1 day, 2 days, 1 week before (hammasi 9:00 AM). Vaqtlida None, At time of
  event, 5/10/15/30 minutes, 1 hour, 2 hours before, 1 day va 2 days before (bu ikkisi baribir 9:00 AM).
- **Muddat o'tishi:** eslatmasi bor o'tgan sana qizil va soat belgisi bilan chiqadi, status "Done" bo'lsa ham.
  Eslatmasiz o'tgan sana oddiy rangda qoladi.
- **Inbox:** sidebar tepasida, "New page" qalamidan oldin 28px ikonka, o'qilmagani belgida. Panel 373px, sidebar yonida
  kontent ustida, soyali. Sarlavha 14px/600, o'ngda "<<" va filtr: Status — Unread & read (sukut), Unread, Archived.
  Bo'shida o'rtada kulrang belgi va "You're all caught up".
- **Sana filtri:** Is, Is before, Is after, Is on or before, Is on or after, Is between, Is relative to today, Is empty,
  Is not empty. Sukut bo'yicha "This week". Natija bo'sh bo'lsa "Edit filters" va "New page" tugmalari chiqadi.
- **Ustun menyusi:** nom, Edit property, Change type, Filter, Sort, Calculate, Freeze, Hide, Wrap content, Insert left/right,
  Duplicate va boshqalar.
- **Qator ham sahifa:** ustiga borilganda OPEN tugmasi; o'ng yarmida sahifa ochiladi (sarlavha, xususiyatlar, muharrir).
  Qator belgilansa ustida ommaviy tahrirlash paneli chiqadi (Shift oraliqni belgilaydi, Escape bekor qiladi).

**Bizda hali yo'q:** Formula, Button, ID, Place turlari; Timezone; Freeze.

**Taxmin, Notion'da o'lchanmagan:** vaqtsiz sana kun tugagach, oraliq esa oxirida qizaradi; "Today" shu kunni tanlaydi;
Inbox tashqarisi bosilsa yopiladi; Inbox qatorining ko'rinishi.

## Database ko'rinishlari

2026-12-29 da o'lchangan.

- **Tablar:** "+" oxirgi tabdan keyin; menyusi 356px, 4 ustunli katakchalar. Yangi ko'rinish qo'shilgach "New view" sozlamalari
  ochiladi, nom maydoni fokusda; nomsiz qolsa turining nomini oladi.
- **View settings tartibi:** nom, Layout, Property visibility, Filter, Sort, Group, Copy link to view.
- **Board:** ustun 276px, oralig'i 12px, radius 10px, foni variant rangining ~3-6% i. Sarlavhada belgi va guruh rangidagi son,
  "•••" va "+" faqat ustiga borilganda. Karta 260px, faqat nomi bo'lsa 38px, matn 14px/500. "+ New page" xuddi shunday hoshiyali
  katak. Sukut: Color columns va Wrap yoqilgan, preview yo'q. Bo'sh "No Status" ustuni chiqmaydi.
- **Karta:** ustiga borilganda qalam va "•••"; menyusi qidiruvli, pastida oxirgi tahrir. Menyu ochiqligida karta ko'karadi.
- **Ustun menyusi:** Edit groups, Hide aggregation, Hide group, Move to Trash (guruhdagi hamma sahifa).
- **Gallery:** o'rtacha karta ~260px, preview 144px, oralig'i 12px; preview'da sahifa matnining boshi (rasm bilan boshlansa o'sha rasm), bo'sh sahifada muqovasi; "+ New page" kulrang katak. Markazda ochiladi.
- **List:** qator 31px, chiziqsiz; ustunlar o'ngda.
- **Guruhlangan Table:** har guruhning o'z sarlavha qatori, qatorlari va "+ New page" i, oralig'i 24px; bo'sh guruhlar sukut
  bo'yicha yashirin, soni ko'rsatilmaydi.
- **Bizdagi farqlar:** karta menyusida "Move to group", "Move up" va "Move down" bor (sudramasdan ko'chirish uchun);
  sana faqat oy bo'yicha, son va matn aniq qiymati bo'yicha guruhlanadi.

## Hali tekshirilmagan

Saralash oynasi, boshqa turlar filtri, ustun kengligini o'zgartirish, sudrab ko'chirish, ⌘Z, nusxalash-qo'yish.
