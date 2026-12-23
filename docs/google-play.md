# TB Transport – Google Play: what to fill in

Everything to copy into Play Console. Links work once the pages are published.

| Field | Value |
|---|---|
| App name | TB Transport |
| Package | at.tbtransport.app |
| Category | Business |
| Contact e-mail | your business e-mail (shown publicly) |
| Website | https://tarasbek.github.io/tbtransport/about.html |
| Privacy policy | https://tarasbek.github.io/tbtransport/privacy.html |
| Account deletion URL | https://tarasbek.github.io/tbtransport/delete-account.html |
| File to upload | `TB-Transport.aab` from the latest GitHub Release |
| Price | Free, no ads, no in-app purchases |

## Short description (max 80 characters)

EN: Logbook, expenses, route costs and live status for van and truck drivers
DE: Fahrtenbuch, Ausgaben, Routenkosten und Live-Status für Transporter-Fahrer
PL: Książka tras, wydatki, koszty trasy i status na żywo dla kierowców busów

## Full description – EN (default)

TB Transport is a simple everyday app for self-employed van and truck drivers who haul freight across Europe.

• Trip log – record every trip: client, dispatcher, route, kilometres and net price. Synced to your own Google Sheet automatically if you want.
• Expenses – diesel, tolls, vignettes, parking, accommodation and more, with VAT rates and a "VAT reclaimed" switch. Snap a photo of the receipt; it is saved in your own Google Drive.
• Route planner – distance, tolls, vignettes and diesel cost for your vehicle before you accept a load.
• Status link for dispatchers – one link that always shows where you are, when you are free and what you can carry. No more "where are you now?" messages.
• Analytics – earnings, costs and profit per month, quarter or year, per kilometre, per client; unpaid trips at a glance; CSV export.
• Friends on the road – create a group with a code and see your colleagues on the map (only while you choose to share).
• Loads – dispatchers can offer loads to available drivers; drivers send prices and accept.
• Works offline and syncs when you are back online.
• 8 languages: English, German, French, Polish, Spanish, Czech, Slovak, Ukrainian.

No ads. Your data is not sold. You can delete your account and all data in the app at any time.

## Full description – DE

TB Transport ist eine einfache Alltags-App für selbstständige Transporter- und Lkw-Fahrer im europäischen Güterverkehr.

• Fahrtenbuch – jede Fahrt mit Kunde, Disponent, Route, Kilometern und Nettopreis. Auf Wunsch automatisch in deine eigene Google-Tabelle.
• Ausgaben – Diesel, Maut, Vignetten, Parken, Unterkunft und mehr, mit MwSt.-Sätzen und Schalter „Vorsteuer zurück“. Belegfoto wird in deinem eigenen Google Drive gespeichert.
• Routenplaner – Strecke, Maut, Vignetten und Dieselkosten für dein Fahrzeug, bevor du eine Ladung annimmst.
• Status-Link für Disponenten – ein Link, der immer zeigt, wo du bist, wann du frei bist und was du laden kannst.
• Auswertung – Umsatz, Kosten und Gewinn pro Monat, Quartal oder Jahr, pro Kilometer und Kunde; offene Rechnungen; CSV-Export.
• Kollegen unterwegs – Gruppe mit Code erstellen und Kollegen auf der Karte sehen (nur solange du teilst).
• Ladungen – Disponenten bieten Ladungen an, Fahrer geben Preise ab und nehmen an.
• Funktioniert offline, synchronisiert später.
• 8 Sprachen.

Keine Werbung, keine Weitergabe deiner Daten. Konto und alle Daten jederzeit in der App löschbar.

## Data safety form

Data is encrypted in transit: **Yes**. Users can request deletion: **Yes** (in the app + deletion URL above). Data is **not shared** with third parties (transfers to other users happen only by the user's own action, which Google does not count as sharing). Nothing is used for ads or sold.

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
| App activity → Other user-generated content | Yes | Optional | App functionality (trips, notes, ideas) |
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

## Graphics

- Icon 512×512 PNG.
- Feature graphic 1024×500.
- At least 2 phone screenshots (recommended 4–8): Status, Trips, Expenses, Planner, Analytics, Friends on the road.

## Organization account note

New personal developer accounts must run a closed test with 12 testers for 14 days before production. Organization accounts (D-U-N-S) don't have this requirement.
