/* TB Transport – runs the Claude-artifact pages outside Claude.
   Replaces window.claude.use(...) with: Supabase (accounts, cloud data, files)
   and the TomTom Maps SDK (same GeoJSON answers the TomTom connector gives). */
import { createClient } from '@supabase/supabase-js';
import { CapacitorHttp } from '@capacitor/core';
import { TomTomConfig } from '@tomtom-org/maps-sdk/core';
import { calculateRoute, discoverPlaces, geocode } from '@tomtom-org/maps-sdk/services';

const CFG = window.TB_CONFIG || {};
const PAGE = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '') || 'index';
const QS = new URLSearchParams(location.search);
const PUBLIC_UID = QS.get('u');
const sb = createClient(CFG.SUPABASE_URL || 'https://invalid.supabase.co', CFG.SUPABASE_ANON_KEY || 'missing', {
  auth: { persistSession: true, autoRefreshToken: true, storage: window.localStorage, detectSessionInUrl: false }
});
if (CFG.TOMTOM_KEY) TomTomConfig.instance.put({ apiKey: CFG.TOMTOM_KEY });

let USER = null;          // signed-in Supabase user
let PUBLIC = false;       // logist view of someone's status page, no sign-in
let readyResolve;
const READY = new Promise((r) => (readyResolve = r));

/* ---------------- small UI helpers (same look as the pages) ---------------- */
const CSS = `
.tbx-ov{position:fixed;inset:0;z-index:9999;background:#f3f1ec;display:flex;align-items:flex-start;justify-content:center;overflow:auto;font-family:Manrope,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1c1d1f}
.tbx-box{width:100%;max-width:420px;margin:48px 16px;background:rgba(255,255,255,.9);border:1px solid #e6e2da;border-radius:18px;padding:22px}
.tbx-box h1{font-size:20px;margin:0 0 4px;font-weight:800}.tbx-box p{color:#6b6e73;font-size:14px;margin:0 0 14px;line-height:1.45}
.tbx-box label{display:block;font-size:13px;font-weight:700;color:#6b6e73;margin:12px 0 6px}
.tbx-box input{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:11px 12px;border:1px solid #e6e2da;border-radius:12px;background:#fff}
.tbx-btn{display:block;width:100%;margin-top:16px;font:inherit;font-weight:800;font-size:15px;padding:12px;border-radius:14px;border:0;cursor:pointer;background:#1c1d1f;color:#fff}
.tbx-link{background:none;border:0;color:#1d4f9c;font:inherit;font-weight:700;font-size:14px;margin-top:12px;cursor:pointer;padding:0}
.tbx-msg{min-height:20px;margin-top:10px;font-size:14px;font-weight:700;color:#b87300}
.tbx-fab{position:fixed;bottom:96px;right:12px;opacity:.9;z-index:9000;border:1px solid #e6e2da;background:#fff;border-radius:999px;width:42px;height:42px;font-size:19px;cursor:pointer;box-shadow:0 2px 8px rgba(0,0,0,.08)}
.tbx-menu{position:fixed;bottom:146px;right:12px;z-index:9001;background:#fff;border:1px solid #e6e2da;border-radius:14px;box-shadow:0 8px 24px rgba(0,0,0,.12);padding:8px;min-width:230px;font-family:Manrope,system-ui,sans-serif}
.tbx-menu div{padding:8px 10px;font-size:13px;color:#6b6e73;word-break:break-all}.tbx-menu button{display:block;width:100%;text-align:left;background:none;border:0;font:inherit;font-weight:700;font-size:14px;padding:10px;border-radius:10px;cursor:pointer;color:#1c1d1f}
.tbx-menu button:hover{background:#f3f1ec}`;
function addCss() { const s = document.createElement('style'); s.textContent = CSS; document.head.appendChild(s); }
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function configMissing() {
  return !CFG.SUPABASE_URL || !CFG.SUPABASE_ANON_KEY;
}

