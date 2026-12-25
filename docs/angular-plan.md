# Moving TB Transport to Angular: the plan

The look, features, addresses and data stay the same. The new app is built next to the old one in `ng/`
(branch `angular`). The old app keeps working until each new screen is ready and switched on.

## Reference
`docs/reference/<role>-<theme>-<page>.png` shows every current screen at 412 px, in the light and dark
theme, as a driver and as a logist. Make them again with
`CHROME=/usr/bin/google-chrome node tools/reference-shots.ts`. Each new screen is compared with these.

## Structure (`ng/src/app`)
| Folder | What lives there | May import |
|---|---|---|
| `lib/` | plain functions: money, dates, km, VAT, trip money (no Angular) | nothing but `lib/` |
| `core/` | sign-in, database access, offline queue, translations, errors, theme | `lib/`, `platform/` |
| `platform/` | the only code that talks to the phone: GPS, camera/scanner, files, share, notifications, back button | `lib/` |
| `shared/` | display components and pipes used by several screens | `lib/`, `core/` (translations only) |
| `features/<name>/` | one screen each: trips, expenses, status, planner, loads, cabinet, groups, showcase | `lib/`, `core/`, `platform/`, `shared/` (never another feature) |

The rules are checked by `ng/tools/check-arch.mjs` (in CI): features do not import each other, only
`core/` talks to Supabase, only `platform/` talks to Capacitor, no import cycles, files up to 300 lines,
no inline styles, no text in code.

## Shared components (first list)
| Component | Replaces in the old pages | Inputs → outputs |
|---|---|---|
| `tb-button` | `.btn`, the black «+ Додати», small icon buttons | `kind` (primary/secondary/ghost/danger), `size`, `disabled`, `busy` → `pressed` |
| `tb-card` | `.card` with the grey uppercase heading | `heading` |
| `tb-field` | label + input/select/textarea (`.ed label`, `.ed input`) | `label`, `hint`, `error` (content projection for the control) |
| `tb-chips` | category buttons (`.cats`), 2- and 3-way switches (`.seg`, `.seg2`) | `options`, `value`, `multi` → `valueChange` |
| `tb-tabs` | bottom menu and in-page tabs | `items`, `active` → `select` |
| `tb-list` / `tb-list-row` | journal rows (`.jrow`), timelines | `items`, `trackBy`; row: `title`, `sub`, `amount`, actions slot |
| `tb-stat-tiles` | Brutto / Netto / Vorsteuer / €/l tiles (`.jsum`) | `tiles` |
| `tb-bar-chart` | category bars (`.crow`) and analytics bars | `rows` |
| `tb-dialog` + `DialogService` | `modal()`, `.jmodal`, confirm windows | `title`, `icon`, `okLabel`, `danger` → `ok`, `cancel` |
| `tb-toast` + `ToastService` | `toast()`, `tbxToast()` | — |
| `tb-empty` | «Витрат поки немає.», loading and error lines | `text`, `kind` (empty/loading/error) |
| `tb-page-header` | `.who` title with the small line under it, and the link at the right | `title`, `sub`, `icon` |
| pipes `eur`, `eur0`, `tbDate`, `km`, `t` | the many `eur()`, `Intl.*` and `tr()` copies | — |

## Order
0. Plan, component list, reference screenshots ← this file.
1. Skeleton, `core`, `lib`, `platform`, sign-in.
2. `shared` plus the showcase page (`/showcase`) with every component.
3. Expenses in full.
4. Trips, Status, Cabinet, groups, Loads, Planner, one by one.
5. Remove the old code and Preact; Knip and jscpd (duplicates under 3 %).
6. SonarQube Cloud (registered by the owner).

## When a screen counts as done
It does everything the old one does (offline, photos, back button, 8 languages, two themes), matches the
screenshots, has tests for its logic and its main path in a browser, and typecheck, lint, tests, smoke and
translations are green. Only then is it switched on for people; until then the old screen runs.
