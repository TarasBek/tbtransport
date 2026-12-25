# Decisions made while moving to Angular

Each line: what was unclear, what was chosen, why. The safer option was taken every time.

1. **Where the new app lives.** In `ng/` with its own `package.json`, next to the old app. The old build,
   tests and publishing are not touched, so nothing changes for people until a screen is switched on.
2. **Angular version.** 22 (latest stable in December 2026): standalone components, signals, zoneless,
   Vitest for unit tests, the new control flow (`@if`, `@for` with `track`).
3. **Logic that is already TypeScript** (`shim/lib/*.ts`, `shim/pages/logic/*.ts`) is moved into
   `ng/src/app/lib/` and the old files import it from there, so there is one copy of every formula.
4. **Translations.** Texts get keys (`expenses.form.title`) in `ng/src/i18n/uk.json`. The other seven
   languages are generated from the existing dictionaries in `www/i18n/` by `ng/tools/i18n.mjs`, so
   already translated words are reused. CI fails if a key is missing in any language.
5. **Theme.** Real CSS variables for light and dark (colours taken from the reference screenshots),
   instead of the old automatic colour translation. The choice is read from the same `tb_theme` key.
6. **Data.** The same Supabase table (`docs`, `ns = 'ausgaben'` etc.) and the same offline store
   (IndexedDB `tb-offline`, same keys and queue format), so old and new screens see the same data and
   a change waiting in the queue is sent by whichever runs first. Nothing in the database changes.
7. **Sign-in.** The same Supabase session in `localStorage`: whoever is signed in to the old app is signed
   in to the new one. The new sign-in page offers e-mail + password and Google (web); the native Google
   sign-in uses the existing Java plugin through `platform/`.
8. **Preview.** Pushes to `angular` do not publish anything (publishing runs only on `main`). CI builds the
   new app and keeps it as a downloadable artifact; a demo build with sample data (no account, nothing
   sent anywhere) is published as a private Claude artifact so it can be opened on the phone.
9. **Receipt photos.** Photos stay on the user's Google Drive only, as before. Until the Drive part is
   moved, the new Expenses screen keeps the photo flow of the old one (see the to-do list in the summary).
10. **Addresses inside the new app** use `#/expenses` (hash routing): they work from any folder, offline and in
    the Android app without a server that knows the addresses.
11. **Fonts.** Manrope is loaded from Google Fonts at run time, like the old pages. The build does not inline
    it (that needs Google Fonts during the build, which is not always reachable).
12. **Size budget.** First load up to 600 kB (warning), because the Supabase library is needed before the
    first screen (sign-in). Screens are loaded only when opened.
13. **Bottom menu.** Screens that are not moved yet open the old page next to the new app (`../status.html`
    …). The menu is the driver's; a logist-only menu comes with the Loads screen.
14. **Expenses** now has everything the old page has: place on the map (Leaflet, in `shared/map-pick`, to be
    reused by trips and the planner), receipt scan with text recognition (Android app only, as before) and
    receipt photos on Google Drive. Shared components may use core services (places, translations) – the map
    picker needs TomTom. What still needs a real phone: the scanner, text recognition and Drive upload.
15. **Vignette type codes** (`y`, `d10` …) stay exactly as stored; their names are worked out from the length
    (`vignette.len.d10`), so old records keep working.
16. **Test style.** Unit tests: Vitest (Angular's runner). Browser tests: Playwright against the demo build,
    with a short «eventually» wait, because the screen redraws a moment after a click.
17. **Receipt parser** (`lib/receipt.ts`) was split into small functions (total, date, litres, VAT, vendor,
    currency, payment) to meet the 50-line rule; its tests are unchanged and pass.

## 18. Кабінет: що зроблено в новій версії
Перенесено: головна Кабінету, профіль (ім'я, телефон, авто, пароль, вихід, видалення акаунта), аналітика,
експорт в Excel (той самий файл, байт у байт), запчастини (свої й спільний список з другом), налаштування
(тема, мова, сповіщення, Google Диск), «поділитися статусом», ідея для розробника.
Ще ні: резервна копія, адмінка й скринька (лише для адміна), фірма/автопарк/запрошення й перемикач ролі
(разом із «Вантажами»), перевірка оновлень. Ці пункти поки відкривають старі сторінки.

## 19. Публічна сторінка статусу лишається старою
Посилання статусу (`status.html?u=…`) роздано людям, тому його сторінку не переношу: нова версія лише
показує й копіює те саме посилання.

## 20. Демо Кабінету
У демо профіль, пароль, вихід, ідея й запчастини працюють у пам'яті (core/demo-cabinet.ts); видалення
акаунта в демо завжди відмовляє – так безпечніше.