function loginScreen() {
  return new Promise((resolve) => {
    const ov = document.createElement('div'); ov.className = 'tbx-ov';
    let mode = 'in';
    const draw = (msg) => {
      ov.innerHTML = `<div class="tbx-box"><h1>🚐 TB Transport</h1>
        <p>${mode === 'in' ? 'Увійди у свій акаунт. Дані зберігаються в хмарі – на будь-якому телефоні все те саме.' : 'Створи акаунт – у тебе будуть свої поїздки, витрати, маршрути й сторінка статусу.'}</p>
        ${configMissing() ? '<p style="color:#c93c3c;font-weight:700">Додаток ще не налаштований: у www/config.js немає даних Supabase.</p>' : ''}
        <label>E-mail</label><input id="tbx-e" type="email" autocomplete="email" inputmode="email">
        <label>Пароль</label><input id="tbx-p" type="password" autocomplete="${mode === 'in' ? 'current-password' : 'new-password'}">
        <button class="tbx-btn" id="tbx-go">${mode === 'in' ? 'Увійти' : 'Створити акаунт'}</button>
        <button class="tbx-link" id="tbx-sw">${mode === 'in' ? 'Немає акаунта? Зареєструватися' : 'Вже є акаунт? Увійти'}</button>
        ${mode === 'in' ? '<br><button class="tbx-link" id="tbx-fg">Забув пароль</button>' : ''}
        <div class="tbx-msg" id="tbx-m">${esc(msg || '')}</div></div>`;
      const m = ov.querySelector('#tbx-m');
      ov.querySelector('#tbx-sw').onclick = () => { mode = mode === 'in' ? 'up' : 'in'; draw(); };
      const fg = ov.querySelector('#tbx-fg');
      if (fg) fg.onclick = async () => {
        const e = ov.querySelector('#tbx-e').value.trim(); if (!e) { m.textContent = 'Впиши e-mail.'; return; }
        const { error } = await sb.auth.resetPasswordForEmail(e);
        m.textContent = error ? 'Не вдалося: ' + error.message : 'Лист для зміни пароля надіслано.';
      };
      ov.querySelector('#tbx-go').onclick = async () => {
        const e = ov.querySelector('#tbx-e').value.trim(), p = ov.querySelector('#tbx-p').value;
        if (!e || !p) { m.textContent = 'Впиши e-mail і пароль.'; return; }
        if (mode === 'up' && p.length < 6) { m.textContent = 'Пароль – щонайменше 6 символів.'; return; }
        m.textContent = '⏳ …';
        const r = mode === 'in' ? await sb.auth.signInWithPassword({ email: e, password: p }) : await sb.auth.signUp({ email: e, password: p });
        if (r.error) { m.textContent = r.error.message === 'Invalid login credentials' ? 'Невірний e-mail або пароль.' : 'Помилка: ' + r.error.message; return; }
        if (!r.data.session) { m.textContent = 'Акаунт створено. Підтверди e-mail з листа, потім увійди.'; mode = 'in'; return; }
        ov.remove(); resolve(r.data.session.user);
      };
    };
    draw(); document.body.appendChild(ov);
  });
}

function accountButton() {
  if (PUBLIC || !USER) return;
  const b = document.createElement('button'); b.className = 'tbx-fab'; b.textContent = '👤'; b.title = 'Акаунт';
  b.onclick = () => {
    const old = document.querySelector('.tbx-menu'); if (old) { old.remove(); return; }
    const mn = document.createElement('div'); mn.className = 'tbx-menu';
    mn.innerHTML = `<div>${esc(USER.email)}</div>
      ${window.TB_PUBLIC_URL ? '<button data-a="pub">🔗 Скопіювати посилання для логістів</button>' : ''}
      <button data-a="sheet">📊 Моя Google-таблиця (посилання)</button>
      <button data-a="imp">📥 Імпорт даних з Claude (файл)</button>
      <button data-a="out">🚪 Вийти</button>`;
    mn.onclick = async (ev) => {
      const a = ev.target.getAttribute('data-a'); if (!a) return; mn.remove();
      if (a === 'out') { await sb.auth.signOut(); location.reload(); }
      if (a === 'pub') { try { await navigator.clipboard.writeText(window.TB_PUBLIC_URL); alert('Скопійовано:\n' + window.TB_PUBLIC_URL); } catch (e) { prompt('Посилання:', window.TB_PUBLIC_URL); } }
      if (a === 'sheet') { const v = prompt('Посилання на твою Google-таблицю (для кнопки «📊 Google-таблиця»):', window.TB_SHEET_URL || ''); if (v != null) { await saveProfile({ sheetUrl: v.trim() }); location.reload(); } }
      if (a === 'imp') importFile();
    };
    document.body.appendChild(mn);
  };
  document.body.appendChild(b);
}

/* ---------------- profile (per-user settings outside the pages) ---------------- */
let PROFILE = {};
async function loadProfile() {
  const { data } = await sb.from('docs').select('data').eq('ns', '_profile').eq('id', 'me').maybeSingle();
  PROFILE = (data && data.data) || {};
  window.TB_SHEET_URL = PROFILE.sheetUrl || '';
}
async function saveProfile(patch) {
  PROFILE = Object.assign({}, PROFILE, patch);
  await sb.from('docs').upsert({ user_id: USER.id, ns: '_profile', id: 'me', data: PROFILE });
}

