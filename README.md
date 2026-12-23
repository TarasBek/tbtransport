# TB Transport (Android)

Ті самі сторінки, що в Claude: Статус, Fahrtenbuch, Витрати, Планер дороги.
Дані – у хмарі Supabase (кожен акаунт бачить лише своє), маршрути – TomTom.

Фото CMR і чеків – лише на Google Диску користувача; у Supabase Storage (bucket `assets`) лежать тільки кілька старих файлів. Резервна копія записів (без фото) раз на тиждень сама йде на Google Диск користувача, лишаються 8 останніх (`autoBackup` у `shim/index.js`).
Звіт для бухгалтерії – Кабінет → Експорт (`shim/report.js`, `shim/xlsx.js`).
Google-скрипт (Apps Script) більше не використовується.

## Google Диск (фото CMR і чеків на Диску користувача)
1. Google Cloud: увімкнути Google Drive API, OAuth client типу Web application, redirect URI `https://uftcnjfqkazlertwsrfx.supabase.co/functions/v1/google-drive`, scope лише `drive.file`.
2. Supabase → SQL Editor → `supabase/google-drive.sql` → Run.
3. Supabase → Edge Functions → функція `google-drive` з `supabase/functions/google-drive/index.ts`, **Verify JWT вимкнено**.
4. Supabase → Edge Functions → Secrets: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`.
Без підключеного Диска фото додати не можна. `supabase/no-photo-uploads.sql` забороняє завантаження в Supabase Storage.

## Свої на трасі у фоні
Один раз у Supabase: `supabase/convoy.sql`, потім `nearby.sql`, `mutual.sql`, `owner.sql`, `live-group.sql` і `join-link.sql` (саме в такому порядку; останні три разом – `groups-latest.sql`). Android: `NearbyService.java` (раз на 5 хв, функція `tb_ping`), `NearbyPlugin.java`. Збірка без публікації: workflow `check-android.yml` на будь-якій гілці, крім `main`.

## Вантажі (водії і логісти)
Сторінка `www/loads.html`, код `shim/market.js`. Поки не запущено SQL, у додатку нічого не видно.
1. Supabase → SQL Editor → `supabase/market.sql` → Run.
2. Supabase → Edge Functions → функція `notify-load` з `supabase/functions/notify-load/index.ts`, **Verify JWT вимкнено** (секрети ті самі, що в `notify-feedback`). Webhook не потрібен: базу з функцією з'єднує сам SQL. Без цього кроку немає сповіщень, а UID логістів не перевіряються самі.
Логіст працює лише після перевірки фірми: UID іде в базу ЄС (VIES). Дійсний з назвою – підтверджено одразу; недійсний – відмова; без назви (DE, ES), поза ЄС, без UID або коли база не відповіла – вирішує власник у Кабінет → Логісти.

## Один раз
1. Supabase → SQL Editor → встав `supabase/schema.sql` → Run.
2. Supabase → Authentication → Sign In / Providers → Email → вимкни «Confirm email».
3. GitHub: завантаж цю папку в новий публічний репозиторій (гілка `main`).
4. GitHub → Settings → Pages → Source: **GitHub Actions**.
5. GitHub → Settings → Secrets and variables → Actions → New repository secret:
   `TB_KEYSTORE_B64` (ключ підпису у base64) і `TB_KEYSTORE_PASSWORD` (його пароль).
   Ключ підпису ніколи не кладемо в репозиторій.
6. GitHub → Actions → «Build APK and web page» → Run workflow (або просто push).

## Результат
- APK: `https://github.com/<логін>/<репо>/releases/latest/download/TB-Transport.apk`
- Веб-версія і сторінка для логістів: `https://<логін>.github.io/<репо>/`
- Впиши адресу веб-версії в `www/config.js` → `PUBLIC_BASE_URL`, щоб у додатку працювало «посилання для логістів».

Налаштування – `www/config.js`. Сторінки з Claude перетворює `tools-prepare.py`, мост до хмари – `shim/index.js`.
