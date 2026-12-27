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

18. **Cabinet scope.** Moved: home, profile (name, phone, vehicle, password, sign out, delete account),
    analytics, Excel export (the same file, byte for byte), car parts (own and shared with a friend),
    settings (theme, language, notifications, Google Drive), share status, idea for the developer.
    Not yet: backup, admin and inbox (admin only), firm/fleet/invites and role switch (with Loads), update
    check – these still open the old pages.
19. **Public status page stays old.** The `status.html?u=…` link is already handed out, so it is not moved;
    the new app only shows and copies that link.
20. **Cabinet demo.** Profile, password, sign out, idea and parts work in memory (`core/demo-cabinet.ts`);
    deleting the account always refuses in the demo – the safer choice.
21. **Loads, step 1: the driver's side.** Board (search, filters, distance, return load, alerts, «I'm free»),
    take / own price / counter offer / decline, «Mine» (confirm the order, next step, cancel, rating, «money
    came»). A delivered load writes its logbook trip as the old app does. Chat, order PDF, e-CMR, CMR photos,
    invoice and history still open the old page; the dispatcher's side comes next.
22. **Net per load: tolls of the real route** (moved later, see 37); until they are counted, the driver's own
    toll per km from his expenses (or 0.03 €/km), as the old app.
23. **Shared settings keys.** Filters (`tb_mk_f`), distance (`tb_mk_km`), tab (`tb_mk_view`) and the offline copy
    («loads») keep the old app's keys and shape, so switching between both apps keeps the choices.
24. **Loads, step 2: the driver's documents.** Transport order (on screen and as PDF), CMR photos to the driver's
    Drive, invoice (VAT rule, yearly number, PDF), history. PDF fonts are copied to `ng/public/fonts` (Angular
    only takes assets from inside its folder); the old app keeps its copy in `www/fonts`.
25. **Loads, step 3: the dispatcher.** Overview (tasks, trips on the road, statistics), own loads with offers
    (choose, refuse, counter, own drivers), tracking link for the client, drivers, invoices with Excel, the new
    load form (address search, stops, km, templates in the old `_mk/tpl` shape). Who sees which side comes from
    the profile's role (tb_me). In the demo, `localStorage.tb_role = 'logist'` opens the dispatcher's side.
26. **Not moved yet in Loads:** the map views (board map, trips on the road on a map), tolls by the real route in
    «net» (average toll per km for now), the desktop layout for dispatchers, the app owner's firm checks.
27. **Planner moved** (`features/planner`, logic in `lib/planner`). The same rules as the old page: route choice
    (auto / fastest / cheapest / shortest), countries outside the EU, vignettes, tunnels, distance tolls per
    country (exact French APRR/AREA tables, Italian / Polish / Spanish operators), detours without tolls, diesel per
    country, Google Maps links in parts, saved routes. The logic was checked against the old page on 10 made-up
    routes (both fed by the same fake TomTom): stretches, prices, notes, detours, diesel, links and the saved JSON
    are the same (only the last digit of some floating-point sums differs).
28. **Planner keeps the old keys and data.** Settings and last places stay in `rp_cfg`, `rp_from`, `rp_to`,
    `rp_via`, `rp_mode`; saved routes stay in docs `ns = planer` with the same JSON, so both apps open each other's
    routes. `frtoll.json` is copied to `ng/public` (Angular takes files only from its folder).
29. **Planner: TomTom straight from the app** (`core/planner-api.ts`), like the other moved screens, returning the
    shape the old connector returned. Not moved: the parser for pasted freight addresses in the place search
    (the planner gets towns and postal codes; the loads form has its own address search).
30. **Planner: dead parts of the old page not moved.** The «checked one link for the whole route» builder is switched
    off in the old page (`autoWhole` returns at once, its button is never shown) and the «countries allowed» list
    (`okccHTML`, `rp_okcc`) is never drawn – both stay out. A checked link saved by an old version is kept and
    saved again as it was.

31. **Cabinet extras moved.** Backup (weekly copy to the user's own Google Drive, the same files and `_profile/gdbackup`
    row as the old app, list of copies, restore from a copy or a file, plus «make a copy now»), «check for updates»
    (Android app only, GitHub releases as before), «invite people» with the count, and the driver / dispatcher
    switch for the app owner (`tb_me.admin`, as in the old app; in the demo everyone sees it, to try the dispatcher).