/* ---------------- db: the pages' Firestore-like collection API ---------------- */
function makeDb() {
  function collection() {
    const ns = PAGE;
    const listeners = new Set();
    let channel = null, timer = null;
    async function fetchAll() {
      const out = []; let from = 0;
      for (;;) {
        const { data, error } = await sb.from('docs').select('id,data').eq('ns', ns).range(from, from + 999);
        if (error) throw { code: error.code || error.message };
        out.push(...data); if (data.length < 1000) break; from += 1000;
      }
      return out;
    }
    async function emit() {
      let rows;
      try { rows = await fetchAll(); } catch (e) { listeners.forEach((l) => l.err && l.err(e)); return; }
      const snap = { docs: rows.map((r) => ({ id: r.id, exists: true, data: () => r.data })), size: rows.length, empty: !rows.length };
      listeners.forEach((l) => { try { l.cb(snap); } catch (e) { console.error(e); } });
    }
    const later = () => { clearTimeout(timer); timer = setTimeout(emit, 250); };
    function doc(id) {
      id = id || ('d' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
      return {
        id,
        async get() { const { data } = await sb.from('docs').select('data').eq('ns', ns).eq('id', id).maybeSingle(); return { id, exists: !!data, data: () => (data ? data.data : undefined) }; },
        async set(obj, opt) {
          let d = obj;
          if (opt && opt.merge) { const cur = await this.get(); d = Object.assign({}, cur.data() || {}, obj); }
          const { error } = await sb.from('docs').upsert({ user_id: USER.id, ns, id, data: JSON.parse(JSON.stringify(d)), updated_at: new Date().toISOString() });
          if (error) throw { code: error.message }; later();
        },
        async update(patch) {
          const cur = await this.get(); if (!cur.exists) throw { code: 'not_found' };
          const d = Object.assign({}, cur.data());
          Object.keys(patch).forEach((k) => {
            if (k.indexOf('.') < 0) { d[k] = patch[k]; return; }
            const ps = k.split('.'); let o = d; for (let i = 0; i < ps.length - 1; i++) { o[ps[i]] = Object.assign({}, o[ps[i]] || {}); o = o[ps[i]]; } o[ps[ps.length - 1]] = patch[k];
          });
          const { error } = await sb.from('docs').update({ data: JSON.parse(JSON.stringify(d)), updated_at: new Date().toISOString() }).eq('ns', ns).eq('id', id).eq('user_id', USER.id);
          if (error) throw { code: error.message }; later();
        },
        async delete() { const { error } = await sb.from('docs').delete().eq('ns', ns).eq('id', id).eq('user_id', USER.id); if (error) throw { code: error.message }; later(); }
      };
    }
    return {
      doc,
      async add(obj) { const d = doc(); await d.set(obj); return d; },
      async get() { const rows = await fetchAll(); return { docs: rows.map((r) => ({ id: r.id, exists: true, data: () => r.data })), size: rows.length, empty: !rows.length }; },
      onSnapshot(cb, err) {
        const l = { cb, err }; listeners.add(l); emit();
        if (!channel) {
          channel = sb.channel('docs-' + ns + '-' + Math.random().toString(36).slice(2))
            .on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: 'user_id=eq.' + USER.id }, later)
            .subscribe();
          document.addEventListener('visibilitychange', () => { if (!document.hidden) later(); });
        }
        return () => { listeners.delete(l); };
      }
    };
  }
  return { collection };
}

