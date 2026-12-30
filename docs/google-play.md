# TB Transport – Google Play: what to fill in

Everything to copy into Play Console. Links work once the pages are published.

| Field | Value |
|---|---|
| App name | TB Transport |
| Package | at.tbtransport.app |
| Category | Business |
| Contact e-mail | your business e-mail (shown publicly) |
| Website | https://tbtransport.online |
| Privacy policy | https://tbtransport.online/app/privacy.html |
| Account deletion URL | https://tbtransport.online/app/delete-account.html |
| File to upload | `TB-Transport.aab` from the latest GitHub Release |
| Price | Free, no ads, no in-app purchases |

## Short description (max 80 characters)

EN: Logbook, expenses, route costs and live status for van and truck drivers
DE: Fahrtenbuch, Ausgaben, Routenkosten und Live-Status für Transporter-Fahrer
PL: Książka tras, wydatki, koszty trasy i status na żywo dla kierowców busów

## Full description – EN (default)

TB Transport is a simple everyday app for self-employed van and truck drivers who haul freight across Europe.

• Trip log – record every trip: client, dispatcher, route, kilometres and net price. Attach a photo of the CMR.
• Expenses – diesel, tolls, vignettes, parking, accommodation and more, with VAT rates and a "VAT reclaimed" switch. Snap a photo of the receipt; it is saved in your own Google Drive.
• Route planner – distance, tolls, vignettes and diesel cost for your vehicle before you accept a load.
• Status link for dispatchers – one link that always shows where you are, when you are free and what you can carry. No more "where are you now?" messages.
• Analytics – earnings, costs and profit per month, quarter or year, per kilometre, per client; unpaid trips at a glance; Excel export.
• Friends on the road – create a group with a code and see your colleagues on the map (only while you choose to share).
• Loads – dispatchers offer loads, drivers accept or name their own price. Loads, chats and people can be reported and blocked in the app.
• Works offline and syncs when you are back online.
• 8 languages: English, German, French, Polish, Spanish, Czech, Slovak, Ukrainian.

No ads. Your data is not sold. You can delete your account and all data in the app at any time.

## Full description – DE

TB Transport ist eine einfache Alltags-App für selbstständige Transporter- und Lkw-Fahrer im europäischen Güterverkehr.

• Fahrtenbuch – jede Fahrt mit Kunde, Disponent, Route, Kilometern und Nettopreis. Mit Foto des CMR.
• Ausgaben – Diesel, Maut, Vignetten, Parken, Unterkunft und mehr, mit MwSt.-Sätzen und Schalter „Vorsteuer zurück“. Belegfoto wird in deinem eigenen Google Drive gespeichert.
• Routenplaner – Strecke, Maut, Vignetten und Dieselkosten für dein Fahrzeug, bevor du eine Ladung annimmst.
• Status-Link für Disponenten – ein Link, der immer zeigt, wo du bist, wann du frei bist und was du laden kannst.
• Auswertung – Umsatz, Kosten und Gewinn pro Monat, Quartal oder Jahr, pro Kilometer und Kunde; offene Rechnungen; Excel-Export.
• Kollegen unterwegs – Gruppe mit Code erstellen und Kollegen auf der Karte sehen (nur solange du teilst).
• Ladungen – Disponenten bieten Ladungen an, Fahrer geben Preise ab und nehmen an.
• Funktioniert offline, synchronisiert später.
• 8 Sprachen.

Keine Werbung, keine Weitergabe deiner Daten. Konto und alle Daten jederzeit in der App löschbar.

## Data safety form

Data is encrypted in transit: **Yes**. Users can request deletion: **Yes** (in the app + deletion URL above). Data is **not shared** with third parties (Supabase, Google, TomTom, Mapy.com and Anthropic only process it for the app; transfers to other users happen only by the user's own action, which Google does not count as sharing). Nothing is used for ads or sold.

| Data type | Collected | Required? | Purpose |
|---|---|---|---|
| Personal info → Email address | Yes | Required | Account management |
| Personal info → Name | Yes | Optional | App functionality |
| Personal info → Phone number | Yes | Optional | App functionality (WhatsApp in groups, loads) |
| Location → Approximate location | Yes | Optional | App functionality |
| Location → Precise location | Yes | Optional | App functionality |
| Financial info → Other financial info | Yes | Optional | App functionality (trip prices, expenses) |
| Photos and videos → Photos | Yes | Optional | App functionality (receipts, CMR – stored in the user's Google Drive) |
| Files and docs | Yes | Optional | App functionality (PDF receipts) |
| Messages → Other in-app messages | Yes | Optional | App functionality (chat about a load) |
| App activity → Other user-generated content | Yes | Optional | App functionality (trips, notes, ideas, reports) |
| App info and performance → Crash logs / Diagnostics | Yes | Required | App functionality (error messages, kept up to 60 days) |
| Device or other IDs | Yes | Optional | App functionality (push notifications) |

## Foreground service – location (declaration)

Permission: `FOREGROUND_SERVICE_LOCATION`. Task type: **User-initiated location sharing**.

Text: "When the user switches on position sharing in 'Friends on the road' (or for a load they are carrying), the app keeps a foreground service with a visible notification and sends the latest position every 5–30 minutes to members of the user's own group or to the dispatcher of that load. It starts only after the user turns it on, can be stopped from the notification or in the app at any time, and stops by itself when the load is delivered."

Video (required, 30 s is enough, phone screen recording): open Account → Friends on the road → switch on sharing → show the notification → stop it.

## Other questionnaires

- Content rating (IARC): no violence, no sexual content, no gambling; users can communicate with each other (groups, loads) → usually "Everyone / PEGI 3".
- Target audience: 18+.
- Ads: No.
- News app: No. Government app: No. Financial features: None of the regulated ones.
- Health: No.
- App access for review: give Google a test login (create a separate test account; don't use your own).

## Graphics (folder `docs/play`)

- Icon: `icon-512.png`. Feature graphic: `feature-1024x500.png`.
- Phone screenshots (1080×1920): `1-status` … `6-loads`.

## User-generated content

Users can post loads, chat, rate and join groups. Reporting: 🚩 «Report» on a load, in a chat and on a group member; it
arrives in the owner's inbox (Account → ideas). Blocking: 🚫 «Block» on a load and in a chat, undone in Account →
Profile (`supabase/blocks.sql`); a group's owner can remove and block members; the app owner
approves and blocks dispatchers. Terms: https://tbtransport.online/app/terms.html

## After the first upload: Google sign-in

Google signs the store version with its own key. Copy the SHA-1 from Play Console → App integrity → App signing key
certificate, and make a new OAuth client for it in Google Cloud (project 670388610607 → Clients → Create → Android,
package `at.tbtransport.app`). Without this «Sign in with Google» fails in the store version.
People who installed the APK from GitHub must uninstall it once before they install from Play (another key). Entries are in
the cloud and stay; entries still waiting to be sent without internet would be lost.

## The store build

`TB-Transport.aab` differs from the APK in one word of its browser name (`TBTransportPlay`, see apk.yml). The app then
offers updates only through Google Play (`Device.fromPlay`); Google forbids updates past the store.

## Organization account note

New personal developer accounts must run a closed test with 12 testers for 14 days before production. Organization accounts (D-U-N-S) don't have this requirement.
