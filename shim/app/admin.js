/* admin – cut out of shim/index.js; shared names come in through the imports below */
import { LANG, PAGE, TOP, USER, langSelect, reloadAll, sb, setLang } from './core.js';
import { anaPreview, analyticsView } from './analytics.js';
import { backupSheet, backupStatus } from './backup.js';
import { convoyView, cvPreview, nbStop } from './convoy.js';
import { isNetErr } from './data.js';
import { deleteAccount, tbDialog } from './dialogs.js';
import { exportView } from './export.js';
import { driveRow, driveStatus, isNative } from './files.js';
import { inboxCount, inboxView } from './inbox.js';
import { MK, MY_VER, setTheme, themePref, updateCheckNow } from '../index.js';
import { partsLoad, partsView, showVersion } from './parts.js';
import { notifState, profileView, pushEnable, shareStatus } from './profile.js';
import { cabHeader } from './push.js';
import { esc } from './ui.js';

/* ---------------- 🛠 аналітика додатка – лише для власника (app_admins); дані з RPC tb_admin_stats ---------------- */
const admCSS = `.tbx-cab .adm-u{padding:12px 0;border-bottom:1px solid #efebe4}.tbx-cab .adm-u:last-child{border-bottom:0}
.tbx-cab .adm-u .h{display:flex;align-items:center;gap:10px}.tbx-cab .adm-u .av{flex:none;width:36px;height:36px;border-radius:50%;background:#257de0;color:#fff;font-weight:800;display:flex;align-items:center;justify-content:center}
.tbx-cab .adm-u .av.lg{background:#f47230}.tbx-cab .adm-u .av.off{background:#b9b5ad}.tbx-cab .adm-u b{display:block;font-size:15px;font-weight:800;overflow-wrap:anywhere}.tbx-cab .adm-u small{display:block;font-size:12px;color:#6b6e73;font-weight:600;overflow-wrap:anywhere}
.tbx-cab .adm-chips{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}.tbx-cab .adm-chips span{background:#f3f1ec;border-radius:999px;padding:4px 9px;font-size:12px;font-weight:700;color:#1c1d1f}
.tbx-cab .adm-chips span.warn{background:#fff1e6;color:#b4541c}.tbx-cab .adm-chips span.ok{background:#e8f5ec;color:#178a4c}
.tbx-cab .adm-dot{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:6px;vertical-align:1px;background:#b9b5ad}.tbx-cab .adm-dot.on{background:#21a35b}
.tbx-cab .ana-ch.one{height:auto}.tbx-cab .ana-ch.one .c{height:auto}.tbx-cab .ana-ch.one .p{flex:none;height:120px}.tbx-cab .ana-ch.one .p div{width:60%;max-width:16px}.tbx-cab .ana-ch.one .m{white-space:nowrap;min-height:14px}`;
const admAgo = (t) => { if (!t) return '—'; const m = Math.round((Date.now() - new Date(t)) / 6e4); return m < 2 ? 'щойно' : m < 60 ? m + ' хв тому' : m < 1440 ? Math.round(m / 60) + ' год тому' : Math.round(m / 1440) + ' дн тому'; };
const admDate = (t) => { const d = new Date(t); return String(d.getDate()).padStart(2, '0') + '.' + String(d.getMonth() + 1).padStart(2, '0') + '.' + d.getFullYear(); };
const admPct = (a, b) => (b ? Math.round(a / b * 100) : 0);
async function admPreview(ov) {
  const el = ov.querySelector('#tbx-adm-s'); if (!el) return;
  try { const { data, error } = await sb.rpc('tb_admin_stats'); if (error || !data) return; const t = data.totals; el.textContent = t.users + ' користувачів · ' + t.act1 + ' активні сьогодні' + (t.new7 ? ' · +' + t.new7 + ' за тиждень' : ''); } catch (e) {}
}
function adminView(ov) {
  const main = ov.querySelector('.w'); main.style.display = 'none';
  const v = document.createElement('div'); v.className = 'w'; ov.appendChild(v); ov.scrollTop = 0;
  let S = null, selA = -1, selW = -1;
  const back = () => { v.remove(); main.style.display = ''; };
  const bars = (rows, max, color) => rows.map(([label, n, extra]) => `<div class="ana-bar"><div class="l">${label}<span>${extra != null ? extra : n}</span></div><div class="t"><div class="f" style="width:${max ? n / max * 100 : 0}%;background:${color || '#257de0'}"></div></div></div>`).join('');
  function draw() {
    const t = S.totals, L = S.loads, P = S.people || [], A = S.activity || [], W = S.signups || [];
    const latest = Math.max(0, ...(S.builds || []).map((b) => b.b || 0));
    const sticky = admPct(t.act1, t.act30);
    const amax = Math.max(1, ...A.map((x) => x.users)), wmax = Math.max(1, ...W.map((x) => x.n));
    const a = A[selA < 0 ? A.length - 1 : selA], w = W[selW < 0 ? W.length - 1 : selW];
    const dd = (s) => s.slice(8, 10) + '.' + s.slice(5, 7);
    const funnel = [['Зареєструвались', t.users], ['Підтвердили e-mail', t.confirmed], ['Внесли рейс або витрату', P.filter((p) => p.trips || p.expenses || p.posted).length], ['Увімкнули сповіщення', t.u_push], ['Активні за тиждень', t.act7]];
    const feats = [['🚐 Поїздки', t.u_trips], ['💸 Витрати', t.u_exp], ['📍 Статус для логістів', t.u_status], ['👥 Свої на трасі', t.u_groups], ['📦 Вантажі', t.u_loads], ['🔔 Сповіщення', t.u_push]].sort((x, y) => y[1] - x[1]);
    v.innerHTML = `<button class="tbx-link" data-ad="back" style="margin:0 0 10px;font-size:15px">‹ Кабінет</button>
      <h1>🛠 Аналітика додатка</h1>
      <div class="sm" style="margin:-6px 4px 12px">Бачиш лише ти · оновлено ${new Date(S.at).toLocaleTimeString('uk-UA', { hour: '2-digit', minute: '2-digit' })} · <button class="tbx-link" data-ad="reload" style="font-size:13px">оновити</button></div>
      <div class="ana-k">
        <div class="big"><small>👤 Користувачі</small><b>${t.users}</b><i class="${t.new7 ? 'up' : ''}">${t.new7 ? '+' + t.new7 + ' за тиждень · ' : ''}+${t.new30} за 30 днів</i></div>
        <div><small>Сьогодні</small><b>${t.act1}</b><i>активних</i></div>
        <div><small>За 7 днів</small><b>${t.act7}</b><i>активних</i></div>
        <div><small>За 30 днів</small><b>${t.act30}</b><i>активних</i></div>
        <div><small>Щоденні</small><b>${sticky} %</b><i>активні сьогодні з місячних</i></div>
      </div>
      <div class="ana-h">Активність за 14 днів</div>
      <div class="card"><div class="ana-ch one">${A.map((x, i) => `<div class="c${i === selA ? ' sel' : ''}" data-ai="${i}"><div class="p"><div class="e" style="height:${x.users / amax * 100}%"></div></div><div class="m">${x.d.slice(8, 10)}</div></div>`).join('')}</div>
        <div class="ana-tip"><b>${dd(a.d)}:</b> ${a.users} користув. · ${a.edits} змін у записах<br><span style="color:#6b6e73;font-size:13px">Скільки людей щось записали чи змінили того дня</span></div></div>
      <div class="ana-h">Реєстрації по тижнях</div>
      <div class="card"><div class="ana-ch one">${W.map((x, i) => `<div class="c${i === selW ? ' sel' : ''}" data-wi="${i}"><div class="p"><div class="x" style="height:${x.n / wmax * 100}%"></div></div><div class="m">${i % 3 === 2 || i === W.length - 1 ? dd(x.w) : ''}</div></div>`).join('')}</div>
        <div class="ana-tip"><b>Тиждень з ${dd(w.w)}:</b> ${w.n} нових</div></div>
      <div class="ana-h">Шлях користувача</div>
      <div class="card">${bars(funnel.map(([l, n]) => [l, n, n + ' · ' + admPct(n, t.users) + ' %']), t.users, '#178a4c')}</div>
      <div class="ana-h">Чим користуються</div>
      <div class="card">${bars(feats.map(([l, n]) => [l, n, n + ' з ' + t.users]), t.users)}</div>
      <div class="ana-h">Вантажі</div>
      <div class="card" style="padding-top:4px;padding-bottom:4px">
        <div class="ana-li"><span>Усього опубліковано</span><b>${L.total}</b></div>
        <div class="ana-li"><span>Відкриті зараз</span><b>${L.open}</b></div>
        <div class="ana-li"><span>В дорозі</span><b>${L.active}</b></div>
        <div class="ana-li"><span>Доставлено</span><b>${L.delivered}${L.total ? ' · ' + admPct(L.delivered, L.total) + ' %' : ''}</b></div>
        <div class="ana-li"><span>Скасовано</span><b>${L.cancelled}</b></div>
        <div class="ana-li"><span>Заявок від водіїв</span><b>${L.bids}</b></div>
        <div class="ana-li"><span>Оцінки</span><b>${L.ratings}${L.stars ? ' · ⭐ ' + L.stars : ''}</b></div>
        <div class="ana-li"><span>Водіїв / логістів</span><b>${t.drivers} / ${t.logists}</b></div>
      </div>
      <div class="ana-h">Дані в додатку</div>
      <div class="card" style="padding-top:4px;padding-bottom:4px">
        <div class="ana-li"><span>Рейсів у журналах</span><b>${t.trips || 0}</b></div>
        <div class="ana-li"><span>Кілометрів у журналах</span><b>${Math.round(t.km || 0).toLocaleString('uk-UA')} км</b></div>
        <div class="ana-li"><span>Витрат записано</span><b>${t.expenses || 0}</b></div>
        <div class="ana-li"><span>Груп «Свої на трасі»</span><b>${S.groups}</b></div>
        <div class="ana-li"><span>Ідеї від користувачів</span><b>${S.ideas.total}${S.ideas.open ? ' · ' + S.ideas.open + ' нових' : ''}</b></div>
      </div>
      <div class="ana-h">Версії додатка</div>
      <div class="card">${bars((S.builds || []).map((b) => [b.b ? '1.' + b.b + (b.b === latest ? ' (найновіша)' : '') : 'Без APK (лише сайт)', b.n, b.n + ' ос.']), t.users, '#6b6e73')}</div>
      <div class="ana-h">Мови</div>
      <div class="card">${bars((S.langs || []).map((x) => [({ uk: 'Українська', en: 'English', de: 'Deutsch', fr: 'Français', pl: 'Polski', es: 'Español', cs: 'Čeština', sk: 'Slovenčina' })[x.l] || x.l, x.n, x.n + ' ос.']), t.users, '#6b6e73')}</div>
      <div class="ana-h">Користувачі (${P.length})</div>
      <div class="card" style="padding-top:2px;padding-bottom:2px">${P.map((p) => {
        const on = p.active && Date.now() - new Date(p.active) < 15 * 6e4, old = !p.active || Date.now() - new Date(p.active) > 7 * 864e5;
        const chips = [];
        if (p.trips) chips.push(`🚐 ${p.trips} рейс. · ${Number(p.km || 0).toLocaleString('uk-UA')} км`);
        if (p.expenses) chips.push(`💸 ${p.expenses} витр.`);
        if (p.posted || p.driven) chips.push(`📦 ${p.posted} опубл. · ${p.driven} везе`);
        if (p.groups) chips.push('👥 у групі');
        if (p.status) chips.push('📍 статус');
        return `<div class="adm-u"><div class="h"><span class="av${p.role === 'logist' ? ' lg' : ''}${old ? ' off' : ''}">${esc(((p.name || '?').trim()[0] || '?').toUpperCase())}</span>
          <span style="min-width:0;flex:1"><b data-noi18n>${esc(p.name || '—')}${p.admin ? ' 👑' : ''}</b><small data-noi18n>${esc(p.email)}${p.company ? ' · ' + esc(p.company) : ''}</small></span></div>
          <div class="sm" style="margin:6px 0 0 46px"><span class="adm-dot${on ? ' on' : ''}"></span>${on ? 'зараз у додатку' : 'активний: ' + admAgo(p.active)} · зареєстр. ${admDate(p.created)}${p.role === 'logist' ? ' · логіст' : ' · водій'}</div>
          <div class="adm-chips" style="margin-left:46px">${chips.map((c) => `<span>${c}</span>`).join('')}
            <span class="${p.build ? (p.build < latest ? 'warn' : 'ok') : ''}">${p.build ? 'v1.' + p.build + (p.build < latest ? ' · стара' : '') : 'без APK'}</span>
            <span class="${p.push ? 'ok' : 'warn'}">${p.push ? '🔔 сповіщення' : '🔕 без сповіщень'}</span>
            ${p.lang ? `<span>🌐 ${esc(p.lang)}</span>` : ''}${p.confirmed ? '' : '<span class="warn">e-mail не підтверджено</span>'}</div></div>`;
      }).join('')}</div>
      <div class="sm" style="margin:12px 4px 0;line-height:1.5">«Активний» – коли людина востаннє входила, щось записала або оновила статус. Суми заробітку й витрат інших людей тут не показуються.</div>`;
  }
  async function load() {
    try { const { data, error } = await sb.rpc('tb_admin_stats'); if (error) throw error; S = data; draw(); }
    catch (e) { v.innerHTML = '<button class="tbx-link" data-ad="back">‹ Кабінет</button><div class="card pk-empty">' + (/not allowed/.test(String(e && e.message)) ? 'Цей розділ лише для власника додатка.' : 'Не вдалося завантажити: ' + esc(String((e && e.message) || e))) + '</div>'; }
  }
  v.addEventListener('click', (ev) => {
    const ai = ev.target.closest('[data-ai]'); if (ai) { selA = +ai.getAttribute('data-ai'); return draw(); }
    const wi = ev.target.closest('[data-wi]'); if (wi) { selW = +wi.getAttribute('data-wi'); return draw(); }
    const b = ev.target.closest('[data-ad]'); if (!b) return;
    if (b.getAttribute('data-ad') === 'back') return back();
    if (b.getAttribute('data-ad') === 'reload') { v.innerHTML = '<div class="card pk-empty">⏳ Оновлюю…</div>'; return load(); }
  });
  v.innerHTML = '<div class="card pk-empty">⏳ Рахую…</div>';
  load();
}
function cabinet() {
  let ov = document.querySelector('.tbx-cab');
  if (ov) return ov;
  ov = document.createElement('div'); ov.className = 'tbx-cab';
  const ini = esc(((USER.email || '?')[0] || '?').toUpperCase());
  const th = themePref(), LG = MK.role() === 'logist'; /* a logist has only loads: no trips, expenses or status page */
  ov.innerHTML = `<div class="w"><h1>Кабінет</h1>
    <button type="button" class="card me" data-a="prof" style="width:100%;text-align:left;font:inherit;cursor:pointer"><div class="av" id="tbx-av">${ini}</div><div style="min-width:0;flex:1"><div class="em" id="tbx-nm">${esc(USER.email)}</div><div class="sm" id="tbx-co">Профіль, фірма, пароль</div></div><span class="g" style="color:#a19c93;font-size:20px">›</span></button>
    ${LG ? '' : `<button class="ana-hero" data-a="ana"><span class="ti">📈</span><span style="flex:1;min-width:0"><b>Аналітика</b><small id="tbx-ana-s">Заробіток, витрати і прибуток</small></span><span class="g" style="color:#a19c93;font-size:20px">›</span></button>
    <button class="ana-hero" data-a="admin" id="tbx-adm" style="display:none"><span class="ti">🛠</span><span style="flex:1;min-width:0"><b>Аналітика додатка</b><small id="tbx-adm-s">Користувачі й активність – бачиш лише ти</small></span><span class="g" style="color:#a19c93;font-size:20px">›</span></button>
    <button class="ana-hero" data-a="convoy"><span class="ti">👥</span><span style="flex:1;min-width:0"><b>Свої на трасі</b><small id="tbx-cv-s">Хто з твоїх де зараз – на карті</small></span><span class="g" style="color:#a19c93;font-size:20px">›</span></button>
    <div class="tiles" id="tbx-tiles">
      <button class="tile" data-a="share"><span class="ti">🔗</span><b>Поділитися</b><small>статусом</small></button>
      <button class="tile" data-a="sheet"><span class="ti">📊</span><b>Експорт</b><small>в Excel</small></button>
      <button class="tile" data-a="parts"><span class="ti">🔧</span><b>Запчастини</b><small id="tbx-pk-n">для авто</small></button>`}
      ${LG ? '<div class="tiles" id="tbx-tiles">' : ''}
      <button class="tile" data-a="firms" id="tbx-firms" style="display:none"><span class="ti">🏢</span><b>Логісти</b><small>перевірені фірми</small></button>
      <button class="tile" data-a="inbox" id="tbx-inbox" style="display:none"><span class="ti">📬</span><b>Ідеї</b><small id="tbx-inbox-n">від користувачів</small></button>
    </div>
    <div class="card" style="padding-top:6px;padding-bottom:6px">
      <button class="row" data-a="more" style="border-bottom:0"><span class="i">⚙️</span><span class="t">Налаштування</span><span class="sm" id="tbx-more-h" style="margin:0 4px 0 0">тема, мова, дані</span><span class="g" id="tbx-more-g">›</span></button>
      <div id="tbx-more" style="display:none;border-top:1px solid #efebe4">
        <div class="row" style="cursor:default"><span class="i">🌙</span><span class="t">Тема</span>
          <span class="seg">${[['light', '☀️'], ['auto', LANG === 'uk' ? 'Авто' : 'Auto'], ['dark', '🌙']].map((t) => `<button type="button" data-noi18n data-th="${t[0]}"${t[0] === th ? ' class="on"' : ''}>${t[1]}</button>`).join('')}</span></div>
        <div class="row" style="cursor:default"><span class="i">🌐</span><span class="t">Мова</span><span style="flex:none;width:150px">${langSelect('tbx-lang')}</span></div>
        <button class="row" data-a="notif"><span class="i">🔔</span><span class="t">Сповіщення</span><span class="sm" id="tbx-nf-st" style="margin:0 4px 0 0"></span><span class="g">›</span></button>
        ${LG ? '' : `<button class="row" data-a="backup"><span class="i">💾</span><span class="t">Резервна копія</span><span class="sm" id="tbx-bk-st" style="margin:0 4px 0 0"></span><span class="g">›</span></button>
        <button class="row" data-a="gdrive" id="tbx-gd-row" style="display:none"><span class="i">📁</span><span class="t">Google Диск</span><span class="sm" id="tbx-gd-st" style="margin:0 4px 0 0"></span><span class="g">›</span></button>
`}
      </div>
    </div>
    <div class="idea">
      <button class="row" data-a="idea" style="border-bottom:0"><span class="i">💬</span><span class="t">Є ідея, як покращити додаток?<small>Напиши – розробник побачить</small></span><span class="g">›</span></button>
      <div class="pw" id="tbx-idea" style="display:none;border-bottom:0">
        <textarea id="tbx-idea-t" maxlength="4000" placeholder="Наприклад: у Поїздках додати поле для номера CMR"></textarea>
        <button class="btn" id="tbx-idea-send">Надіслати</button><div class="msg" id="tbx-idea-m"></div>
      </div>
    </div>
    <div class="foot"><span id="tbx-ver">TB Transport</span>${isNative() ? ' · <button type="button" data-a="upd">Перевірити оновлення</button>' : ''}</div></div>`;
  ov.addEventListener('click', async (ev) => {
    const tb = ev.target.closest('[data-th]'); if (tb) { const t = tb.getAttribute('data-th'); if (t !== themePref()) setTheme(t); return; }
    const ro = ev.target.closest('[data-ro]'); if (ro) return MK.switchRole(ro.getAttribute('data-ro'));
    const el = ev.target.closest('[data-a]'); if (!el) return; const a = el.getAttribute('data-a');
    if (a === 'prof') return profileView(ov);
    if (a === 'out') { if (await tbDialog({ title: 'Вийти з акаунта?', text: 'Твої дані залишаться в хмарі – увійдеш знову тим самим e-mail.', ok: 'Вийти', cancel: 'Скасувати', danger: true })) { await nbStop(); await sb.auth.signOut(); reloadAll(); } }
    if (a === 'del') return deleteAccount();
    if (a === 'gdrive') return driveRow(ov);
    if (a === 'more') { const m = ov.querySelector('#tbx-more'), open = m.style.display === 'none'; m.style.display = open ? '' : 'none'; ov.querySelector('#tbx-more-g').textContent = open ? '⌄' : '›'; ov.querySelector('#tbx-more-h').style.display = open ? 'none' : ''; return; }
    if (a === 'idea') { const f = ov.querySelector('#tbx-idea'); f.style.display = f.style.display === 'none' ? '' : 'none'; if (f.style.display === '') ov.querySelector('#tbx-idea-t').focus(); return; }
    if (a === 'inbox') return inboxView(ov);
    if (a === 'admin') return adminView(ov);
    if (a === 'firms') return MK.firms(ov);
    if (a === 'ana') return analyticsView(ov);
    if (a === 'convoy') return convoyView(ov);
    if (a === 'share') return shareStatus();
    if (a === 'notif') return pushEnable(ov.querySelector('#tbx-nf-st'));
    if (a === 'backup') return backupSheet(ov);
    if (a === 'parts') partsView(ov);
    if (a === 'upd') updateCheckNow();
    if (a === 'sheet') return exportView(ov);
  });
  ov.querySelector('#tbx-idea-send').onclick = async () => {
    const t = ov.querySelector('#tbx-idea-t'), m = ov.querySelector('#tbx-idea-m'), text = t.value.trim();
    m.style.color = '#b87300';
    if (text.length < 3) { m.textContent = 'Напиши хоча б кілька слів.'; return; }
    m.textContent = '⏳ Надсилаю…';
    const ver = (() => { try { return MY_VER || ''; } catch (e) { return ''; } })();
    const { error } = await sb.from('feedback').insert({ user_id: USER.id, email: USER.email, text, page: (TOP && TOP.tbCur) || PAGE, app_version: ver });
    if (error) {
      m.textContent = isNetErr(error) ? 'Немає інтернету – текст залишився, надішли пізніше.' : /relation|schema cache|does not exist/i.test(String(error.message)) ? 'Базу ще не оновлено (потрібен SQL feedback.sql у Supabase).' : 'Не вдалося: ' + error.message;
      return;
    }
    t.value = ''; m.style.color = '#178a4c'; m.textContent = 'Дякую! Ідею надіслано ✓';
  };
  document.body.appendChild(ov);
  { const ls = ov.querySelector('#tbx-lang'); if (ls) ls.onchange = () => { if (ls.value !== LANG) setLang(ls.value); }; }
  showVersion(ov.querySelector('#tbx-ver'));
  inboxCount(ov);
  partsLoad().then((L) => { const el = ov.querySelector('#tbx-pk-n'); if (el && L.length) el.textContent = L.length + ' шт.'; }).catch(() => {});
  if (!LG) { anaPreview(ov); cvPreview(ov); }
  cabHeader(ov); notifState(ov.querySelector('#tbx-nf-st'));
  if (!LG) { driveStatus(ov); backupStatus(ov); }
  return ov;
}

export { admCSS, admPreview, cabinet };
