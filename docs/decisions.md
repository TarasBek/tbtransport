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