/* ---------------- TomTom: same arguments and answers as the TomTom connector ---------------- */
const split = (v) => (v ? String(v).split(',').map((x) => x.trim()).filter(Boolean) : undefined);
function geoBias(a) {
  if (!a.position) return undefined;
  return a.radius === undefined ? { position: a.position } : { position: a.position, radiusMeters: a.radius };
}
function ttError(e) {
  const c = e && (e.code || (e.response && e.response.status));
  if (c === 'ABORTED') return { code: 'timeout' };
  if (c === 'INVALID_CREDENTIALS' || c === 403 || c === 401) return { code: 'tt_key' };
  if (c === 'RATE_LIMITED' || c === 429) return { code: 'busy' };
  return { code: (e && (e.code || e.message)) || 'tomtom_error' };
}
async function tomtom(tool, a) {
  if (!CFG.TOMTOM_KEY) throw { code: 'tt_key' };
  a = a || {};
  try {
    if (tool === 'tomtom-routing') {
      const p = { locations: a.locations };
      const cm = {}; if (a.routeType) cm.routeType = a.routeType; if (a.traffic) cm.traffic = a.traffic; if (a.avoid && a.avoid.length) cm.avoid = a.avoid;
      if (Object.keys(cm).length) p.costModel = cm;
      if (a.maxAlternatives !== undefined) p.maxAlternatives = a.maxAlternatives;
      if (a.sectionType && a.sectionType.length) p.sectionTypes = a.sectionType;
      if (a.departAt) p.when = { option: 'departAt', date: new Date(a.departAt) };
      const r = await calculateRoute(p);
      if (a.response_detail === 'geometry') {
        r.geometry = { type: 'FeatureCollection', features: (r.features || []).map((f, i) => ({ type: 'Feature', geometry: f.geometry, properties: { index: i } })) };
      }
      return r;
    }
    if (tool === 'tomtom-fuzzy-search') {
      const p = { query: a.query, limit: a.limit || 10 };
      if (a.language) p.language = a.language;
      const f = {}; const idx = split(a.idxSet); if (idx) f.indexes = idx; if (a.countries && a.countries.length) f.countries = a.countries;
      if (a.poiCategories && a.poiCategories.length) f.poiCategories = a.poiCategories;
      if (Object.keys(f).length) p.filters = f;
      const gb = geoBias(a); if (gb) p.geoBias = gb;
      if (a.typeahead !== undefined) p.typeahead = a.typeahead;
      return await discoverPlaces(p);
    }
    if (tool === 'tomtom-geocode') {
      const p = { query: a.query, limit: a.limit || 10 };
      if (a.language) p.language = a.language;
      if (a.countries && a.countries.length) p.filters = { countries: a.countries };
      const gb = geoBias(a); if (gb) p.geoBias = gb;
      return await geocode(p);
    }
    if (tool === 'tomtom-nearby') {
      const f = {}; if (a.poiCategories && a.poiCategories.length) f.poiCategories = a.poiCategories; if (a.countries && a.countries.length) f.countries = a.countries;
      return await discoverPlaces({ query: '*', geoBias: { position: a.position, radiusMeters: a.radius || 1000 }, limit: a.limit || 20, filters: f });
    }
  } catch (e) { console.warn('TomTom', tool, e); throw ttError(e); }
  throw { code: 'not_in_manifest' };
}
/* Google Apps Script web app (what the pages sent through Zapier) – a plain GET */
async function webhookGet(url, data) {
  const qs = Object.keys(data || {}).map((k) => k + '=' + encodeURIComponent(data[k] == null ? '' : data[k])).join('&');
  const full = url + (qs ? '?' + qs : '');
  if (isNative()) { const r = await CapacitorHttp.get({ url: full, responseType: 'text' }); return { payload: typeof r.data === 'string' ? r.data : JSON.stringify(r.data) }; }
  const r = await fetch(full, { redirect: 'follow' });
  return { payload: await r.text() };
}
const mcp = {
  async callTool(server, tool, args) {
    if (server === 'TomTom Maps') return tomtom(tool, args);
    if (server === 'Zapier' && tool === 'execute_zapier_write_action' && args && args.params) return webhookGet(args.params.url, args.params.data);
    throw { code: 'server_not_connected' };
  }
};

/* ---------------- files ---------------- */
const isNative = () => !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
const downloads = {
  async save({ filename, data }) {
    if (isNative()) {
      const { Filesystem, Directory, Encoding } = await import('@capacitor/filesystem');
      const { Share } = await import('@capacitor/share');
      const w = await Filesystem.writeFile({ path: filename, data: String(data), directory: Directory.Cache, encoding: Encoding.UTF8 });
      await Share.share({ title: filename, files: [w.uri] });
      return;
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data], { type: 'text/csv;charset=utf-8' })); a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  }
};
const assets = {
  async upload(blob, opt) {
    const id = 'a' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7), type = (opt && opt.type) || blob.type || 'application/octet-stream';
    const { error } = await sb.storage.from('assets').upload(USER.id + '/' + id, blob, { contentType: type });
    if (error) throw { code: error.message };
    return { id, contentType: type };
  },
  async delete(id) { await sb.storage.from('assets').remove([USER.id + '/' + id]); },
  async url(id) { const { data } = await sb.storage.from('assets').createSignedUrl(USER.id + '/' + id, 3600); return data && data.signedUrl; }
};

