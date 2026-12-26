# How to change the new app (simple examples)

All paths are inside `ng/`. After a change run `npm test` and `npm run lint`; to see it, `npm run start:demo`
and open the address it prints (sample data, no account needed).

## Change a text
Texts live in `src/i18n/uk.json`. Find the text, change the words, keep the key:
```json
"expenses.form.add": "+ Додати витрату"
```
Other languages are made from the old app's dictionaries (ng/src/i18n/old). If the new words are not there, the check
(`npm run check:i18n`) lists the key; add the translation to `src/i18n/manual/<lang>.json`:
```json
{ "expenses.form.add": "+ Add expense" }
```

## Change a colour
All colours are in `src/styles.css`. Light theme at the top (`:root`), dark below (`html[data-theme='dark']`).
Example – a greener «good» colour in both themes:
```css
--ok: #128a40;            /* in :root */
--ok: #48c27e;            /* in html[data-theme='dark'] */
```
Open `#/showcase` to see every component with the new colour.

## Add a field to the expense form
1. `src/app/features/expenses/expense.model.ts`: add the field to `Expense`, `Draft`, `toExpense`,
   `blankDraft`, `draftOf` and `recordOf` (e.g. `plate: string`).
2. `expense-form/expense-form.html`: add a row:
   ```html
   <tb-field [label]="'expenses.form.plate' | t">
     <input #plateIn type="text" data-f="plate" [value]="d().plate" (input)="set({ plate: plateIn.value })" />
   </tb-field>
   ```
3. `src/i18n/uk.json`: `"expenses.form.plate": "Номер авто"` (and translations if the check asks).
4. A test in `expense.model.spec.ts` that the field is stored.

## Add a screen
1. `src/app/features/<name>/<name>.page.ts`, `.html`, `.css`, `.spec.ts` – copy the structure of
   `features/expenses/expenses.page.*`.
2. Data through a service in the same folder that uses `DocsStore` (never Supabase directly), like
   `expenses.service.ts`.
3. Address in `src/app/app.routes.ts`:
   ```ts
   { path: 'trips', canActivate: [signedIn], loadComponent: () => import('./features/trips/trips.page').then((m) => m.TripsPage) },
   ```
4. Menu item in `src/app/app.ts` (`MENU`): `route: '/trips'` instead of `href`.

## Run
```
cd ng
npm ci
npm run start:demo     # sample data
npm start              # real data (put config.js one folder up, as on the website)
```

## Check
```
npm run format && npm run lint && npm run check:arch && npm run check:i18n && npm run typecheck && npm test
npm run build:demo && npm run e2e
```
The same checks run in GitHub Actions on every push (`.github/workflows/ng.yml`).

## Publish
The new app is not published yet. When a screen is done (see `CLAUDE.md`), the owner decides to switch it on;
then its build goes next to the old pages and the menu points to it.
