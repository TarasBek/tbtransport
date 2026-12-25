/* convoy – cut out of shim/index.js; shared names come in through the imports below */
import { CFG, PAGE, PUBLIC, TOP, USER, sb, tr } from './core.js';
import { OFF, isNetErr } from './data.js';
import { tbDialog, tbxToast } from './dialogs.js';
import { readStatus } from './export.js';
import { isNative } from './files.js';
import { APK_URL, MK } from '../index.js';
import { PROFILE, saveProfile } from './loader.js';
import { cabHome, noTable } from './parts.js';
import { scanCap } from './picker.js';
import { fbVisible } from './push.js';
import { esc } from './ui.js';

/* ---------------- 👥 «Свої на трасі»: групи друзів, остання точка кожного на карті ----------------
   Етап 1: своє місце надсилається, поки додаток відкритий (кожну хвилину; лише якщо ти в групі і не сховався). */
const CV_N = 'tb_cv_groups', CV_HIDE = 'tb_cv_hide';
const cvHidden = () => { const t = +localStorage.getItem(CV_HIDE) || 0; return t && t > Date.now(); };
const cvKm = (a, b) => { const R = 6371, r = Math.PI / 180, dl = (b[0] - a[0]) * r, dn = (b[1] - a[1]) * r, x = Math.sin(dl / 2) ** 2 + Math.cos(a[0] * r) * Math.cos(b[0] * r) * Math.sin(dn / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(x)); };
const cvAgo = (t) => { const m = Math.round((Date.now() - new Date(t)) / 6e4); return m < 2 ? 'щойно' : m < 60 ? m + ' хв тому' : m < 1440 ? Math.round(m / 60) + ' год тому' : Math.round(m / 1440) + ' дн тому'; };
const nickKey = () => 'tb_nick_' + USER.id; /* the name chosen in «Свої на трасі»; without it: the status page, then the e-mail */
async function cvMyName() {
  const nk = localStorage.getItem(nickKey()) || PROFILE.nick; if (nk) return String(nk).slice(0, 40);
  try { const st = await OFF.get('status'); if (st && st.name && st.name.trim()) return st.name.trim().slice(0, 40); } catch (e) {}
  try { const r = await readStatus(USER.id); if (r && r.state && r.state.name) return String(r.state.name).trim().slice(0, 40); } catch (e) {}
  return String(USER.email || 'Я').split('@')[0].slice(0, 40);
}
const cvPos = () => new Promise((res, rej) => { if (!navigator.geolocation) return rej(new Error('nogeo')); navigator.geolocation.getCurrentPosition((p) => res(p.coords), rej, { enableHighAccuracy: true, timeout: 20000, maximumAge: 30000 }); });
const CV_AT = 'tb_cv_at', CV_MIN = [5, 15, 30], CV_KM = [10, 20, 50, 100];
const cvPick = (k, L, d) => { const n = +localStorage.getItem(k); return L.includes(n) ? n : d; };
const cvMin = () => cvPick('tb_cv_min', CV_MIN, 5), cvKmSet = () => cvPick('tb_cv_km', CV_KM, 20); /* how often, and from how many km a friend is «nearby» */
async function cvSend(force) {
  if (!USER || cvHidden() || document.hidden) return null;
  if (!force && !(+localStorage.getItem(CV_N) > 0)) return null;
  if (!force && Date.now() - (+localStorage.getItem(CV_AT) || 0) < cvMin() * 6e4 - 5e3) return null; /* at most once in 5 (15, 30) minutes, also after reopening the app: saves battery and the free plan */
  const c = await cvPos();
  const p = [c.latitude, c.longitude];
  const { error } = await sb.from('tb_locations').upsert({ user_id: USER.id, name: await cvMyName(), lat: p[0], lng: p[1], speed: c.speed, heading: c.heading, acc: c.accuracy, updated_at: new Date().toISOString() });
  if (!error) localStorage.setItem(CV_AT, String(Date.now()));
  return p;
}
function cvLoop() {
  const top = TOP || window; if (top.__tbCv) return; top.__tbCv = 1;
  const tick = () => { cvSend(false).catch(() => {}); };
  setTimeout(tick, 8000); setInterval(tick, 5 * 6e4);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(tick, 1500); });
}
/* ---------------- 📡 in the background (Android app, NearbyPlugin.java): position every 5 min while the app is closed,
   and a notification when a friend is near. The phone gets its own key that can only send a position. ---------------- */