32. **A dispatcher's menu** has only Loads and the Cabinet, as in the old app; a dispatcher who opens a driver's
    screen is sent to Loads. No weekly copy for dispatchers (they keep no trips or expenses), as before.
33. **Step 5 waits.** Deleting the old code needs the switch first: the new app is not live yet, and the public
    pages (status, track, sign, join, privacy, terms, delete-account, reset) stay old on purpose.

34. **Owner tools moved** (`features/owner`, shown in the Cabinet only when `is_app_admin` says so): app statistics
    (the same `tb_admin_stats`; activity and sign-ups are drawn as horizontal bars), ideas from users (done / back /
    delete, copy the open ones for Claude) and firm checks (`tb_firms`, `tb_firm_decide`). Nothing new in the database.

35. **Maps in Loads and one map component.** `shared/pin-map` draws people pins and price tags; groups, the driver's
    board map (a tag per loading place, the «map» choice kept in `tb_mk_f` as before), the dispatcher's trips on
    the road and the drivers map all use it (the groups map component was replaced by it).
36. **Loads on a computer screen** (≥ 1000 px): the page widens to 1240 px, cards stand in a grid, the dispatcher's
    overview has two columns with the trips map kept in view, the drivers list has the map beside it – as the old app.
    The «documents, chat and dispatcher – in the old version» link is gone: all of that is in the new app now.

37. **Route tolls for loads moved** (`lib/load-tolls.ts`, `core/load-tolls.ts`): the same rates and rule as the old app
    (toll-road km that are not vignette roads × the country rate; vignettes named, not counted), one TomTom request per
    load, kept in `tb_toll2` (shared with the old app, newest 300). The «how was it counted» window shows km by country.

38. **Knip and jscpd now run in CI for the new app** (`npm run check:unused`, `npm run check:dupes`, limit 3 %; now
    1.4 %). Exports nobody used were made local; `gmapQ` stays exported because the old trips page uses it.
    The rest of step 5 (deleting the old app and Preact) waits for the switch (33).
39. **«What's new» window not moved:** its list describes the old app's updates. The new app can start its own list
    when it is switched on.

## Old bugs found (not fixed in the old app – for the owner)
- **Planner, saved routes:** the old page saves detours without their version (`v`), so every opened route
  looks for all its detours again (TomTom calls) and shows «changed». The new app saves `v: 2`; the old page reads
  that fine.
- **Planner, diesel per country:** the kilometres between two country sections (one route point) are not counted,
  so the diesel total is a few km short. Kept as it is in both apps.

## 40. Switch-over: the new app is the app (26.12.2026)
- The owner said to switch fully. `main` now builds the Angular app into `www/` (`tools/build-ng.mjs`, part of
  `npm run build`), so GitHub Pages and tbtransport.online both serve it, and the APK loads it as before – no new APK.
- `www/index.html` is generated (not in git); `tb-version` carries the commit, and the app reloads once when
  `version.txt` shows a newer one (as the old shell did).
- Old page addresses (`ausgaben.html`, `fahrtenbuch.html`, `planer.html`, `loads.html`) are small redirects to the
  matching screen, so old bookmarks and links keep working. Public pages (status link, track, sign, join, drive,
  reset, terms, privacy …) stay as they were.
- The Google return on the web still goes through `status.html?tbg=1`, which the old code handles and then opens
  the app. Native Google in the APK uses the same plugin and client as before.
- Login got everything the old one had: new account with driver / dispatcher choice, «forgot password», language,
  Google with the role.
- Old browser tests of the retired pages were removed; the new app's e2e tests cover those screens now.
- Not moved yet (small, noted for later): the live ideas bar for the owner, «what's new» after an update,
  keeping GPS alive at start, vignette reminders.

## 41. Old screens' code removed (26.12.2026)
- Gone: `shim/pages/` (old Expenses, Trips, Planner and their logic), the `*.page.js` bundles and the `build:pages`
  step, plus the test that only checked those files.
- `status.html` opened without a logist link (`?u=` / `?s=`) or the Google return (`?tbg=1`) now goes to the app
  (`index.html#/status`); the public status link itself is untouched.
- Kept on purpose: `shim.js` (with Preact inside), because the public status page and `reset.html` still run on it.
  Removing Preact means rebuilding the public status page in the new app first – next step, so the logists' link
  cannot break in the middle.

