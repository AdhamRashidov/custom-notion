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

**Bizda hali yo'q:** rasm/fayl bloklari (saqlash joyi kerak), blok menyusida "Copy link" va "Move to", menyuda qidiruv.

## Birga tahrirlash

- Sahifani ochgan boshqalar yuqorida, Share chap tomonida: 24px avatarlar ustma-ust, ko'pi bilan 4 ta, qolgani `+N`.
  Bosilsa o'sha odam turgan blokka suradi. Shu sahifani o'zi ikki oynada ochsa, o'zi ko'rinmaydi.
- Kim qaysi blokda yozayotgani blokning chap chetida 20px avatar. Notion'dagi kabi boshqalarning kursori chizilmaydi.

## Database xatti-harakati

- Birinchi ustun qo'shilganda panelga filtr, saralash va qidiruv ikonkalari chiqadi.
- **Ustun turlari:** Text, Number, Select, Multi-select, Status, Date, Person, Files, Checkbox, URL, Phone, Email, Formula,
  Button, ID, Place, Created/Last edited time va by. (Ro'yxat o'rtasi to'liq ko'rilmagan.)
- **Status:** uch guruh (To-do, In progress, Complete); yangi qatorga o'zi "Not started" qo'yiladi.
- **Sana oynasi:** matnli kiritish, kalendar (tanlangan kun ko'k, bugun qizil doira), End date, Date format, Include time,
  Remind (None, On day of event, 1 day / 2 days / 1 week before, hammasi 9:00), Clear.
- **Muddat o'tishi:** eslatmasi bor o'tgan sana qizil va soat belgisi bilan chiqadi, status "Done" bo'lsa ham.
  Eslatmasiz o'tgan sana oddiy rangda qoladi.
- **Sana filtri:** Is, Is before, Is after, Is on or before, Is on or after, Is between, Is relative to today, Is empty,
  Is not empty. Sukut bo'yicha "This week". Natija bo'sh bo'lsa "Edit filters" va "New page" tugmalari chiqadi.
- **Ustun menyusi:** nom, Edit property, Change type, Filter, Sort, Calculate, Freeze, Hide, Wrap content, Insert left/right,
  Duplicate va boshqalar.
- **Qator ham sahifa:** ustiga borilganda OPEN tugmasi; o'ng yarmida sahifa ochiladi (sarlavha, xususiyatlar, muharrir).
  Qator belgilansa ustida ommaviy tahrirlash paneli chiqadi.

**Bizda hali yo'q:** Person, Files, Formula, Button, ID, Place turlari; Remind va muddat bildirishnomasi; Calculate, Freeze,
Duplicate; qatorlarni ommaviy belgilash; Board va boshqa ko'rinishlar. Sana shu sabab hech qachon qizarmaydi.

## Hali tekshirilmagan

Saralash oynasi, boshqa turlar filtri, ustun kengligini o'zgartirish, sudrab ko'chirish, ⌘Z, nusxalash-qo'yish,
eslatma bildirishnomasi.