const nbCap = () => { try { const C = scanCap(); return C && C.isNativePlatform && C.isNativePlatform() && C.isPluginAvailable('TbNearby') ? C : null; } catch (e) { return null; } };
const nbCall = (m, o) => { const C = nbCap(); return C ? C.nativePromise('TbNearby', m, o || {}) : Promise.reject(new Error('no_plugin')); };
const NB_LOAD = 'tb_nb_loads'; /* the service runs only for a load: friends see nothing, so for «Свої на трасі» it counts as off */
async function nbRuns() { try { const r = await nbCall('status'); return !!(r && r.on && r.user === USER.id); } catch (e) { return false; } }
async function nbOn() { return !localStorage.getItem(NB_LOAD) && nbRuns(); }
async function nbStart(load) {
  const key = Array.from(crypto.getRandomValues(new Uint8Array(32)), (x) => x.toString(16).padStart(2, '0')).join('');
  const hash = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key))), (x) => x.toString(16).padStart(2, '0')).join('');
  const { error } = await sb.from('tb_devices').insert(Object.assign({ key_hash: hash, user_id: USER.id }, load ? { loads_only: true } : {})); if (error) throw error;
  try {
    await nbCall('start', { key, url: CFG.SUPABASE_URL, api: CFG.SUPABASE_ANON_KEY, user: USER.id, every: load ? 5 : cvMin(), km: cvKmSet(), texts: {
      title: tr(load ? 'Вантаж у дорозі' : 'Свої на трасі'), body: tr(load ? 'Логіст бачить, де ти, до доставки' : 'Твоє місце бачать учасники твоїх груп'), stop: tr('Вимкнути'), chBg: tr('Місце у фоні'), chNear: tr('Друг поруч'),
      near: tr('Поруч друг') + ': {name}, ~{km} km', nearBody: tr('Може, пересічетеся?') } });
  } catch (e) { await sb.from('tb_devices').delete().eq('key_hash', hash); throw e; }
  const old = localStorage.getItem('tb_nb_hash'); localStorage.setItem('tb_nb_hash', hash); if (load) localStorage.setItem(NB_LOAD, '1'); else localStorage.removeItem(NB_LOAD);
  if (old) await sb.from('tb_devices').delete().eq('key_hash', old);
}
async function nbStop() {
  localStorage.removeItem(NB_LOAD);
  try { await nbCall('stop'); } catch (e) {}
  const h = localStorage.getItem('tb_nb_hash'); if (h) { localStorage.removeItem('tb_nb_hash'); try { await sb.from('tb_devices').delete().eq('key_hash', h); } catch (e) {} }
}
async function nbAsk() {
  const ok = await tbDialog({ title: '📡 Бачити одне одного, коли додаток закритий?', text: 'Додаток надсилатиме твоє місце, навіть коли він закритий або екран вимкнений. Його бачать лише учасники твоїх груп. Коли друг буде поруч, прийде сповіщення. Як часто і за скільки кілометрів – вибираєш сам.\n\nПоки це працює, угорі телефона видно значок. Вимкнути можна будь-коли.', ok: 'Увімкнути', cancel: 'Не зараз' });
  if (!ok) return false;
  try { await nbStart(); }
  catch (e) {
    const t = String((e && (e.message || e.code)) || e);
    await tbDialog({ title: 'Не вдалося ввімкнути', ok: 'Зрозуміло', text: /no_location/.test(t) ? 'Немає доступу до GPS – дозволь місцезнаходження для TB Transport.' : noTable(e) ? 'Базу ще не оновлено: потрібно один раз запустити nearby.sql у Supabase.' : isNetErr(e) ? 'Немає інтернету.' : t }); return false;
  }
  tbxToast('✓ Працює у фоні', 3000); setTimeout(() => nbCall('keepAlive').catch(() => {}), 1200); return true;
}
let LEAFP = null;
function cvLeaflet() {
  if (window.L && window.L.map) return Promise.resolve(window.L);
  return LEAFP || (LEAFP = new Promise((res, rej) => {
    const c = document.createElement('link'); c.rel = 'stylesheet'; c.href = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css'; document.head.appendChild(c);
    const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js'; s.onload = () => res(window.L); s.onerror = () => { LEAFP = null; rej(new Error('leaflet')); }; document.head.appendChild(s);
  }));
}
const cvCSS = `
.tbx-cab .cv-g .add{background:#fff;color:#1c1d1f;border:1px dashed #b9b5ad;min-width:44px;font-weight:800}
.cv-pin u{text-decoration:none}.tbx-cab .cv-mo{display:grid;grid-template-columns:1fr 1fr;gap:4px;background:#f3f1ec;border-radius:14px;padding:4px}.tbx-cab .cv-mo button{border:0;background:none;font:inherit;font-weight:800;font-size:15px;height:46px;border-radius:11px;color:#6b6e73;cursor:pointer}.tbx-cab .cv-mo button.on{background:#178a4c;color:#fff}.tbx-cab .cv-mo button.on.r{background:#257de0}.tbx-cab .cv-mo button.on.n{background:#1c1d1f}
.tbx-cab .cv-wa{flex:none;width:36px;height:36px;border-radius:10px;background:#e5f5ec;display:flex;align-items:center;justify-content:center;font-size:17px}.tbx-cab .cv-wa.r{margin-left:auto}
.tbx-cab .cv-ck{flex:none;width:36px;height:36px;border-radius:10px;background:#fbe9e9;color:#c93c3c;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:15px}
.tbx-cab .cv-av.open,.cv-pin.open i{background:#178a4c!important;color:#fff!important}.cv-pin.open i{box-shadow:0 0 0 6px rgba(23,138,76,.28)!important}.cv-pp a{display:inline-block;margin:4px 0;font-weight:800;color:#1d4f9c!important;text-decoration:none}
.tbx-cab .cv-set{border-top:1px solid #efebe4;padding-top:4px;display:grid;grid-template-columns:1fr auto;gap:4px 12px;align-items:center}.tbx-cab .cv-set label{margin:0;font-size:14px;color:#1c1d1f}.tbx-cab .cv-set select{width:164px;height:44px}
.cv-pp{font-family:Manrope,system-ui,sans-serif;font-size:13px;line-height:1.5;color:#1c1d1f;min-width:150px}.cv-pp b{font-size:15px;font-weight:800}.cv-pp .mo{font-weight:800;font-size:14px}.cv-pp .g{color:#6b6e73}.tbx-cab .cv-map{height:52vh;min-height:300px;border-radius:16px;overflow:hidden;border:1px solid #e6e2da;margin-bottom:12px;background:#e9e6df;position:relative;z-index:0}
.tbx-cab .cv-g{display:flex;gap:6px;overflow-x:auto;margin:0 0 12px}.tbx-cab .cv-g button{flex:none;border:1px solid #e6e2da;background:#fff;border-radius:999px;padding:8px 14px;font:inherit;font-weight:800;font-size:14px;color:#1c1d1f}.tbx-cab .cv-g button.on{background:#1c1d1f;color:#fff;border-color:#1c1d1f}
.tbx-cab .cv-m{display:flex;align-items:center;gap:10px;padding:10px 0;border-bottom:1px solid #efebe4;width:100%;background:none;border-left:0;border-right:0;border-top:0;font:inherit;color:#1c1d1f;text-align:left;cursor:pointer}.tbx-cab .cv-m:last-child{border-bottom:0}
.tbx-cab .cv-av{flex:none;width:38px;height:38px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:800;color:#fff;background:#f47230}.tbx-cab .cv-av.me{background:#257de0}.tbx-cab .cv-av.old{background:#b9b5ad}
.tbx-cab .cv-m b{display:block;font-size:15px;font-weight:800}.tbx-cab .cv-m small{display:block;font-size:13px;color:#6b6e73;font-weight:600;margin-top:2px}
.tbx-cab .cv-m .d{margin-left:auto;font-weight:800;font-size:14px;white-space:nowrap}
.tbx-cab .cv-code{font-size:26px;font-weight:800;letter-spacing:.18em;text-align:center;margin:6px 0 2px}
.tbx-cab .cv-btns{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:12px}.tbx-cab .cv-btns .btn{margin:0;height:46px;font-size:14px}
.cv-pin{display:flex;flex-direction:column;align-items:center;transform:translateY(-6px)}.cv-pin i{width:34px;height:34px;border-radius:50%;border:3px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.3);display:flex;align-items:center;justify-content:center;font:800 13px Manrope,system-ui,sans-serif;font-style:normal;color:#fff;background:#f47230}
.cv-pin.me i{background:#257de0}.cv-pin.old i{background:#b9b5ad}.cv-pin span{margin-top:3px;background:#fff;color:#1c1d1f;border-radius:8px;padding:2px 6px;font:800 11px Manrope,system-ui,sans-serif;white-space:nowrap;box-shadow:0 1px 4px rgba(0,0,0,.2)}`;
function convoyView(ov, inv) {
  const main = ov.querySelector('.w'); main.style.display = 'none';
  const v = document.createElement('div'); v.className = 'w'; ov.appendChild(v); ov.scrollTop = 0;
  let wa = new Map(), waOn = false, bans = [], blind = false, bgOn = false, sel = null, pins = new Map(), groups = [], cur = null, members = [], locs = new Map(), me = null, map = null, layer = null, timer = null, fitted = -1, msg = '';
  const back = () => { clearInterval(timer); unlisten(); try { if (map) { map.stop(); map.remove(); map = null; } } catch (e) {} v.remove(); main.style.display = ''; cvPreview(ov); };
  const ini = (n) => (String(n || '?').trim()[0] || '?').toUpperCase();
  const fail = (e) => { const t = String((e && e.message) || e); return /relation|schema cache|does not exist|function/i.test(t) ? 'Базу ще не оновлено: потрібно один раз запустити convoy.sql у Supabase.' : isNetErr(e) ? 'Немає інтернету.' : 'Помилка: ' + t; };
  async function loadGroups() {
    const { data: mem, error } = await sb.from('tb_group_members').select('group_id').eq('user_id', USER.id); if (error) throw error;
    const ids = (mem || []).map((r) => r.group_id);
    groups = ids.length ? ((await sb.from('tb_groups').select('id,name,code,owner').in('id', ids)).data || []) : [];
    localStorage.setItem(CV_N, String(groups.length));
    cur = groups.find((g) => cur && g.id === cur.id) || groups[0] || null; /* the fresh row: owner and code may have changed */
  }
  async function loadMembers() {
    if (!cur) { members = []; return; }
    const { data, error } = await sb.from('tb_group_members').select('user_id,name,joined_at').eq('group_id', cur.id); if (error) throw error;
    members = data || [];
    bans = cur.owner === USER.id ? (await sb.from('tb_bans').select('user_id,name').eq('group_id', cur.id)).data || [] : [];
    const ids = members.map((m) => m.user_id);
    const W = await sb.from('tb_contacts').select('user_id,phone').in('user_id', ids); waOn = !W.error; wa = new Map((W.data || []).map((r) => [r.user_id, r.phone]));
    const { data: L } = await sb.from('tb_locations').select('*').in('user_id', ids);
    locs = new Map((L || []).map((r) => [r.user_id, r]));
    /* mutual: whoever does not share sees nobody (the database refuses too, mutual.sql) */
    blind = cvHidden() || !locs.has(USER.id); if (blind) locs = new Map([...locs].filter(([id]) => id === USER.id));
  }
  function list() {
    const rows = members.map((m) => ({ m, l: locs.get(m.user_id), mine: m.user_id === USER.id }));
    rows.sort((a, b) => (b.mine - a.mine) || ((a.l && me) ? cvKm(me, [a.l.lat, a.l.lng]) : 1e9) - ((b.l && me) ? cvKm(me, [b.l.lat, b.l.lng]) : 1e9));
    return rows;
  }
  /* in motion or standing: by GPS speed, otherwise by whether the point moved since the last time (nearby.sql) */
  const till = (t) => !!t && +new Date(t) > Date.now();
  /* → [icon, text, 'stand' | 'road' | '']. What the person picked (open_until: standing, road_until: driving) comes first, then GPS */
  function motion(l) {
    const at = +new Date(l.updated_at), stand = ['🅿️', 'Стоїть', 'stand'], road = ['🚐', 'В дорозі', 'road'];
    if (till(l.open_until)) return stand;
    if (till(l.road_until)) return road;
    if (Date.now() - at > 90 * 6e4) return ['❔', 'Невідомо: давно не оновлювалося', ''];
    const kmh = Math.round((+l.speed || 0) * 3.6), since = l.still_since ? +new Date(l.still_since) : 0;
    if (kmh >= 10) return ['🚐', 'В дорозі, ~' + kmh + ' км/год', 'road'];
    if (since && since >= at - 1000) return road;
    if (since) { const m = Math.max(1, Math.round((Date.now() - since) / 6e4)); return ['🅿️', 'Стоїть: ' + (m < 60 ? m + ' хв' : Math.floor(m / 60) + ' год ' + (m % 60) + ' хв'), 'stand']; }
    return stand;
  }
  const isOpen = (l) => !!l && motion(l)[2] === 'stand'; /* green on the map */
  function card(m, l) {
    const mo = motion(l), d = me && m.user_id !== USER.id ? cvKm(me, [l.lat, l.lng]) : null;
    return `<div class="cv-pp"><b data-noi18n>${esc(m.name || '—')}</b><div class="mo">${mo[0]} <span>${mo[1]}</span></div>${d != null ? `<div>Відстань до тебе: ${d < 1 ? '< 1' : Math.round(d)} км</div>` : ''}${isOpen(l) && m.user_id !== USER.id ? `<a href="https://www.google.com/maps/dir/?api=1&destination=${l.lat},${l.lng}" target="_blank" rel="noopener">🗺 Маршрут</a><br>` : ''}${m.user_id !== USER.id && wa.get(m.user_id) ? `<a href="https://wa.me/${wa.get(m.user_id)}" target="_blank" rel="noopener">💬 WhatsApp</a>` : ''}<div class="g">оновлено ${cvAgo(l.updated_at)}</div></div>`;
  }
  function draw() {
    if (!groups.length) {
      v.innerHTML = `<button class="tbx-link" data-cv="back" style="margin:0 0 10px;font-size:15px">‹ Кабінет</button><h1>👥 Свої на трасі</h1>
        <div class="card"><div style="font-size:15px;line-height:1.5;font-weight:600">Бачте одне одного на карті: хто де зараз їде. Створи групу і надішли код друзям – або введи код, який дали тобі.</div>
        <div class="sm" style="margin:10px 0 0;line-height:1.5">Твоє місце бачать лише учасники твоїх груп. Зберігається тільки остання точка, без історії. Сховатися можна будь-коли.</div>
        <div class="cv-btns"><button class="btn" data-cv="new">＋ Створити групу</button><button class="btn" data-cv="join" style="background:#fff;color:#1c1d1f;border:1px solid #e6e2da">🔑 Ввести код</button></div>
        ${msg ? '<div class="msg" style="color:#c93c3c">' + esc(msg) + '</div>' : ''}</div>`;
      return;
    }
    const hid = cvHidden(), rows = list();
    v.innerHTML = `<button class="tbx-link" data-cv="back" style="margin:0 0 10px;font-size:15px">‹ Кабінет</button><h1>👥 Свої на трасі</h1>
      <div class="cv-g">${groups.map((g) => `<button data-noi18n data-cg="${g.id}"${g.id === cur.id ? ' class="on"' : ''}>${esc(g.name)}</button>`).join('')}<button class="add" data-cv="plus" aria-label="Додати групу">＋</button></div>
      <div class="cv-map" id="cv-map"></div>
      ${hid ? '<div class="card" style="background:#fff7e6;border-color:#f3dca8;font-weight:700;font-size:14px">🙈 Тебе не видно іншим, і ти не бачиш їх. <button class="tbx-link" data-cv="show" style="font-size:14px">Показувати мене</button></div>' : ''}
      ${blind && !hid ? '<div class="card" style="background:#fff7e6;border-color:#f3dca8;font-weight:700;font-size:14px">🔒 Ви бачите одне одного взаємно. Увімкни місцезнаходження для TB Transport, щоб бачити друзів.</div>' : ''}
      ${msg ? '<div class="msg" style="color:#c93c3c;margin:0 0 10px">' + esc(msg) + '</div>' : ''}
      <div class="card" style="padding-top:2px;padding-bottom:2px">${rows.map(({ m, l, mine }) => {
        const old = !l || Date.now() - new Date(l.updated_at) > 3 * 36e5;
        const d = l && me && !mine ? cvKm(me, [l.lat, l.lng]) : null;
        return `<button class="cv-m" data-cm="${m.user_id}"><span class="cv-av${isOpen(l) ? ' open' : mine ? ' me' : old ? ' old' : ''}">${esc(ini(m.name))}</span><span style="min-width:0"><b><span data-noi18n>${esc(m.name || '—')}${mine ? ' (' + tr('я') + ')' : ''}</span>${m.user_id === cur.owner ? ' 👑' : ''}</b><small>${l ? (mine && hid ? 'схований · ' : '') + motion(l)[0] + ' оновлено ' + cvAgo(l.updated_at) : blind && !mine ? '🔒 приховано' : 'ще не ділився місцем'}</small></span>${d != null ? `<span class="d">${d < 1 ? '< 1' : Math.round(d).toLocaleString('uk-UA')} км</span>` : ''}${!mine && wa.get(m.user_id) ? `<span class="cv-wa${d != null ? '' : ' r'}" data-wa="${m.user_id}" role="button" aria-label="WhatsApp">💬</span>` : ''}${cur.owner === USER.id && !mine ? `<span class="cv-ck" data-ck="${m.user_id}" role="button" aria-label="Прибрати з групи">✕</span>` : ''}</button>`;
      }).join('')}</div>
      ${hid ? '' : ((k) => `<div class="card" style="padding:12px"><div class="cv-mo"><button type="button" data-cv="stand" aria-pressed="${k === 'stand'}"${k === 'stand' ? ' class="on"' : ''}>🅿️ Стою</button><button type="button" data-cv="road" aria-pressed="${k === 'road'}"${k === 'road' ? ' class="on r"' : ''}>🚐 В дорозі</button></div><div class="sm" style="margin:8px 2px 0;line-height:1.5">Друзі бачать це на карті. Коли поїдеш, зміниться само.</div></div>`)(locs.get(USER.id) ? motion(locs.get(USER.id))[2] : '')}
      <div class="cv-btns"><button class="btn" data-cv="invite">🔗 Запросити</button><button class="btn" data-cv="${hid ? 'show' : 'hide'}" style="background:#fff;color:#1c1d1f;border:1px solid #e6e2da">${hid ? '👁 Показувати мене' : '🙈 Сховатися'}</button></div>
      <div style="text-align:center;margin-top:14px"><button class="tbx-link" data-cv="nick" style="font-size:14px">✏️ Моє ім'я: <span data-noi18n>${esc((members.find((m) => m.user_id === USER.id) || {}).name || '—')}</span></button><br>${waOn ? `<button class="tbx-link" data-cv="wa" style="font-size:14px">💬 ${wa.get(USER.id) ? 'Мій WhatsApp: +' + esc(wa.get(USER.id)) : 'Додати свій WhatsApp'}</button><br>` : ''}<button class="tbx-link" data-cv="leave" style="color:#c93c3c;font-size:14px">Вийти з групи «${esc(cur.name)}»</button>${cur.owner === USER.id ? (bans.length ? `<br><button class="tbx-link" data-cv="bans" style="font-size:14px">🚫 Заблоковані: ${bans.length}</button>` : '') + '<br><button class="tbx-link" data-cv="del" style="color:#c93c3c;font-size:14px">🗑 Видалити групу для всіх</button>' : ''}</div>
      ${nbCap() ? `<div class="card" style="margin-top:14px"><b style="display:block;font-size:15px;line-height:1.4">📡 Показувати друзям, де я, навіть коли додаток закритий</b>
        <div class="cv-mo" style="margin:10px 0"><button type="button" data-cv="bg1"${bgOn ? ' class="on"' : ''}>Увімкнено</button><button type="button" data-cv="bg0"${bgOn ? '' : ' class="on n"'}>Вимкнено</button></div>
        <div class="sm" style="line-height:1.5;margin:0 0 10px">${bgOn ? 'Друзі бачать, де ти, а ти отримаєш сповіщення, коли друг буде поруч. Додаток можна закрити.' : 'Зараз друзі бачать твоє нове місце, лише поки додаток відкритий. Сповіщень, що друг поруч, немає.'}</div>
        <div class="cv-set"><label>Сповістити, коли друг ближче ніж</label><select data-cs="km">${CV_KM.map((n) => `<option value="${n}"${n === cvKmSet() ? ' selected' : ''}>${n} км</option>`).join('')}</select>
        <label>Оновлювати моє місце</label><select data-cs="min">${CV_MIN.map((n) => `<option value="${n}"${n === cvMin() ? ' selected' : ''}>раз на ${n} хв</option>`).join('')}</select></div></div>`
        : isNative() ? '<div class="card" style="margin-top:14px"><div class="sm" style="line-height:1.5;margin:0 0 10px">Щоб бачити одне одного, коли додаток закритий, і отримувати сповіщення «друг поруч», встанови нову версію додатка.</div><button class="btn" data-cv="apk" style="margin:0">Встановити</button></div>'
        : '<div class="sm" style="margin:12px 4px 0;line-height:1.5">У браузері місце оновлюється, лише поки сторінка відкрита.</div>'}`;
    paintMap();
  }
  async function paintMap() {
    const el = v.querySelector('#cv-map'); if (!el) return;
    let L; try { L = await cvLeaflet(); } catch (e) { el.innerHTML = '<div class="card pk-empty" style="margin:0">Карта не завантажилась – перевір інтернет.</div>'; return; }
    if (!v.contains(el)) return;
    try { if (map) { map.stop(); map.remove(); map = null; } } catch (e) {}
    map = L.map(el, { zoomControl: false, attributionControl: true, zoomAnimation: false }).setView(me || [48.2082, 16.3738], me ? 8 : 5);
    const k = CFG.TOMTOM_KEY;
    (k ? L.tileLayer('https://api.tomtom.com/map/1/tile/basic/main/{z}/{x}/{y}.png?key=' + encodeURIComponent(k), { maxZoom: 22, attribution: '© TomTom' }) : L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' })).addTo(map);
    layer = L.layerGroup().addTo(map);
    const pts = []; pins = new Map();
    list().forEach(({ m, l, mine }) => {
      if (!l) return; const old = Date.now() - new Date(l.updated_at) > 3 * 36e5;
      const ic = L.divIcon({ className: '', iconSize: [0, 0], html: `<div class="cv-pin${isOpen(l) ? ' open' : mine ? ' me' : old ? ' old' : ''}"><i>${esc(ini(m.name))}</i><span><u data-noi18n>${esc((m.name || '').split(' ')[0])}</u> · ${esc(cvAgo(l.updated_at))}</span></div>` });
      const mk = L.marker([l.lat, l.lng], { icon: ic }).addTo(layer).bindPopup(card(m, l), { offset: [0, -12], closeButton: false, autoPanPadding: [20, 20] });
      mk.on('popupopen', () => { sel = m.user_id; }); mk.on('popupclose', () => { if (sel === m.user_id && mk._map) sel = null; }); pins.set(m.user_id, mk); pts.push([l.lat, l.lng]);
    });
    if (fitted !== pts.length) { if (pts.length > 1) map.fitBounds(pts, { padding: [50, 50], maxZoom: 11 }); else if (pts.length === 1) map.setView(pts[0], 9); }
    fitted = pts.length; const again = sel && pins.get(sel); if (again) again.openPopup(); return true;
  }
  /* redraw with fresh data, but leave the map where the person moved it */
  async function soft() {
    const was = cur && cur.id, boss = cur && cur.owner;
    try { await loadGroups(); await loadMembers(); } catch (e) { return; }
    if (!v.isConnected) return;
    const same = cur && cur.id === was, keep = same && map && map.getCenter(), z = map && map.getZoom(), n = fitted, y = ov.scrollTop;
    draw(); ov.scrollTop = y; listen(); setTimeout(() => { if (map && keep && fitted === n) map.setView(keep, z); }, 400);
    if (same && boss && cur.owner && cur.owner !== boss) { const m = members.find((x) => x.user_id === cur.owner); tbxToast('👑 ' + (cur.owner === USER.id ? tr('Тепер ти власник групи') : tr('Новий власник групи') + ': ' + ((m && m.name) || '—')), 5000); }
  }
  /* back in the app: the live channel may have slept */
  const awake = () => { if (!v.isConnected) return document.removeEventListener('visibilitychange', awake); if (!document.hidden) setTimeout(soft, 1000); };
  document.addEventListener('visibilitychange', awake);
  /* somebody joined, left or was removed: the database marks the group (live-group.sql) and every open list follows at once */
  let chan = null, chanId = null, soon = null;
  function unlisten() { clearTimeout(soon); if (chan) { sb.removeChannel(chan); chan = null; } chanId = null; }
  function listen() {
    const id = cur ? cur.id : null; if (id === chanId) return; unlisten(); if (!id) return; chanId = id;
    chan = sb.channel('group-' + id + '-' + Math.random().toString(36).slice(2))
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'tb_groups', filter: 'id=eq.' + id }, () => { if (!v.isConnected) return unlisten(); clearTimeout(soon); soon = setTimeout(soft, 250); })
      .subscribe();
  }
  async function refresh(full) {
    try { msg = ''; if (full) await loadGroups(); await loadMembers(); } catch (e) { msg = fail(e); }
    draw(); listen();
  }
  v.addEventListener('change', (ev) => {
    const x = ev.target.closest('[data-cs]'); if (!x) return;
    localStorage.setItem(x.getAttribute('data-cs') === 'km' ? 'tb_cv_km' : 'tb_cv_min', x.value);
    nbCall('config', { every: cvMin(), km: cvKmSet() }).catch(() => {}); tbxToast('✓ Збережено', 1500);
  });
  async function ask(title, text, ph) { return tbDialog({ title, text, input: '', placeholder: ph, ok: 'Далі', cancel: 'Скасувати' }); }
  v.addEventListener('click', async (ev) => {
    const g = ev.target.closest('[data-cg]'); if (g) { cur = groups.find((x) => x.id === g.getAttribute('data-cg')); fitted = -1; return refresh(false); }
    const ck = ev.target.closest('[data-ck]'); if (ck) return kick(ck.getAttribute('data-ck'));
    const wb = ev.target.closest('[data-wa]'); if (wb) { const u = 'https://wa.me/' + wa.get(wb.getAttribute('data-wa')); if (isNative()) (TOP || window).location.href = u; else window.open(u, '_blank', 'noopener'); return; }
    const cm = ev.target.closest('[data-cm]'); if (cm) { const l = locs.get(cm.getAttribute('data-cm')); if (l && map) { map.setView([l.lat, l.lng], 12, { animate: false }); const mk = pins.get(cm.getAttribute('data-cm')); if (mk) mk.openPopup(); v.querySelector('#cv-map').scrollIntoView({ behavior: 'smooth', block: 'center' }); } return; }
    const b = ev.target.closest('[data-cv]'); if (!b) return; let a = b.getAttribute('data-cv');
    if (a === 'plus') { a = await pick('Додати групу', '', [['new', '＋ Створити нову групу'], ['join', '🔑 Ввести код від друга']]); if (!a) return; }
    if (a === 'back') return back();
    if (a === 'apk') return void window.open(APK_URL, '_system');
    if (a === 'bg1' && !bgOn) { bgOn = await nbAsk(); return draw(); }
    if (a === 'bg0' && bgOn) { await nbStop(); bgOn = false; MK.bgKeep(); return draw(); }
    if (a === 'new') {
      const n = await ask('Нова група', 'Як назвати? Наприклад: «Наші на трасі».', 'Наші'); if (n === null) return;
      const { data, error } = await sb.rpc('tb_create_group', { p_name: n || 'Наші', p_me: await cvMyName() });
      if (error) { msg = fail(error); return draw(); }
      cur = { id: data.id }; localStorage.setItem(CV_N, '1'); await refresh(true); cvSend(true).then((p) => { if (p) { me = p; refresh(false); } }).catch(() => {});
      await invite(); await offerBg(); return waOnce();
    }
    if (a === 'join') {
      const c = await ask('Код групи', 'Введи 6 символів або встав усе запрошення – додаток сам знайде код.', 'AB12CD'); if (!c) return;
      const g = await joinCode(codeFrom(c)); if (!g) return;
      await refresh(true); cvSend(true).then((p) => { if (p) { me = p; refresh(false); } }).catch(() => {});
      await offerBg(); return waOnce();
    }
    if (a === 'stand' || a === 'road') { /* only the map changes, nobody gets a notification */
      if (b.disabled) return; v.querySelectorAll('.cv-mo button').forEach((x) => { x.disabled = true; x.className = x === b ? 'on' + (a === 'road' ? ' r' : '') : ''; });
      try { me = await cvSend(true); } catch (e) { msg = 'Немає доступу до GPS – дозволь місцезнаходження для TB Transport.'; return draw(); }
      const to = (h) => new Date(Date.now() + h * 36e5).toISOString(), set = (o) => sb.from('tb_locations').update(o).eq('user_id', USER.id);
      let { error } = await set(a === 'stand' ? { open_until: to(12), road_until: null } : { open_until: null, road_until: to(2) });
      if (error && /road_until/.test(String(error.message))) ({ error } = await set({ open_until: a === 'stand' ? to(12) : null })); /* before groups-latest.sql */
      await refresh(false);
      if (error) tbDialog({ title: 'Не вдалося', text: isNetErr(error) ? 'Немає інтернету.' : error.message, ok: 'Зрозуміло' });
      return;
    }
    if (a === 'wa') return waAsk();
    if (a === 'nick') return nickAsk();
    if (a === 'bans') return unban();
    if (a === 'invite') return invite();
    if (a === 'hide') {
      const r = await new Promise((res) => {
        let pick = null;
        tbDialog({ title: '🙈 Сховатися', text: 'Інші учасники не бачитимуть, де ти, а ти не бачитимеш їх. Твою точку буде видалено.', html: '<div style="display:flex;flex-direction:column;gap:8px;margin:0 0 4px">' + [['1', 'На 1 годину'], ['12', 'На 12 годин'], ['9999', 'Поки не ввімкну знову']].map((x) => '<button type="button" class="no" data-hd="' + x[0] + '" style="flex:none;width:100%">' + x[1] + '</button>').join('') + '</div>', ok: 'Скасувати', center: true }).then(() => res(pick));
        setTimeout(() => document.querySelectorAll('.tbx-dlg [data-hd]').forEach((x) => { x.onclick = () => { pick = +x.getAttribute('data-hd'); const ok = document.querySelector('.tbx-dlg button[data-r]'); if (ok) ok.click(); }; }), 0);
      });
      if (!r) return;
      localStorage.setItem(CV_HIDE, String(Date.now() + r * 36e5)); try { await nbCall('pause', { until: Date.now() + r * 36e5 }); } catch (e) {}
      await sb.from('tb_locations').delete().eq('user_id', USER.id); localStorage.removeItem(CV_AT);
      return refresh(false);
    }
    if (a === 'show') { localStorage.removeItem(CV_HIDE); nbCall('pause', { until: 0 }).catch(() => {}); try { me = await cvSend(true); } catch (e) { msg = 'Немає доступу до GPS – дозволь місцезнаходження для TB Transport.'; } return refresh(false); }
    const left = async () => { /* no groups left: nobody to share with */
      cur = null; fitted = -1; sel = null; await refresh(true);
      if (!groups.length) { if (bgOn) { await nbStop(); MK.bgKeep(); } bgOn = false; await sb.from('tb_locations').delete().eq('user_id', USER.id); localStorage.removeItem(CV_AT); }
    };
    if (a === 'leave') {
      if (!(await tbDialog({ title: 'Вийти з групи «' + cur.name + '»?', text: leaveText(), ok: 'Вийти', cancel: 'Скасувати', danger: true }))) return;
      const { error } = await sb.from('tb_group_members').delete().eq('group_id', cur.id).eq('user_id', USER.id);
      if (error) { msg = fail(error); return draw(); }
      return left();
    }
    if (a === 'del') {
      if (!(await tbDialog({ title: 'Видалити групу «' + cur.name + '»?', text: 'Група зникне в усіх учасників, і код більше не діятиме. Повернути її не можна.', ok: 'Видалити', cancel: 'Скасувати', danger: true }))) return;
      const { data, error } = await sb.from('tb_groups').delete().eq('id', cur.id).select('id');
      if (error) { msg = fail(error); return draw(); }
      if (!data || !data.length) return tbDialog({ title: 'Не вдалося', text: 'Базу ще не оновлено: потрібно один раз запустити mutual.sql у Supabase.', ok: 'Зрозуміло' });
      tbxToast('Групу видалено', 2500); return left();
    }
  });
  const banned = () => tbDialog({ title: '🚫 Ти не можеш зайти в цю групу', text: 'Власник групи тебе заблокував. Якщо це помилка, напиши йому.', ok: 'Зрозуміло' });
  /* → true when the person is in the group now */
  async function joinCode(code) {
    const { data, error } = await sb.rpc('tb_join_group', { p_code: code, p_me: await cvMyName() });
    if (error) { msg = fail(error); draw(); return false; }
    if (data && data.banned) { await banned(); return false; }
    if (!data) { await tbDialog({ title: 'Групу не знайдено', text: 'Перевір код – 6 символів. Можливо, він змінився: попроси в друга нове запрошення.', ok: 'Добре' }); return false; }
    cur = { id: data.id }; fitted = -1; localStorage.setItem(CV_N, '1'); tbxToast('✓ Ти в групі «' + data.name + '»', 3000); return true;
  }
  /* came here from an invitation link: say which group it is and ask first (tb_group_peek, join-link.sql) */
  async function joinAsk(code) {
    const { data, error } = await sb.rpc('tb_group_peek', { p_code: code });
    if (error && !noTable(error)) { await tbDialog({ title: 'Не вдалося', text: isNetErr(error) ? 'Немає інтернету.' : error.message, ok: 'Зрозуміло' }); return false; }
    if (!error && !data) { await tbDialog({ title: 'Запрошення вже не діє', text: 'Групу видалено або її код змінився. Попроси в друга нове запрошення.', ok: 'Добре' }); return false; }
    if (data && data.banned) { await banned(); return false; }
    if (data && data.member) { cur = { id: data.id }; tbxToast('Ти вже в цій групі', 2500); return true; }
    const yes = await tbDialog({ title: data ? 'Долучитися до групи «' + data.name + '»?' : 'Долучитися до групи?', text: 'Учасники бачитимуть на карті, де ти, а ти бачитимеш їх. Вийти можна будь-коли.', ok: 'Долучитися', cancel: 'Ні, дякую', center: true });
    return yes ? joinCode(code) : false;
  }
  /* own WhatsApp number: only people from my groups can see it (tb_contacts) */
  async function waAsk() {
    let def = wa.get(USER.id) ? '+' + wa.get(USER.id) : '';
    if (!def) { try { const r = await readStatus(USER.id); def = ((r && r.state && r.state.phone) || '').trim(); } catch (e) {} }
    for (;;) {
      const d = tbDialog({ title: '💬 Твій WhatsApp', text: 'Друзі з твоїх груп зможуть одним натиском написати тобі. Номер бачать лише вони. Щоб прибрати номер, залиш поле порожнім.', input: def, placeholder: '+43 660 1234567', ok: 'Зберегти', cancel: 'Пізніше' });
      const f = [...document.querySelectorAll('.tbx-dlg input')].pop(); if (f) f.type = 'tel';
      const t = await d; if (t === null) return;
      const raw = t.trim(), n = raw.replace(/\(0\)/g, '').replace(/[^\d+]/g, '').replace(/^00/, '+');
      if (raw && !/^\+[1-9]\d{7,14}$/.test(n)) { def = raw; await tbDialog({ title: 'Перевір номер', text: 'Почни з + і коду країни, наприклад +43 660 1234567.', ok: 'Добре' }); continue; }
      const { error } = raw ? await sb.from('tb_contacts').upsert({ user_id: USER.id, phone: n.slice(1) }) : await sb.from('tb_contacts').delete().eq('user_id', USER.id);
      if (error) return tbDialog({ title: 'Не вдалося', text: isNetErr(error) ? 'Немає інтернету.' : error.message, ok: 'Зрозуміло' });
      tbxToast('✓ Збережено', 1500); return refresh(false);
    }
  }
  /* my name in all my groups, on the map and in friends' notifications */
  async function nickAsk() {
    const d = tbDialog({ title: "✏️ Твоє ім'я", text: 'Так тебе бачитимуть друзі в усіх твоїх групах.', input: (members.find((m) => m.user_id === USER.id) || {}).name || '', placeholder: 'Тарас', ok: 'Зберегти', cancel: 'Скасувати' });
    const f = [...document.querySelectorAll('.tbx-dlg input')].pop(); if (f) { f.type = 'text'; f.maxLength = 40; }
    const t = await d; if (t === null) return; const n = t.trim().slice(0, 40); if (!n) return;
    const { error } = await sb.from('tb_group_members').update({ name: n }).eq('user_id', USER.id);
    if (error) return tbDialog({ title: 'Не вдалося', text: isNetErr(error) ? 'Немає інтернету.' : error.message, ok: 'Зрозуміло' });
    localStorage.setItem(nickKey(), n); saveProfile({ nick: n }).catch(() => {}); await sb.from('tb_locations').update({ name: n }).eq('user_id', USER.id);
    tbxToast('✓ Збережено', 1500); return refresh(false);
  }
  async function waOnce() {
    if (!waOn || !groups.length || wa.get(USER.id) || !v.isConnected || localStorage.getItem('tb_wa_asked')) return;
    localStorage.setItem('tb_wa_asked', '1'); return waAsk();
  }
  /* asked once by itself, when there is a group; afterwards only the switch */
  async function offerBg() {
    if (!nbCap() || bgOn || !groups.length || cvHidden() || localStorage.getItem('tb_nb_asked')) return;
    localStorage.setItem('tb_nb_asked', '1'); bgOn = await nbAsk(); if (v.isConnected) draw();
  }
  /* a dialog with a few choices → the chosen value or null */
  async function pick(title, text, L) {
    let r = null;
    const d = tbDialog({ title, text, html: '<div style="display:flex;flex-direction:column;gap:8px;margin:0 0 4px">' + L.map((x, i) => '<button type="button" class="' + (x[2] || 'no') + '" data-pi="' + i + '" style="flex:none;width:100%">' + esc(x[1]) + '</button>').join('') + '</div>', ok: 'Скасувати', center: true });
    document.querySelectorAll('.tbx-dlg [data-pi]').forEach((x) => { x.onclick = () => { r = L[+x.getAttribute('data-pi')][0]; x.closest('.tbx-dlg').querySelector('button[data-r]').click(); }; });
    await d; return r;
  }
  async function kick(id) {
    const m = members.find((x) => x.user_id === id); if (!m) return;
    const r = await pick((m.name || '—') + ': прибрати з групи?', 'Прибраний зможе зайти знову з кодом. Заблокований не зможе, а код групи зміниться.', [['kick', 'Прибрати з групи'], ['ban', 'Прибрати й заблокувати', 'red']]); if (!r) return;
    const { error } = await sb.rpc('tb_kick', { p_group: cur.id, p_user: id, p_ban: r === 'ban' });
    if (error) return tbDialog({ title: 'Не вдалося', text: noTable(error) ? 'Базу ще не оновлено: потрібно один раз запустити mutual.sql у Supabase.' : isNetErr(error) ? 'Немає інтернету.' : error.message, ok: 'Зрозуміло' });
    if (sel === id) sel = null; await refresh(true); tbxToast(r === 'ban' ? '🚫 Заблоковано, код групи новий' : '✓ Прибрано з групи', 3000);
  }
  async function unban() {
    const id = await pick('Заблоковані', 'Натисни на людину, щоб розблокувати. Потім надішли їй новий код.', bans.map((x) => [x.user_id, x.name || '—'])); if (!id) return;
    const { error } = await sb.from('tb_bans').delete().eq('group_id', cur.id).eq('user_id', id);
    if (error) { msg = fail(error); return draw(); } await refresh(false); tbxToast('✓ Розблоковано', 2000);
  }
  /* the same rule as in owner.sql: the longest-standing member becomes the owner, an empty group is deleted */
  function leaveText() {
    const rest = members.filter((m) => m.user_id !== USER.id).sort((a, b) => String(a.joined_at || '').localeCompare(String(b.joined_at || '')) || a.user_id.localeCompare(b.user_id));
    if (!rest.length) return 'Ти тут останній, тому групу буде видалено.';
    return 'Ти більше не бачитимеш учасників, а вони – тебе.' + (cur.owner === USER.id ? '\n\nНовий власник групи' + ': ' + (rest[0].name || '—') : '');
  }
  async function copyCode() {
    let ok = true; try { await navigator.clipboard.writeText(cur.code); } catch (e) { ok = false; }
    if (ok) tbxToast('✓ Код скопійовано', 2000); else tbDialog({ title: 'Код групи', value: cur.code, ok: 'Готово' });
  }
  /* the code alone, or the whole invitation pasted: codes consist of 2-9, A-F, X, Y (convoy.sql) */
  const codeFrom = (t) => { const u = String(t).trim().toUpperCase(), all = u.match(/(?<![A-Z0-9])[2-9A-FXY]{6}(?![A-Z0-9])/g); return all ? all[all.length - 1] : u.replace(/[^A-Z0-9]/g, ''); };
  async function invite() {
    if (!cur || !cur.code) return;
    /* everything that leaves the app (invitations, status) is in English */
    const title = 'Group ' + cur.name + ' – TB Transport', text = 'Join the group “' + cur.name + '” in TB Transport, so we can see each other on the road:\n' + JOIN_URL + '#' + cur.code + '\n\nOr enter the code in the app: Account → 👥 Friends on the road → ＋\n`' + cur.code + '`';
    try { if (isNative()) { const { Share } = await import('@capacitor/share'); await Share.share({ title, text, dialogTitle: tr('Надіслати код') }); return; } if (navigator.share) { await navigator.share({ title, text }); return; } } catch (e) { if (e && /cancel/i.test(String(e.message || e))) return; }
    tbDialog({ title: 'Код групи «' + cur.name + '»', html: '<div class="cv-code" data-noi18n>' + esc(cur.code) + '</div>', text: 'Надішли цей код другові. Він вводить його в Кабінет → 👥 Свої на трасі → Ввести код.', ok: 'Готово', center: true });
    const big = document.querySelector('.tbx-dlg .cv-code'); if (big) { big.style.cursor = 'pointer'; big.onclick = copyCode; }
  }
  v.innerHTML = '<div class="card pk-empty">⏳ Завантажую…</div>';
  (async () => {
    try { await loadGroups(); } catch (e) { msg = fail(e); draw(); return; }
    if (inv) { await joinAsk(inv); if (!v.isConnected) return; try { await loadGroups(); } catch (e) { msg = fail(e); draw(); return; } }
    bgOn = await nbOn(); const bg = offerBg();
    if (groups.length && !cvHidden()) { try { me = await cvSend(true); } catch (e) { msg = 'Немає доступу до GPS – дозволь місцезнаходження для TB Transport, щоб інші тебе бачили.'; } }
    else { try { const c = await cvPos(); me = [c.latitude, c.longitude]; } catch (e) {} }
    await refresh(false); bg.then(waOnce).catch(() => {});
    timer = setInterval(() => { if (!v.isConnected) { clearInterval(timer); unlisten(); return; } if (!document.hidden) soft(); }, 2 * 6e4);
  })();
}
/* ---------------- invitation link: …/join.html#CODE → the app opens «Свої на трасі» and asks ----------------
   join.html opens tbtransport://join/CODE (AndroidManifest); without the app it continues in the browser.
   The code is written down first, so it survives signing in or a reload. */
