# TB Transport – rules for working on the code

- **the app** – `ng/` (Angular). `npm run build` at the root puts it into `www/` (index.html at the site root),
  next to the website's own small pages. Decisions: `docs/decisions.md`.
- **website pages** – `www/` (tracking, e-CMR signing, invites, Drive, terms, privacy…). Plain HTML with their
  own small scripts. `status.html` and `reset.html` only forward old addresses into the app
  (`#/view` = the logists' page, `#/reset` = e-mail links). The old app (`shim/`, Preact) is gone.

## Never touch
The database, access rights (RLS), keys, the Java part (`android/`), SQL that already ran. Updates without a
new APK and the public status link must keep working. Found an old bug? Do not fix it silently: write it
down for the owner.

## New app structure (`ng/src/app`)
- `lib/` – plain functions: money, dates, km, VAT, trip money. No Angular.
- `core/` – sign-in, database (`DocsStore`), offline queue, translations (`I18n`), theme, errors, messages.
  The only place that talks to Supabase.
- `platform/` – GPS, scanner, back button, links. The only place that talks to Capacitor (later iOS).
- `shared/` – display components (`tb-button`, `tb-card`, `tb-field`, `tb-chips`, `tb-tabs`, `tb-list-row`,
  `tb-stat-tiles`, `tb-bar-chart`, `tb-empty`, `tb-page-header`, `tb-icon`, dialog, select and toast hosts;
  a plain `<select>` opens in the app's panel by itself, see `shared/select/`) and pipes
  (`t`, `eur`, `eur0`, `num`, `tbDate`). All of them on one page: `#/showcase`.
- `features/<screen>/` – one folder per screen. Features never import each other.

## Component rules
- A page component takes the data (through a service); display components only draw: data in through
  `input()`, events out through `output()`.
- Before a new component, look in `shared/` and extend what is there. Repeated 3 times → move it to shared.
  No universal component with 15 inputs: two simple ones are better.
- One format for money, dates, km and errors (pipes / `lib/`). Colours, spacing, fonts only through the CSS
  variables in `src/styles.css`. No inline styles. No hand-made DOM work (innerHTML, querySelector).
- Standalone components, signals, `OnPush`, `@if` / `@for (… ; track …)`.

## Quality rules (checked in CI)
- File up to 300 lines, function up to 50, nesting up to 3.
- No `any`, `@ts-ignore`, empty `catch`, magic numbers, `setTimeout` as a workaround. An exception only with a
  comment saying why.
- Subscriptions are closed (DestroyRef / takeUntilDestroyed), long lists use `track`.
- Texts only in `ng/src/i18n/uk.json` (keys); 8 languages; no text in code. A line may keep letters only with
  a comment `i18n-ok: why` (e.g. language names).
- Simple and readable beats clever and short.

## Commands
Repository root (the whole website):
```
npm run build            # builds the app into www/
npm run typecheck        # tests and tools
npm test                 # website pages in a browser + source checks (CHROME=/usr/bin/google-chrome locally)
CHROME=/usr/bin/google-chrome node tools/smoke.mjs
```
The app (`cd ng`):
```
npm start                # dev server with the real data (needs ../config.js next to it)
npm run start:demo       # dev server with sample data, no account
npm run build            # → ng/dist/browser
npm run build:demo       # → ng/dist-demo/browser
npm test                 # unit tests (Vitest)
npm run e2e              # browser tests on the demo build (CHROME=/usr/bin/google-chrome locally)
npm run lint             # ESLint + angular-eslint
npm run format           # Prettier (format:check in CI)
npm run check:arch       # structure rules
npm run check:i18n       # every key in 8 languages
npm run check:unused     # Knip: unused files, exports, packages
npm run check:dupes      # jscpd: copied code at most 3 %
npm run typecheck
```

## Which checks, when (the owner wants as little of Claude's time as possible)
- While working and right before pushing: only `node tools/check-changed.mjs`. It finds the changed files, the
  screens that use them, and runs just their checks (`--list` shows which). Do not run the full set by hand.
- After the push GitHub runs everything and publishes only when all of it is green (about 4 minutes; a red check
  keeps the last good version online, and GitHub e-mails the owner). Do not wait for it or poll it; say that the
  change goes live by itself once the checks are green.
- Red on GitHub? Read only the failed step (`gh run view <id> --log-failed`), fix it, push again.
- Several small changes asked for together: one check and one push for all of them.
- Do not touch the root `package.json` without need: a change there builds a new APK.

## When a change is done
It works offline where the screen did, with photos, the back button, 8 languages and both themes; it has tests
for its logic and its main path in a browser; `node tools/check-changed.mjs` is green.
Other languages come from `ng/src/i18n/old/` (the old app's dictionaries) or `ng/src/i18n/manual/`.

## Publishing
`main` is published automatically after green checks (GitHub Pages, then tbtransport.online with the same version). Before pushing:
`git fetch && git rebase origin/main`. tbtransport.online is built by the repository TarasBek/tbtransport-links
(it checks the version tag in `www/index.html`).