/* ---------------- status page: the page's own HTML used to be its database ---------------- */
const STATE_RE = /<script id="state" type="application\/json">([\s\S]*?)<\/script>/;
const artifact = {
  async publish(html) {
    const m = STATE_RE.exec(html); if (!m) throw { code: 'no_state' };
    const state = JSON.parse(m[1]);
    const { error } = await sb.from('status').upsert({ user_id: USER.id, state, updated_at: new Date().toISOString() });
    if (error) throw { code: error.message };
  }
};
const BLANK_STATUS = { name: '', company: '', status: 'free', currentLocation: '', freeCity: '', freeFrom: '', note: '', liveUrl: '', plan: [],
  vehicle: { model: '', payload: '', length: '', width: '', height: '', between: '', volume: '', pallets: '', rearW: '', rearH: '', sideW: '', sideH: '', sill: '', equipment: '' },
  phone: '', updated: '', firm: { name: '', addr: '', uid: '', cmr: '', other: '' }, photos: [], departDate: '', departTime: '', freeTime: '', addl: '', addlCap: '', speaks: [], days: {}, routes: {} };
async function bootStatus(uid) {
  const { data } = await sb.from('status').select('state').eq('user_id', uid).maybeSingle();
  const state = (data && data.state) || Object.assign(JSON.parse(JSON.stringify(BLANK_STATUS)), { updated: new Date().toISOString() });
  if (!data && USER && uid === USER.id && USER.email) { /* nothing yet: start from an empty page */ }
  document.getElementById('state').textContent = JSON.stringify(state).replace(/</g, '\\u003c');
  const src = document.getElementById('app').textContent;
  const s = document.createElement('script'); s.textContent = src; document.body.appendChild(s);
}

/* ---------------- import of the data exported from Claude ---------------- */
function importFile() {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'application/json,.json';
  inp.onchange = async () => {
    const f = inp.files[0]; if (!f) return;
    try {
      const j = JSON.parse(await f.text()); let n = 0;
      for (const ns of ['fahrtenbuch', 'ausgaben', 'planer']) {
        const list = j[ns] || [];
        for (let i = 0; i < list.length; i += 200) {
          const rows = list.slice(i, i + 200).map((d) => ({ user_id: USER.id, ns, id: d.id, data: d.data }));
          const { error } = await sb.from('docs').upsert(rows); if (error) throw error; n += rows.length;
        }
      }
      if (j.status) { const { error } = await sb.from('status').upsert({ user_id: USER.id, state: j.status }); if (error) throw error; n++; }
      if (j.sheetUrl) await saveProfile({ sheetUrl: j.sheetUrl });
      alert('Імпортовано записів: ' + n); location.reload();
    } catch (e) { alert('Не вдалося імпортувати: ' + (e.message || e)); }
  };
  inp.click();
}

/* ---------------- window.claude ---------------- */
window.claude = {
  async use(name) {
    await READY;
    if (name === 'user') return { id: async () => (PUBLIC ? null : USER && USER.id), isOwner: () => !PUBLIC && !!USER, canEdit: () => !PUBLIC && !!USER };
    if (PUBLIC) return name === 'mcp' ? mcp : null;
    if (name === 'db') return makeDb();
    if (name === 'mcp') return mcp;
    if (name === 'downloads') return downloads;
    if (name === 'assets') return assets;
    if (name === 'artifact') return PAGE === 'status' ? artifact : null;
    return null;
  }
};

/* ---------------- start ---------------- */
async function start() {
  addCss();
  const { data } = await sb.auth.getSession();
  USER = data && data.session ? data.session.user : null;
  if (PAGE === 'status' && PUBLIC_UID && (!USER || USER.id !== PUBLIC_UID)) PUBLIC = true;
  if (!PUBLIC && !USER) USER = await loginScreen();
  if (USER && !PUBLIC) {
    const base = CFG.PUBLIC_BASE_URL || (!isNative() && /github\.io$/.test(location.hostname) ? location.origin + location.pathname.replace(/\/[^/]*$/, '') : '');
    window.TB_PUBLIC_URL = base ? base.replace(/\/$/, '') + '/status.html?u=' + USER.id : '';
    try { await loadProfile(); } catch (e) {}
  } else window.TB_PUBLIC_URL = location.href.split('#')[0];
  sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') location.reload(); });
  readyResolve();
  if (PAGE === 'status') await bootStatus(PUBLIC ? PUBLIC_UID : USER.id);
  accountButton();
}
/* Android back button: go back a page, exit on the first one */
if (isNative()) import('@capacitor/app').then(({ App }) => App.addListener('backButton', ({ canGoBack }) => { if (canGoBack) history.back(); else App.exitApp(); })).catch(() => {});
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
