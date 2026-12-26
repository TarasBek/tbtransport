# TB Transport – rules for working on the code

Two apps live in this repository:
- **old app** – `www/` (pages) + `shim/` (scripts, built with esbuild). This is what people use today.
- **new app** – `ng/` (Angular). Screens move here one by one; a screen is switched on for people only when
  it is done (see «When a screen is done»). Plan: `docs/angular-plan.md`, decisions: `docs/decisions.md`.

## Never touch
The database, access rights (RLS), keys, the Java part (`android/`), SQL that already ran. Updates without a
new APK and the public status link must keep working. Found an old bug? Do not fix it silently: write it
down for the owner.

## New app structure (`ng/src/app`)
- `lib/` – plain functions: money, dates, km, VAT, trip money. No Angular. The old app imports these too.
- `core/` – sign-in, database (`DocsStore`), offline queue, translations (`I18n`), theme, errors, messages.
  The only place that talks to Supabase.
- `platform/` – GPS, scanner, back button, links. The only place that talks to Capacitor (later iOS).
- `shared/` – display components (`tb-button`, `tb-card`, `tb-field`, `tb-chips`, `tb-tabs`, `tb-list-row`,
  `tb-stat-tiles`, `tb-bar-chart`, `tb-empty`, `tb-page-header`, `tb-icon`, dialog and toast hosts) and pipes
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
Old app (repository root):
```
npm run build            # builds www/shim.js and the page scripts
npm run typecheck
npm test                 # browser + unit tests (CHROME=/usr/bin/google-chrome locally)
node tools/i18n-extract.js --check
CHROME=/usr/bin/google-chrome node tools/smoke.mjs
CHROME=/usr/bin/google-chrome node tools/reference-shots.ts   # reference screenshots → docs/reference
```
New app (`cd ng`):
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

## When a screen is done
It does everything the old one does (offline, photos, back button, 8 languages, two themes), matches the
screenshots in `docs/reference`, has tests for its logic and its main path in a browser, and typecheck,
lint, tests, smoke and translations are green. Only then switch it on; until then the old screen runs.

## Publishing
`main` is published automatically (GitHub Pages + tbtransport.online every 15 minutes). Before pushing:
`git fetch && git rebase origin/main`. The `angular` branch publishes nothing; CI keeps the builds as an
artifact.