## 42. Logists' page and e-mail links in the new app (26.12.2026)
- The public status link (`?s=` / `?u=`) now opens `#/view` in the new app: hero with the trip progress, map,
  14 days, plan, «offer a load» by WhatsApp, van, photos, firm, contact – as the old status page, in 8 languages
  (a visitor without a choice gets the browser's language). `status.html` only forwards (old links keep working).
- E-mail links (new password, sign-up confirmation) land on `reset.html`, which hands what they brought to `#/reset`.
- tbtransport-links: its build check now looks for the version tag in `index.html` instead of `shim.js`.

## 43. The old app is removed (26.12.2026)
- Gone: `shim/` (old scripts and Preact), `www/shim.js`, `www/pdf.js`, `www/tomtom-sdk.js`, their esbuild steps,
  the old string extractor and the module-cutting tool; root packages only the old app used (preact, jspdf,
  the TomTom SDK, supabase-js, esbuild, acorn).
- The old dictionaries moved to `ng/src/i18n/old/` (the app's translations still reuse them).
- The source checks now look at the new app: every database call has a matching SQL function and parameter
  names (69 calls checked, all fine), TomTom route types are valid.
- New in the app at the same time: «What's new» once after the update, the owner's alert about a new idea, and
  live location turned back on after a restart while a load is in the van (as the old app did).

## 44. Speed (26.12.2026)
- All screens are fetched in the background right after start (router preloading): switching tabs no longer
  waits for a download from the website.
- Lists (trips, expenses …) and the status show the copy saved on the phone at once and swap in the server's
  rows when they arrive (before: the copy was used only without internet). Nothing is redrawn when the
  server's rows are the same.
- «Is this the owner» is asked once per start; the owner's numbers in the Cabinet are kept for 2 minutes.
- The tab bar has a solid background: a blur behind a fixed bar makes Android redraw the page on scroll.

## 45. tbtransport.online right after publishing (26.12.2026)
- The phone app opens tbtransport.online (github.io forwards there). Its timer (every 15 min) is in practice
  run by GitHub only every few hours, so changes reached phones very late.
- `build.yml` now starts the tbtransport-links build at the end of every publish, when the secret
  `LINKS_TOKEN` exists (the owner adds it: a fine-grained token for TarasBek/tbtransport-links with
  «Actions: read and write»). Without it, Claude starts that build by hand after each publish.

## 46. «What's new» removed (26.12.2026)
- The owner asked on 25.12 to remove the «What's new» window once the migration is done; it is done, so it is gone.

## 47. Better receipt reading (26.12.2026)
- The owner reported wrong values. `lib/receipt.ts` is now split into `lib/receipt/` and picks the total by points
  (a word like «Summe», the card payment repeating it, litres × price, net + VAT) instead of the first matching row.
- Fixed on the way: «20,00%» was read as 0 %, «Summe inkl. MwSt» was skipped, «zł» / «Kč» / «úhradě» were never
  matched, the price of a litre could become litres, the first date won even when it was not the purchase.
- Text is recognised from a picture of up to 3200 px (was 2000 px); Google Drive still gets the 2000 px one. When
  the sum or date is missing, a second try uses more contrast; a photo lying on its side is turned.
- No new APK. The document scanner itself still gives at most 2200 px (`TbDocScanPlugin.java`): raising it for
  very long receipts would need a new APK.

## 48. Choice of the navigation app (26.12.2026)
- Planner links open in Google Maps (default), Mapy.com or Waze. The choice (`tb_nav`, on the phone like the
  theme) is in Cabinet → Settings and beside the links. Addresses are made in `lib/planner/nav.ts`.
- Mapy.com links have no «avoid tolls», so toll-free parts go through up to 6 points of the detour (15 points at
  most in one link). Waze takes only a destination: each part and the user's stop is its own button, no whole road.
- Trips and loads still open Google Maps.

## 49. Cadences (26.12.2026)
- The owner works in cadences (leaving home → coming back), not calendar months. «Start» / «finish» is in the Cabinet.
  Records are ordinary `docs` rows, `ns = 'kadenz'`, `{ from, to }` (`to` empty = going on): no database change,
  works offline, goes into the backup.
- A trip or expense belongs to a cadence by its date (nothing is written into it), so changing the dates is enough.
  Two cadences never share a day: otherwise money would count twice.
- While one is open, Trips, Expenses, Analytics and Excel open on it; a choice by hand wins until the screen is left.
- Expenses between cadences (at home) are in none of them; the month, quarter and year views still have them.

## 50. Dropdowns in the app's style; words with the version (26.12.2026)
- Every `<select>` opens in the app's own panel: one host in the app shell (`shared/select/`) catches the tap and sends
  the choice back as «change». Screens keep plain `<select>`s, nothing to add for a new one.
- On a phone new texts showed as keys («cad.title»): `lang/uk.json` came from the cache (10 minutes) while the code was
  new. The address now carries the version of the app: `lang/uk.json?v=<commit>`.
- Panels (`tb-sheet`) stand in the middle on a computer, at the bottom on a phone.

## 51. Google sign-in in a browser came back to the sign-in page (26.12.2026)
- Supabase sent the browser back to its Site URL (tarasbek.github.io/tbtransport/): `tbtransport.online/app/status.html`
  is missing in its list of allowed addresses. There `index.html` took the sign-in out of the address, then `moved.js`
  saw nothing and went to tbtransport.online without it. Now `moved.js` takes it along.
- Shorter way, for the owner: Supabase → Authentication → URL Configuration → Redirect URLs → add
  `https://tbtransport.online/app/**`. It works without that too.

## 52. Changes at once, and marked (26.12.2026)
- The owner wants a dispatcher to see a driver's change at once, and where something changed.
- `core/live.ts`: signals without data over Supabase Realtime. For loads the database already sent them
  (`tb-u-<user>`, `tb-board`); the new app had stopped listening. For the public status the driver's phone sends one
  after saving (`tb-status-<code or id>`). No database change. A lost signal: the page reads again every minute.
- `lib/changes.ts` + `core/seen.ts`: what differs since the last «seen», kept on the dispatcher's device. Things that
  move by themselves (the van, the time) and the dispatcher's own actions are not marked.
- No new push notifications: the owner wants as few as possible.

## 53. Receipts read by AI (27.12.2026)
- The owner wants better reading and the cheapest AI, for every receipt at once. The photo goes to our Edge Function
  `read-receipt`, which asks Claude Haiku 5.5 for the fields (`supabase/functions/read-receipt`). The key is only in the
  Supabase secrets (`ANTHROPIC_API_KEY`).
- Limits: 50 receipts a day per user, 300 for everybody (`supabase/receipt-ai.sql`); prepaid credit without auto-reload.
- `lib/receipt/ai.ts` checks litres × price and net + VAT against the total and warns when neither fits.
- No internet, limit reached or no key: the phone reads the text itself as before (`lib/receipt/`).
- Scanning now also works in a browser. The hint on the screen and the privacy policy name Anthropic.

## 54. A dispatcher's message into the planner (27.12.2026)
- The owner pastes what dispatchers send in chats («BE44 Grace Hollogne at 10h00 … 180x180x80 // 1100 kg»). By rules, without
  AI (his choice): `lib/quote/` finds places, times, weight, sizes, the wished van. What is not found stays empty and yellow.
- Checked against the van of the Status page; costs = diesel (the driver's own average) + tolls + 0.08 €/km wear, from his
  position to the unloading, never the way back. The price is € per loaded km (kept on the phone) or typed.
- Times count a 45-minute break every 4.5 h and 7 h of sleep after 10 h of driving.
- A new kind of message is read wrong? Add it to `offer.spec.ts` first, then the rule.

## 55. Errors of users for the owner (27.12.2026)
- The owner wants to see what breaks for his users: Cabinet → «Errors». Own table instead of an outside service
  (`supabase/errors.sql`): free, no new company in the privacy policy, only three functions, the list only for `app_admins`.
- Reported: unexpected errors (`AppErrorHandler`) and errors shown with a code (`errorCode`). Not: no internet, refusals the
  database raises on purpose, anything before sign-in. Same error once per start of the app; 60 days.
- `lib/error-report.ts` cuts e-mails, long numbers, ids and refused values. Wrong results without an error are not seen
  this way: those come as «Ideas».
- A pasted message in the planner now takes the position anew every time.

## 56. Diesel on the way (27.12.2026)
- Card under the calculated route: a fuel gauge like in the owner's Doblò (F left, E right, red end; drag the needle),
  then the cheapest stations the tank still reaches. Saving = (average on the way − price) × litres that fit − diesel of the
  detour. 5 l stay in reserve, stations within 5 km of the road, one per 15 km.
- Official open data, free: Spain (ministry, all stations) and France (every 10 minutes). The Edge Function `fuel-prices` keeps each list for
  an hour in `tb_fuel` (`supabase/fuel-prices.sql`), so phones do not load whole countries. The road is not stored.
- Next: Germany (Tankerkönig, needs a free key, no mass requests) and Austria (E-Control gives only 5 prices per place).
