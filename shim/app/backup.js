/* backup – cut out of shim/index.js; shared names come in through the imports below */
import { PAGE, PUBLIC, TOP, USER, reloadAll, sb } from './core.js';
import { anaIso } from './analytics.js';
import { isNetErr } from './data.js';
import { tbDialog, tbxToast } from './dialogs.js';
import { drive, driveConnect, driveStatus } from './files.js';
import { MK } from '../index.js';
import { PROFILE, bgQuiet } from './loader.js';
import { esc } from './ui.js';

/* ---------------- 💾 backup: once a week, by itself, to the person's own Google Drive (TB Transport/Backup) ----------------
   Only records (trips, expenses, routes, parts, settings, status) – no photos. The newest BK_KEEP copies stay. */
const BK_EVERY = 7 * 864e5, BK_KEEP = 8, BK_TAG = 'backupfile';
async function backupCollect() {
  const docs = {}; let from = 0, n = 0;
  for (;;) {
    const { data, error } = await sb.from('docs').select('ns,id,data').order('ns').order('id').range(from, from + 999);
    if (error) throw error;
    data.forEach((r) => { if (r.ns === '_profile' && r.id === 'gdbackup') return; (docs[r.ns] = docs[r.ns] || []).push({ id: r.id, data: r.data }); if (r.ns[0] !== '_' && r.id !== 'settings') n++; });
    if (data.length < 1000) break; from += 1000;
  }
  const { data: st, error: e2 } = await sb.from('status').select('state').eq('user_id', USER.id).maybeSingle(); if (e2) throw e2;
  return { n, out: { app: 'TB Transport', version: 1, exportedAt: new Date().toISOString(), email: USER.email, docs, status: st ? st.state : null } };
}
async function backupAt() { const { data, error } = await sb.from('docs').select('data').eq('ns', '_profile').eq('id', 'gdbackup').maybeSingle(); if (error) throw error; return (data && data.data && +data.data.at) || 0; }
async function autoBackup() {
  if (!USER || PUBLIC || navigator.onLine === false || document.hidden || (TOP && TOP.tbCur && TOP.tbCur !== PAGE)) return;
  const run = async () => {
    bgQuiet(1);
    try {
      if (Date.now() - (await backupAt()) < BK_EVERY || !(await drive.token())) return;
      const b = await backupCollect(); if (!b.n) return; /* nothing to save: never push good copies out with empty ones */
      await drive.upload(new Blob([JSON.stringify(b.out)], { type: 'application/json' }), { type: 'application/json', kind: 'backup', tag: BK_TAG, name: 'TB-Transport ' + anaIso(new Date()) + '.json' });
      const { error } = await sb.from('docs').upsert({ user_id: USER.id, ns: '_profile', id: 'gdbackup', data: { at: Date.now() } }); if (error) throw error;
      for (const f of (await drive.list(BK_TAG)).slice(BK_KEEP)) await drive.trash(f.id);
    } catch (e) { console.warn('auto backup', e); /* tried again next time the app opens */ } finally { bgQuiet(-1); }
  };
  /* four pages may be open at once: only one of them does it */
  if (navigator.locks && navigator.locks.request) await navigator.locks.request('tb-backup', { ifAvailable: true }, (l) => (l ? run() : null)); else await run();
}
async function backupStatus(ov) {
  const el = ov.querySelector('#tbx-bk-st'); if (!el) return;
  try { const at = await backupAt(); el.textContent = at ? 'сама, ' + new Date(at).toLocaleDateString('uk-UA') : PROFILE.drive ? 'сама, раз на тиждень' : 'потрібен Google Диск'; } catch (e) {}
}
/* one place for everything about copies: pick a date to restore */
async function backupSheet(ov) {
  let L = null; tbxToast('⏳ Завантажую…', 0);
  try { L = (await drive.token(true)) ? await drive.list(BK_TAG) : null; } catch (e) { tbxToast(isNetErr(e) ? 'Немає інтернету.' : 'Не вдалося: ' + ((e && e.message) || e), 5000); return; }
  tbxToast('', 1);
  if (!L) { if (await driveConnect(() => { driveStatus(ov); autoBackup().then(() => backupStatus(ov)); })) tbxToast('Увійди в Google, а потім повернись сюди', 5000); return; }
  const bg = document.createElement('div'); bg.className = 'tbx-sh-bg'; const sh = document.createElement('div'); sh.className = 'tbx-sh'; bg.appendChild(sh);
  sh.innerHTML = '<div class="hd"></div><div class="tt">💾 Резервна копія</div><div style="padding:0 12px 8px;font-size:14px;line-height:1.45;color:#6b6e73">Раз на тиждень додаток сам кладе копію записів на твій Google Диск. Щоб відновити, вибери дату.</div>' +
    (L.length ? L.slice(0, BK_KEEP).map((f, i) => '<button type="button" data-i="' + i + '"><span>📅 ' + new Date(f.at).toLocaleDateString('uk-UA', { day: 'numeric', month: 'long', year: 'numeric' }) + '</span></button>').join('') : '<div style="padding:8px 12px;font-weight:700">Копій ще немає.</div>') +
    '<button type="button" data-file><span>📄 З файлу</span></button>';
  bg.addEventListener('click', async (e) => {
    if (e.target === bg) return bg.remove();
    if (e.target.closest('[data-file]')) { bg.remove(); return importFile(); }
    const b = e.target.closest('[data-i]'); if (!b) return; bg.remove();
    try { tbxToast('⏳ Завантажую…', 0); const j = JSON.parse(await drive.text(L[+b.getAttribute('data-i')].id)); tbxToast('', 1); await restoreData(j); }
    catch (x) { tbxToast('Не вдалося: ' + ((x && x.message) || x), 6000); }
  });
  document.body.appendChild(bg);
}
/* «Що нового»: один раз після оновлення. Новий запис – на початок списку, id завжди новий. */
const NEWS_ALL = [
  { id: '2026-12-24b', mk: 1, title: 'Що нового в TB Transport', items: [
    '🔎 Вантажі: пошук, фільтри (дата, €/км, кузов, вантажність) і короткі картки – «Детальніше» відкриває решту.',
    '🔔 Збережи фільтр, і прийде сповіщення, щойно з’явиться такий вантаж.',
    '🔁 «Зворотний вантаж»: вантажі біля місця розвантаження твого рейсу.',
    '💬 Чат з логістом прямо у вантажі, а логіст може запропонувати свою ціну.',
    '🚚 «Мій флот»: додай своїх водіїв і вибирай, хто їде.',
    '👤 Кабінет: натисни на своє ім’я – там профіль, фірма, пароль і вхід через Google.'] },
  { id: '2026-12-24a', mk: 1, lg: 1, title: 'Що нового в TB Transport', items: [
    "📄 Коли водія вибрано, з вантажу виходить заявка на перевезення (PDF) з даними обох фірм. Водій підтверджує її одним дотиком.",
    "📷 Після доставки водій фотографує підписаний CMR – логіст одразу бачить фото, а рейс сам з’являється в «Поїздках».",
    "🧾 Рахунок з доставленого вантажу за хвилину: номер, ПДВ або reverse charge, IBAN. Потім позначаєш, коли гроші прийшли.",
    "💶 На профілі логіста видно, чи він платить вчасно, а на вантажі – скільки залишиться чистими після дизелю й мита.",
    "🏢 «Моя фірма» вгорі у «Вантажах»: адреса, UID, CMR-страховка. Аналітика тепер рахує каботаж за 7 днів."] },
  { id: '2026-12-23f', mk: 1, lg: 1, title: 'Що нового в TB Transport', items: [
    '👥 «Беру» на дошці тепер є заявкою: логіст бачить усіх охочих із цінами й оцінками і сам вибирає водія.',
    "✏️ У «Своїх на трасі» можна змінити своє ім'я."] },
  { id: '2026-12-23e', mk: 1, lg: 1, title: 'Що нового в TB Transport', items: [
    '📡 Поки вантаж у машині, логіст бачить місце водія, навіть коли додаток закритий. Після доставки це вимикається само.',
    '✍️ Адресу, якої немає в пошуку, можна додати так, як написано.'] },
  { id: '2026-12-23d', mk: 1, lg: 1, title: 'Що нового в TB Transport', items: [
    '📦 У вантажах тепер є дати й час завантаження і вивантаження, розміри, вимоги до авто й оплата.',
    '💶 Логіст може відхилити ціну водія, а водій – запропонувати іншу.'] },
  { id: '2026-12-23c', mk: 1, title: 'Що нового в TB Transport', items: [
    '✅ Логістом можна стати лише після перевірки фірми: UID перевіряється в базі ЄС.'] },
  { id: '2026-12-23b', mk: 1, title: 'Що нового в TB Transport', items: [
    '📦 Нова вкладка «Вантажі»: логісти викладають вантажі, а ти береш їх або пропонуєш свою ціну.',
    '🟢 Увімкни «Я вільний», і логісти побачать на карті, що ти поруч. Показуємо лише приблизне місце.',
    '👤 Ти логіст? Зареєструй окремий акаунт і вибери там «Логіст».'] },
  { id: '2026-12-23a', title: 'Що нового в TB Transport', items: [
    '🌐 Посилання для логістів і запрошення в групу тепер мають коротку адресу tbtransport.online. Старі посилання працюють далі.'] },
  { id: '2026-12-22o', title: 'Що нового в TB Transport', items: [
    '👑 Коли власник виходить з групи, усі одразу бачать, хто став новим власником.',
    '🔗 У запрошенні тепер є посилання: натискаєш, і додаток питає, чи долучитися до групи.',
    '💬 У списку групи є кнопка WhatsApp. Свій номер додаєш сам, бачать його лише люди з твоїх груп.',
    '👤 Повторний натиск на «Кабінет» відкриває його головну сторінку, а не «Статус».',
    '🅿️ У групі тепер є простий перемикач «Стою» / «В дорозі». Хто стоїть, той на карті зелений.',
    '📡 Зрозуміліше написано, що робить показ місця, коли додаток закритий.'] },
  { id: '2026-12-22n', title: 'Що нового в TB Transport', items: [
    '🔗 Код групи більше не показується на екрані: він є в запрошенні, кнопка «Запросити».',
    '👥 Назву групи тепер видно завжди, навіть якщо група одна.',
    '⚡ Хто зайшов у групу чи вийшов, видно у списку одразу.',
    '＋ Створити групу або ввести код можна кнопкою ＋ біля назв груп.',
    '🚫 Заблокований, який пробує зайти, бачить, що його заблокував власник.'] },
  { id: '2026-12-22m', title: 'Що нового в TB Transport', items: [
    '👑 Якщо власник виходить з групи, власником стає той, хто в ній найдовше.'] },
  { id: '2026-12-22l', title: 'Що нового в TB Transport', items: [
    '📋 При вступі в групу можна вставити все запрошення цілком.',
    '🤝 «Свої на трасі» тепер взаємно: друзів бачить лише той, хто ділиться своїм місцем.',
    '👑 Хто створив групу, може прибрати чи заблокувати людину і видалити групу.',
    '↩️ Витрати: «ПДВ повертаю» пам’ятає твій останній вибір.'] },
  { id: '2026-12-22k', title: 'Що нового в TB Transport', items: [
    '🟢 «Свої на трасі»: натисни «Я стою, заїжджайте», і твоя точка на карті стане зеленою. Сповіщень ніхто не отримує, а коли поїдеш, колір зникне сам.'] },
  { id: '2026-12-22j', title: 'Що нового в TB Transport', items: [
    '📡 «Свої на трасі» працює, навіть коли додаток закритий, і сповіщає, коли друг поруч. Відстань і частоту вибираєш сам. Потрібна нова версія додатка: Кабінет → Свої на трасі.',
    '🚐 Натисни на друга, щоб побачити, чи він у дорозі, чи стоїть.',
    '📎 Фото чека чи CMR додається одразу, без зайвого вікна.'] },
  { id: '2026-12-22i', title: 'Що нового в TB Transport', items: [
    '💾 Резервна копія тепер робиться сама: раз на тиждень на твій Google Диск, без фото. Натискати нічого не треба.',
    '📈 Аналітика: торкнись графіка за 12 місяців, щоб побачити суми за кожен місяць.',
    '🔗 Статус для логістів і запрошення друзям тепер завжди англійською.',
    '⌨️ Клавіатура більше не закриває поле, у якому ти пишеш.'] },
  { id: '2026-12-22h', title: 'Що нового в TB Transport', items: [
    '🧹 Google-скрипт прибрано: поїздки й витрати зберігаються в самому додатку. Таблиця для бухгалтерії: Кабінет → Експорт.',
    '📁 Фото CMR і чеків зберігаються на твоєму Google Диску: кнопка 📎 біля рейсу чи витрати. Підключити Диск: Кабінет → ⚙️ Налаштування → Google Диск.'] },
  { id: '2026-12-22g', title: 'Що нового в TB Transport', items: [
    ] },
  { id: '2026-12-22f', title: 'Що нового в TB Transport', items: [
    '📤 Експорт в Excel (Кабінет): один файл за місяць, квартал, рік або свій період, з посиланнями на фото.'] },
  { id: '2026-12-22e', title: 'Що нового в TB Transport', items: [
    '🌐 Мови: англійська, німецька, французька, польська, іспанська, чеська, словацька й українська. Змінити: Кабінет → ⚙️ Налаштування → Мова.'] },
  { id: '2026-12-22d', title: 'Що нового в TB Transport', items: [
    '👥 «Свої на трасі» (Кабінет): створи групу, надішли код друзям – і бачте одне одного на карті. Поки місце оновлюється, коли додаток відкритий.',
    '🙈 Можна сховатися на годину, 12 годин або поки не ввімкнеш знову.'] },
  { id: '2026-12-22c', title: 'Що нового в TB Transport', items: [] },
  { id: '2026-12-22b', title: 'Що нового в TB Transport', items: [
    '📈 Аналітика в Кабінеті: заробіток, витрати і прибуток за місяць, квартал, рік або свій період.',
    '↩️ У Витратах – перемикач «ПДВ повертаю»: прибуток рахується правильно.',
    '🛏️ Нова категорія витрат «Житло».',
    '👤 У Поїздках – список твоїх логістів: після рейсу додаєш логіста одним натиском, наступного разу вибираєш кнопкою ▾ біля поля.'] },
];
const NEWS_KEY = 'tb_news_seen';
async function whatsNew() {
  try {
    /* loads are announced only once they work; logists get only the entries marked lg: 1 */
    const NEWS = NEWS_ALL.filter((n) => (MK.role() === 'logist' ? n.lg : !n.mk || MK.on()));
    if (!NEWS.length || (TOP && TOP.tbCur !== PAGE) || document.querySelector('.tbx-dlg')) return;
    const top = TOP || window; if (top.__tbNewsShown) return;
    const seen = localStorage.getItem(NEWS_KEY);
    let fresh = NEWS;
    if (seen) { const i = NEWS.findIndex((n) => n.id === seen); fresh = i < 0 ? NEWS : NEWS.slice(0, i); }
    if (!fresh.length) return;
    top.__tbNewsShown = true;
    localStorage.setItem(NEWS_KEY, NEWS[0].id);
    const days = []; fresh.forEach((n) => { const d = n.id.slice(0, 10), g = days.find((x) => x.d === d); if (g) g.items.push(...n.items); else days.push({ d, items: n.items.slice() }); });
    const fmt = (d) => d.slice(8, 10) + '.' + d.slice(5, 7) + '.' + d.slice(0, 4);
    const html = '<div class="nw">' + days.map((g) => (days.length > 1 ? '<b>' + fmt(g.d) + '</b>' : '') + g.items.map((t) => '<div>' + esc(t) + '</div>').join('')).join('') + '</div>';
    await tbDialog({ title: '🆕 Що нового в TB Transport', html, ok: 'Ок', center: true, modal: true });
  } catch (e) {}
}
/* ---------------- import of the data exported from Claude ---------------- */
async function restoreData(j) {
  if (!j || j.app !== 'TB Transport' && !j.docs && !j.fahrtenbuch && !j.ausgaben && !j.planer) throw new Error('Це не копія TB Transport.');
  let n = 0;
  const all = Object.assign({}, j.docs || {}); ['fahrtenbuch', 'ausgaben', 'planer'].forEach((ns) => { if (j[ns] && !all[ns]) all[ns] = j[ns]; });
  if (!(await tbDialog({ title: 'Відновити з копії?', text: 'Видалене повернеться, а змінені записи стануть такими, як у копії. Нові записи залишаться.', ok: 'Відновити', cancel: 'Скасувати' }))) return;
  for (const ns of Object.keys(all)) {
    const list = all[ns] || [];
    for (let i = 0; i < list.length; i += 200) {
      const rows = list.slice(i, i + 200).map((d) => ({ user_id: USER.id, ns, id: d.id, data: d.data }));
      const { error } = await sb.from('docs').upsert(rows); if (error) throw error; n += rows.length;
    }
  }
  if (j.status) { const { error } = await sb.from('status').upsert({ user_id: USER.id, state: j.status }); if (error) throw error; n++; }
  await tbDialog({ title: 'Імпорт готовий ✓', text: 'Імпортовано записів: ' + n, ok: 'Добре' }); reloadAll();
}
function importFile() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      await restoreData(JSON.parse(await f.text()));
    } catch (e) { tbDialog({ title: 'Не вдалося імпортувати', text: String(e.message || e), ok: 'Зрозуміло' }); }
  };
  inp.click();
}

export { autoBackup, backupSheet, backupStatus, whatsNew };