const JOIN_URL = CFG.LINK_BASE_URL ? CFG.LINK_BASE_URL.replace(/\/$/, '') + '/join' : 'https://tarasbek.github.io/tbtransport/join.html', JOIN_KEY = 'tb_join';
const joinFrom = (u) => { const m = /(?:^tbtransport:\/\/join\/|\/join\.html#)([2-9A-FXY]{6})(?![A-Z0-9])/i.exec(String(u || '')); return m ? m[1].toUpperCase() : ''; };
let joinBusy = false;
window.tbJoinRun = async () => {
  if (!USER || PUBLIC || joinBusy || (TOP && TOP.tbCur !== PAGE)) return;
  let j = null; try { j = JSON.parse(localStorage.getItem(JOIN_KEY) || 'null'); localStorage.removeItem(JOIN_KEY); } catch (e) {}
  if (!j || !/^[2-9A-FXY]{6}$/.test(j.c) || Date.now() - j.t > 864e5) return;
  joinBusy = true;
  try {
    if (!document.querySelector('.tbx-cab')) { const t = document.querySelector('.tbx-tab'); if (t) t.click(); }
    for (let i = 0; i < 30 && !document.querySelector('.tbx-cab'); i++) await new Promise((r) => setTimeout(r, 100));
    const ov = document.querySelector('.tbx-cab'); if (ov) { cabHome(ov); convoyView(ov, j.c); }
  } finally { joinBusy = false; }
};
function joinListen() {
  if (!isNative()) return; const host = TOP || window; if (host.tbJoinOwner) return; host.tbJoinOwner = PAGE;
  const got = (u) => { const c = joinFrom(u); if (!c) return; localStorage.setItem(JOIN_KEY, JSON.stringify({ c, t: Date.now() })); const w = fbVisible(); (w.tbJoinRun || window.tbJoinRun)(); };
  import('@capacitor/app').then(async ({ App }) => {
    App.addListener('appUrlOpen', (e) => got(e && e.url));
    /* the link that started the app stays there after a reload: take it once */
    const l = await App.getLaunchUrl(); if (l && l.url && sessionStorage.getItem('tb_join_url') !== l.url) { sessionStorage.setItem('tb_join_url', l.url); got(l.url); }
  }).catch(() => {});
}
async function cvPreview(ov) {
  const el = ov.querySelector('#tbx-cv-s'); if (!el) return;
  try {
    const { data: mem, error } = await sb.from('tb_group_members').select('group_id').eq('user_id', USER.id); if (error) throw error;
    localStorage.setItem(CV_N, String((mem || []).length));
    if (!mem || !mem.length) { el.textContent = 'Хто з твоїх де зараз – на карті'; return; }
    const { data: all } = await sb.from('tb_group_members').select('user_id').in('group_id', mem.map((r) => r.group_id));
    const ids = [...new Set((all || []).map((r) => r.user_id))].filter((u) => u !== USER.id);
    const { data: L } = ids.length ? await sb.from('tb_locations').select('user_id,updated_at').in('user_id', ids) : { data: [] };
    const live = (L || []).filter((r) => Date.now() - new Date(r.updated_at) < 3 * 36e5).length;
    el.textContent = ids.length ? (live ? live + ' на зв’язку зараз' : 'Учасників: ' + ids.length) + (cvHidden() ? ' · тебе не видно' : '') : 'Поки в групі тільки ти – запроси друзів';
  } catch (e) {}
}

export { NB_LOAD, convoyView, cvAgo, cvCSS, cvKm, cvLeaflet, cvLoop, cvMyName, cvPos, cvPreview, joinListen, nbCall, nbCap, nbRuns, nbStart, nbStop };
