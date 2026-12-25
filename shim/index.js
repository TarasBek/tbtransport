/* TB Transport – runs the Claude-artifact pages outside Claude.
   Replaces window.claude.use(...) with: Supabase (accounts, cloud data, files)
   and the TomTom Maps SDK (same GeoJSON answers the TomTom connector gives). */
import { createClient } from '@supabase/supabase-js';
import { CapacitorHttp } from '@capacitor/core';
import { reportFile } from './report.js';
import { parseReceipt } from './receipt.js';
import { makeDrive, isDrive } from './drive.js';
import { makeMarket, MK_CSS } from './market.js';

const CFG = window.TB_CONFIG || {};
const PAGE = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '') || 'index';
const QS = new URLSearchParams(location.search);
const PUBLIC_UID = QS.get('u');
const PUBLIC_TOKEN = QS.get('s');   /* new-style logist link: a code that can be replaced (old links then stop) */
const PUBLIC_LINK = !!(PUBLIC_UID || PUBLIC_TOKEN);
/* ---------------- 🌐 languages: the pages are written in Ukrainian; for other languages every visible
   text is swapped from a dictionary (www/i18n/<lang>.json) as it appears. Default: English. ---------------- */
const LANGS = [['en', 'English'], ['de', 'Deutsch'], ['fr', 'Français'], ['pl', 'Polski'], ['es', 'Español'], ['cs', 'Čeština'], ['sk', 'Slovenčina'], ['uk', 'Українська']];
const LANG_KEY = 'tb_lang';
const I18N_VER = 'b00700e8'; /* hash of www/i18n/*.json – the phone refetches the dictionary when it changes */
const LANG = (() => { let l = null; try { l = localStorage.getItem(LANG_KEY); } catch (e) {} return LANGS.some((x) => x[0] === l) ? l : 'en'; })();
const LOCALE = { en: 'en-GB', de: 'de-AT', fr: 'fr-FR', pl: 'pl-PL', es: 'es-ES', cs: 'cs-CZ', sk: 'sk-SK', uk: 'uk-UA' }[LANG];
const I18N_ON = LANG !== 'uk' && !(PAGE === 'status' && PUBLIC_LINK);
const CYRX = /[А-ЯҐЄІЇа-яґєії]/;
let DICT = null, I18N_RX = null, I18N_RX1 = null, I18N_OBS = null;
const i18nCore = (t) => t.match(/^([^\p{L}\d«"(„]*)([\s\S]*?)([^\p{L}\d.!?…)»"%]*)$/u);
function tr(s) {
  if (!DICT || !s || !CYRX.test(s)) return s;
  const m = i18nCore(s);
  if (m && DICT[m[2]] !== undefined) return m[1] + DICT[m[2]] + m[3];
  let r = I18N_RX ? s.replace(I18N_RX, (all, pre, k) => pre + (DICT[k] !== undefined ? DICT[k] : k)) : s;
  if (I18N_RX1 && CYRX.test(r)) r = r.replace(I18N_RX1, (all, pre, k) => pre + (DICT[k] !== undefined ? DICT[k] : k));
  /* units and a few words that sit next to numbers */
  r = r.replace(/(\d)\s?км(?![\p{L}])/gu, '$1 km').replace(/(^|[^\p{L}])км(?![\p{L}])/gu, '$1km').replace(/(\d)\s?л(?![\p{L}])/gu, '$1 l').replace(/\/л(?![\p{L}])/gu, '/l')
    .replace(/(\d)\s?хв(?![\p{L}])/gu, '$1 ' + (DICT['хв'] || 'min')).replace(/(\d)\s?год(?![\p{L}])/gu, '$1 ' + (DICT['год'] || 'h'))
    .replace(/(\d)\s?шт\.?(?![\p{L}])/gu, '$1 ' + (DICT['шт.'] || 'pcs')).replace(/(\d)\s?дн\.?(?![\p{L}])/gu, '$1 ' + (DICT['дн.'] || 'd.')).replace(/(^|[^\p{L}])ще(?=\s\d)/gu, '$1' + (DICT['ще'] || '+'));
  /* two single words side by side («оновлено щойно»): fine when every word left is ours, so it is not something a person typed */
  const left = r.match(/[А-ЯҐЄІЇа-яґєії’']+/g); if (left && left.every((w) => DICT[w] !== undefined)) r = r.replace(/[А-ЯҐЄІЇа-яґєії’']+/g, (w) => DICT[w]);
  return r;
}
window.tbTr = tr;
const I18N_SKIP = { SCRIPT: 1, STYLE: 1, TEXTAREA: 1, NOSCRIPT: 1, CODE: 1 };
const I18N_ATTR = ['placeholder', 'title', 'aria-label', 'alt'];
function i18nEl(el) {
  if (el.nodeType !== 1 || (I18N_SKIP[el.tagName] && el.tagName !== 'TEXTAREA') || el.closest('[data-noi18n],[contenteditable="true"]')) return;
  for (const a of I18N_ATTR) { const v = el.getAttribute(a); if (v && CYRX.test(v)) { const n = tr(v); if (n !== v) el.setAttribute(a, n); } }
  if (el.tagName === 'INPUT' && /^(button|submit)$/i.test(el.type) && CYRX.test(el.value)) el.value = tr(el.value);
}
function i18nText(n) {
  const p = n.parentNode; if (!p || p.nodeType !== 1 || I18N_SKIP[p.tagName] || (p.closest && p.closest('[data-noi18n],[contenteditable="true"]'))) return;
  const v = n.nodeValue; if (!v || !CYRX.test(v)) return; const t = tr(v); if (t !== v) n.nodeValue = t;
}
function i18nTree(root) {
  if (!root) return;
  if (root.nodeType === 3) return i18nText(root);
  if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return;
  if (root.nodeType === 1) { if (I18N_SKIP[root.tagName]) { if (root.tagName === 'TEXTAREA') i18nEl(root); return; } i18nEl(root); }
  const w = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, null);
  let n; while ((n = w.nextNode())) { if (n.nodeType === 3) i18nText(n); else i18nEl(n); }
}
function i18nApply() {
  if (document.title && CYRX.test(document.title)) document.title = tr(document.title);
  i18nTree(document.documentElement);
  if (I18N_OBS) return;
  I18N_OBS = new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'characterData') i18nText(m.target);
      else if (m.type === 'attributes') i18nEl(m.target);
      else m.addedNodes.forEach(i18nTree);
    }
  });
  I18N_OBS.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: I18N_ATTR });
}
function i18nPatchLocale() {
  const map = (l) => (typeof l === 'string' && /^uk/i.test(l) ? LOCALE : l);
  ['toLocaleDateString', 'toLocaleString', 'toLocaleTimeString'].forEach((fn) => { const o = Date.prototype[fn]; Date.prototype[fn] = function (l, opt) { return o.call(this, map(l), opt); }; });
  const n = Number.prototype.toLocaleString; Number.prototype.toLocaleString = function (l, opt) { return n.call(this, map(l), opt); };
  const D = Intl.DateTimeFormat; Intl.DateTimeFormat = function (l, opt) { return new D(map(l), opt); }; Intl.DateTimeFormat.prototype = D.prototype; Intl.DateTimeFormat.supportedLocalesOf = D.supportedLocalesOf;
  const N = Intl.NumberFormat; Intl.NumberFormat = function (l, opt) { return new N(map(l), opt); }; Intl.NumberFormat.prototype = N.prototype; Intl.NumberFormat.supportedLocalesOf = N.supportedLocalesOf;
  const R = Intl.RelativeTimeFormat; if (R) { Intl.RelativeTimeFormat = function (l, opt) { return new R(map(l), opt); }; Intl.RelativeTimeFormat.prototype = R.prototype; Intl.RelativeTimeFormat.supportedLocalesOf = R.supportedLocalesOf; }
}
function i18nSetDict(d) {
  DICT = d;
  /* inside longer text only phrases (2+ words) are swapped – single words only when they are the whole text,
     so names and notes people typed stay as they are */
  const keys = Object.keys(d).filter((k) => /\s/.test(k.trim()) && k.length >= 4).sort((a, b) => b.length - a.length);
  const e = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  try { I18N_RX = new RegExp('(^|[^\\p{L}])(' + keys.map(e).join('|') + ')(?=$|[^\\p{L}])', 'gu'); } catch (err) { I18N_RX = null; }
  /* single words: only where an app label stands next to a number, a separator or the end – not in the middle of a sentence someone typed */
  const one = Object.keys(d).filter((k) => !/\s/.test(k.trim()) && k.length >= 2 && CYRX.test(k)).sort((a, b) => b.length - a.length);
  try { I18N_RX1 = new RegExp('(^|[^\\p{L}])(' + one.map(e).join('|') + ')(?=\\s?(?:[\\d:·,€()%/–-]|$))', 'gu'); } catch (err) { I18N_RX1 = null; }
}
const I18N_READY = (() => {
  try { document.documentElement.lang = LANG; } catch (e) {}
  if (!I18N_ON) return Promise.resolve();
  i18nPatchLocale();
  const hide = document.createElement('style'); hide.id = 'tbx-i18n-hide'; hide.textContent = 'body{visibility:hidden!important}';
  (document.head || document.documentElement).appendChild(hide);
  const show = () => { const h = document.getElementById('tbx-i18n-hide'); if (h) h.remove(); };
  setTimeout(show, 2500);
  const v = I18N_VER;
  const ck = 'tb_i18n_' + LANG;
  let cached = null; try { const c = JSON.parse(localStorage.getItem(ck) || 'null'); if (c && c.v === v) cached = c.d; } catch (e) {}
  const go = (d) => { i18nSetDict(d); const run = () => { i18nApply(); show(); }; if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', run); else run(); };
  if (cached) { go(cached); return Promise.resolve(); }
  return fetch('i18n/' + LANG + '.json' + (v ? '?v=' + v : '')).then((r) => (r.ok ? r.json() : null)).then((d) => {
    if (!d) { show(); return; }
    try { localStorage.setItem(ck, JSON.stringify({ v, d })); } catch (e) {}
    go(d);
  }).catch(show);
})();
function setLang(l) {
  try { localStorage.setItem(LANG_KEY, l); } catch (e) {}
  try { if (typeof USER !== 'undefined' && USER) saveProfile({ lang: l }).catch(() => {}); } catch (e) {}
  setTimeout(() => reloadAll(), 300);
}
const langSelect = (id) => `<select id="${id}" data-noi18n aria-label="Language">${LANGS.map((x) => `<option value="${x[0]}"${x[0] === LANG ? ' selected' : ''}>${x[1]}</option>`).join('')}</select>`;
const sb = createClient(CFG.SUPABASE_URL || 'https://invalid.supabase.co', CFG.SUPABASE_ANON_KEY || 'missing', {
  auth: { persistSession: true, autoRefreshToken: true, storage: window.localStorage, detectSessionInUrl: false },
  global: { fetch: (...a) => window.fetch(...a) }   /* goes through the loader below */
});
/* PDF documents (transport order, invoice): jsPDF and the font are loaded on first use from pdf.js */
let PDFP = null;
function pdfLib() {
  return PDFP || (PDFP = new Promise((res, rej) => {
    if (window.TBPDF) return res(window.TBPDF);
    const v = (() => { try { return new URL(document.querySelector('script[src*="shim.js"]').src).searchParams.get('v') || ''; } catch (e) { return ''; } })();
    const s = document.createElement('script'); s.src = 'pdf.js' + (v ? '?v=' + v : ''); s.onload = () => (window.TBPDF ? res(window.TBPDF) : (PDFP = null, rej(new Error('pdf_missing')))); s.onerror = () => { PDFP = null; rej(new Error('pdf_load')); };
    document.head.appendChild(s);
  }));
}
/* the TomTom SDK (fallback only) is loaded on first use from tomtom-sdk.js */
let SDKP = null;
function tomtomSdk() {
  return SDKP || (SDKP = new Promise((res, rej) => {
    const ready = () => { const k = window.TBTomTomSDK; if (!k) { SDKP = null; return rej(new Error('sdk_missing')); } if (CFG.TOMTOM_KEY) k.TomTomConfig.instance.put({ apiKey: CFG.TOMTOM_KEY }); res(k); };
    if (window.TBTomTomSDK) return ready();
    const v = (() => { try { return new URL(document.querySelector('script[src*="shim.js"]').src).searchParams.get('v') || ''; } catch (e) { return ''; } })();
    const s = document.createElement('script'); s.src = 'tomtom-sdk.js' + (v ? '?v=' + v : ''); s.onload = ready; s.onerror = () => { SDKP = null; rej(new Error('sdk_load')); };
    document.head.appendChild(s);
  }));
}

/* The list of places (1.3 MB) is one shared file now instead of a copy inside two pages.
   Its address carries a content hash, so the phone keeps it cached until the list really changes. */
let PLACES_TXT = null;
const PLACES_P = (() => {
  const el = () => document.getElementById('places');
  const go = () => { const e = el(), src = e && e.getAttribute('data-src'); if (!src || e.textContent) return Promise.resolve(null);
    return fetch(src).then((r) => (r.ok ? r.text() : null)).catch(() => null).then((t) => { PLACES_TXT = t; const x = el(); if (t && x && !x.textContent) x.textContent = t; return t; }); };
  return document.readyState === 'loading' ? new Promise((res) => document.addEventListener('DOMContentLoaded', () => res(go()))) : go();
})();
const placesReady = () => Promise.race([PLACES_P, new Promise((r) => setTimeout(r, 8000))]);

/* Running inside the app shell (index.html)? Then the four pages live side by side in frames. */
const TOP = (() => { try { return window.parent !== window && window.parent.TB_SHELL ? window.parent : null; } catch (e) { return null; } })();
const reloadAll = () => (TOP || window).location.reload();
const PAGES = ['status', 'fahrtenbuch', 'ausgaben', 'planer', 'loads'];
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
.tbx-role{display:grid;grid-template-columns:1fr 1fr;gap:8px}.tbx-role button{font:inherit;font-weight:800;font-size:15px;min-height:48px;border-radius:12px;border:2px solid #e6e2da;background:#fff;color:#6b6e73;cursor:pointer}.tbx-role button.on{border-color:#1c1d1f;color:#1c1d1f;background:#f3f1ec}
.tbx-g{display:flex;align-items:center;justify-content:center;gap:10px;width:100%;margin-top:14px;font:inherit;font-weight:800;font-size:15px;padding:12px;border-radius:14px;border:1px solid #dadce0;cursor:pointer;background:#fff;color:#1c1d1f}
.tbx-or{display:flex;align-items:center;gap:10px;color:#8a8d92;font-size:13px;margin:14px 0 2px}.tbx-or::before,.tbx-or::after{content:"";flex:1;height:1px;background:#e6e2da}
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

/* Google: in the app – the Android account picker (native TbGoogle plugin, an ID token for Supabase);
   on the website – the usual Google page and back. The client ID is public (it is the Web client in Google Cloud). */
const GOOGLE_WEB_ID = '670388610607-bsv7mosfbivedkvj1qsohtt2rhphbo7q.apps.googleusercontent.com';
async function googleSignIn(role) {
  const C = window.Capacitor;
  if (C && C.isNativePlatform && C.isNativePlatform()) {
    if (!C.isPluginAvailable || !C.isPluginAvailable('TbGoogle')) throw new Error('old_apk');
    const raw = Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');
    const hashed = Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(raw))), (b) => b.toString(16).padStart(2, '0')).join('');
    const r = await C.nativePromise('TbGoogle', 'signIn', { clientId: GOOGLE_WEB_ID, nonce: hashed });
    const { data, error } = await sb.auth.signInWithIdToken({ provider: 'google', token: r.idToken, nonce: raw });
    if (error) throw error;
    if (role && data.user && !(data.user.user_metadata || {}).tb_role) { try { await sb.auth.updateUser({ data: { tb_role: role } }); } catch (e) {} }
    return data.user;
  }
  /* back to this page on its own (not in the app shell): it stores the sign-in and opens the shell again */
  const back = location.href.split('#')[0].replace(/[?&]tbg=1/, '') + (location.search ? '&' : '?') + 'tbg=1';
  const { data, error } = await sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: back, skipBrowserRedirect: true } });
  if (error) throw error;
  (window.top || window).location.href = data.url; /* Google does not open inside a frame */
  return null;
}

function loginScreen() {
  return new Promise((resolve) => {
    const ov = document.createElement('div'); ov.className = 'tbx-ov';
    let mode = 'in', mkUp = false, asRole = 'driver';
    const draw = (msg) => {
      ov.innerHTML = `<div class="tbx-box"><div style="float:right;width:140px;margin-top:-4px">${langSelect('tbx-lang0')}</div><h1>🚐 TB Transport</h1>
        <p>${mode === 'in' ? 'Увійди у свій акаунт. Дані зберігаються в хмарі – на будь-якому телефоні все те саме.' : 'Створи акаунт – у тебе будуть свої поїздки, витрати, маршрути й сторінка статусу.'}</p>
        ${mode === 'up' && mkUp ? `<label>Хто ти?</label><div class="tbx-role">${[['driver', '🚐 Водій'], ['logist', '📦 Логіст']].map((r) => `<button type="button" data-ro="${r[0]}"${r[0] === asRole ? ' class="on"' : ''}>${r[1]}</button>`).join('')}</div>` : ''}
        ${configMissing() ? '<p style="color:#c93c3c;font-weight:700">Додаток ще не налаштований: у www/config.js немає даних Supabase.</p>' : ''}
        <button type="button" class="tbx-g" id="tbx-gg"><svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.6 5.4 2.7 13.2l7.9 6.2C12.5 13.6 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.7 6c4.5-4.2 6.9-10.3 6.9-17.7z"/><path fill="#FBBC05" d="M10.6 28.6c-.5-1.4-.8-3-.8-4.6s.3-3.2.8-4.6l-7.9-6.2C1 16.6 0 20.2 0 24s1 7.4 2.7 10.8l7.9-6.2z"/><path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.7-6c-2.1 1.4-4.9 2.3-8.2 2.3-6.2 0-11.5-4.1-13.4-9.9l-7.9 6.2C6.6 42.6 14.6 48 24 48z"/></svg><span>Увійти через Google</span></button>
        <div class="tbx-or">або e-mail</div>
        <label>E-mail</label><input id="tbx-e" type="email" autocomplete="email" inputmode="email">
        <label>Пароль</label><input id="tbx-p" type="password" autocomplete="${mode === 'in' ? 'current-password' : 'new-password'}">
        <button class="tbx-btn" id="tbx-go">${mode === 'in' ? 'Увійти' : 'Створити акаунт'}</button>
        <button class="tbx-link" id="tbx-sw">${mode === 'in' ? 'Немає акаунта? Зареєструватися' : 'Вже є акаунт? Увійти'}</button>
        ${mode === 'in' ? '<br><button class="tbx-link" id="tbx-fg">Забув пароль</button>' : ''}
        <div class="tbx-msg" id="tbx-m">${esc(msg || '')}</div></div>`;
      const m = ov.querySelector('#tbx-m');
      ov.querySelector('#tbx-sw').onclick = () => { mode = mode === 'in' ? 'up' : 'in'; draw(); if (mode === 'up' && !mkUp) MK.signUpOn().then((y) => { if (!y || !ov.isConnected) return; mkUp = true; if (mode !== 'up') return; const e = ov.querySelector('#tbx-e').value, p = ov.querySelector('#tbx-p').value; draw(); ov.querySelector('#tbx-e').value = e; ov.querySelector('#tbx-p').value = p; }); };
      ov.querySelectorAll('[data-ro]').forEach((b) => { b.onclick = () => { asRole = b.getAttribute('data-ro'); ov.querySelectorAll('[data-ro]').forEach((x) => x.classList.toggle('on', x === b)); }; });
      { const ls = ov.querySelector('#tbx-lang0'); if (ls) ls.onchange = () => { if (ls.value !== LANG) setLang(ls.value); }; }
      ov.querySelector('#tbx-gg').onclick = async () => {
        m.textContent = '⏳ …';
        try { const u = await googleSignIn(mkUp && mode === 'up' ? asRole : null); if (u) { ov.remove(); resolve(u); } }
        catch (e) { const c = String((e && (e.message || e.code)) || e); m.textContent = /cancel/i.test(c) ? '' : /old_apk/.test(c) ? 'Онови додаток, щоб увійти через Google.' : /network|fetch/i.test(c) ? 'Немає інтернету.' : 'Не вдалося увійти через Google: ' + c; }
      };
      const fg = ov.querySelector('#tbx-fg');
      if (fg) fg.onclick = async () => {
        const e = ov.querySelector('#tbx-e').value.trim(); if (!e) { m.textContent = 'Впиши e-mail.'; return; }
        const base = (CFG.PUBLIC_BASE_URL || (location.origin + location.pathname.replace(/\/[^/]*$/, ''))).replace(/\/$/, '');
        const { error } = await sb.auth.resetPasswordForEmail(e, { redirectTo: base + '/reset.html' });
        m.textContent = error ? 'Не вдалося: ' + error.message : 'Лист для зміни пароля надіслано.';
      };
      ov.querySelector('#tbx-go').onclick = async () => {
        const e = ov.querySelector('#tbx-e').value.trim(), p = ov.querySelector('#tbx-p').value;
        if (!e || !p) { m.textContent = 'Впиши e-mail і пароль.'; return; }
        if (mode === 'up' && p.length < 6) { m.textContent = 'Пароль – щонайменше 6 символів.'; return; }
        m.textContent = '⏳ …';
        const base = (CFG.PUBLIC_BASE_URL || (location.origin + location.pathname.replace(/\/[^/]*$/, ''))).replace(/\/$/, '');
        /* the confirmation link from the e-mail opens reset.html, which says "пошту підтверджено" */
        const r = mode === 'in' ? await sb.auth.signInWithPassword({ email: e, password: p }) : await sb.auth.signUp({ email: e, password: p, options: { emailRedirectTo: base + '/reset.html', data: mkUp ? { tb_role: asRole } : undefined } });
        if (r.error) { m.textContent = r.error.message === 'Invalid login credentials' ? 'Невірний e-mail або пароль.' : 'Помилка: ' + r.error.message; return; }
        /* the e-mail already has an account (also one made with Google): Supabase answers without an error, but with no new identity */
        if (mode === 'up' && r.data.user && Array.isArray(r.data.user.identities) && !r.data.user.identities.length) { mode = 'in'; draw('Ця пошта вже зареєстрована. Увійди через Google або паролем; якщо пароля немає, натисни «Забув пароль».'); return; }
        if (!r.data.session) { m.textContent = 'Акаунт створено. Підтверди e-mail з листа, потім увійди.'; mode = 'in'; return; }
        ov.remove(); resolve(r.data.session.user);
      };
    };
    draw(); document.body.appendChild(ov);
  });
}

/* ---------------- personal cabinet (a tab in the bottom menu) ---------------- */
const CAB_CSS = `
.tbx-cab{position:fixed;inset:0;z-index:89;background:#f3f1ec;overflow-y:auto;overflow-x:hidden;overscroll-behavior:contain;touch-action:pan-y;padding-bottom:calc(76px + env(safe-area-inset-bottom));box-sizing:border-box;font-family:Manrope,system-ui,-apple-system,Segoe UI,Roboto,sans-serif;color:#1c1d1f;-webkit-overflow-scrolling:touch}
.tbx-cab .w{max-width:560px;margin:0 auto;padding:18px 12px 24px}
.tbx-cab h1{font-size:22px;font-weight:800;margin:4px 0 14px;letter-spacing:-.01em}
.tbx-cab .card{background:#fff;border:1px solid #e6e2da;border-radius:16px;padding:16px 14px;margin-bottom:12px}
.tbx-cab .me{display:flex;align-items:center;gap:12px}
.tbx-cab .av{width:48px;height:48px;border-radius:50%;background:#1c1d1f;color:#fff;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:20px;flex:none}
.tbx-cab .em{font-weight:800;font-size:15px;overflow-wrap:anywhere}.tbx-cab .sm{color:#6b6e73;font-size:13px;margin-top:2px}
.tbx-cab .row{display:flex;align-items:center;gap:12px;width:100%;min-height:52px;background:none;border:0;border-bottom:1px solid #efebe4;font:inherit;font-weight:700;font-size:15px;color:#1c1d1f;text-align:left;padding:4px 2px;cursor:pointer}
.tbx-cab .row:last-child{border-bottom:0}.tbx-cab .row .i{width:34px;height:34px;border-radius:10px;background:#f3f1ec;display:flex;align-items:center;justify-content:center;font-size:17px;flex:none}
.tbx-cab .row .t{flex:1}.tbx-cab .row .g{color:#b3aea5;font-size:20px}
.tbx-cab .pw{padding:4px 2px 12px;border-bottom:1px solid #efebe4}
.tbx-cab label{display:block;font-size:13px;font-weight:700;color:#6b6e73;margin:10px 0 6px}
.tbx-cab input{width:100%;box-sizing:border-box;height:48px;font:inherit;font-size:16px;padding:0 12px;border:1px solid #e6e2da;border-radius:12px;background:#fff;color:#1c1d1f}
.tbx-cab .btn{display:block;width:100%;height:50px;margin-top:12px;font:inherit;font-weight:800;font-size:15px;border-radius:14px;border:0;cursor:pointer;background:#1c1d1f;color:#fff}
.tbx-cab .msg{min-height:20px;margin-top:8px;font-size:14px;font-weight:700}
.tbx-cab .out{color:#c93c3c}.tbx-cab .out .i{background:#fbe9e9}
*{-webkit-tap-highlight-color:transparent}
summary,button,a,[role=button]{-webkit-user-select:none;user-select:none}
summary:focus:not(:focus-visible),button:focus:not(:focus-visible),a:focus:not(:focus-visible){outline:none}
button:active,summary:active,a.btn:active,a.gsrow:active,.tbnav a:active,[data-cat]:active{opacity:.6}
html.tbx-lock,html.tbx-lock body{overflow:hidden!important;overscroll-behavior:none}
.tbx-cab .pk-top{display:flex;align-items:center;gap:8px;margin:0 0 12px}
.tbx-cab .pk-back{border:0;background:#fff;border:1px solid #e6e2da;border-radius:12px;height:40px;padding:0 12px;font:inherit;font-weight:800;font-size:14px;color:#1c1d1f;cursor:pointer}
.tbx-cab .pk-top h1{margin:0;flex:1}
.tbx-cab .pk-add{border:0;background:#1c1d1f;color:#fff;border-radius:12px;height:40px;padding:0 14px;font:inherit;font-weight:800;font-size:14px;cursor:pointer}
.tbx-cab .pk-chips{display:flex;gap:6px;overflow-x:auto;margin:10px -2px 0;padding:0 2px 2px;scrollbar-width:none}.tbx-cab .pk-chips::-webkit-scrollbar{display:none}
.tbx-cab .pk-chips button{flex:none;font:inherit;font-weight:800;font-size:13px;padding:8px 11px;border-radius:10px;border:2px solid #e6e2da;background:#fff;color:#6b6e73;cursor:pointer}
.tbx-cab .pk-chips button.on{border-color:#1c1d1f;color:#1c1d1f;background:#f3f1ec}
.tbx-cab .pk-it{background:#fff;border:1px solid #e6e2da;border-radius:16px;padding:12px 14px;margin-bottom:10px}
.tbx-cab .pk-h{display:flex;justify-content:space-between;gap:10px;align-items:flex-start}
.tbx-cab .pk-c{font-size:12px;font-weight:800;color:#6b6e73;text-transform:uppercase;letter-spacing:.05em}
.tbx-cab .pk-n{font-size:16px;font-weight:800;margin-top:2px;overflow-wrap:anywhere}
.tbx-cab .pk-m{display:inline-flex;align-items:center;gap:6px;margin-top:8px;background:#eef3fb;color:#1d4f9c;font-weight:800;font-size:14px;padding:7px 10px;border-radius:10px;border:0;font-family:inherit;cursor:pointer;text-align:left;overflow-wrap:anywhere;max-width:100%}
.tbx-cab .pk-d{font-size:13px;color:#6b6e73;margin-top:8px;line-height:1.5;overflow-wrap:anywhere}.tbx-cab .pk-d b{color:#1c1d1f}
.tbx-cab .pk-act{display:flex;gap:6px;flex:none}.tbx-cab .pk-act button{width:36px;height:36px;border-radius:10px;border:0;background:#f3f1ec;font-size:15px;cursor:pointer}
.tbx-cab .pk-act button.del{background:#fbe9e9;color:#c93c3c}
.tbx-cab .pk-g2{display:grid;grid-template-columns:1fr 1fr;gap:8px}.tbx-cab .pk-g2>div{min-width:0}
.tbx-cab select,.tbx-cab textarea{width:100%;box-sizing:border-box;font:inherit;font-size:16px;padding:11px 12px;border:1px solid #e6e2da;border-radius:12px;background:#fff;color:#1c1d1f}
.tbx-cab select{height:48px}.tbx-cab textarea{min-height:70px;resize:vertical}
.tbx-cab .pk-sh{display:flex;align-items:center;gap:10px;width:100%;margin-top:10px;padding:10px 12px;border-radius:12px;border:1px dashed #bcd0f0;background:#eef3fb;color:#1d4f9c;font:inherit;font-weight:800;font-size:14px;text-align:left;cursor:pointer}
.tbx-cab .pk-sh small{display:block;font-weight:600;font-size:12px;color:#4a6a9c;margin-top:2px;overflow-wrap:anywhere}
.tbx-cab .pk-sh.on{border-style:solid;background:#e6effc}
.tbx-cab .pk-by{font-size:12px;color:#8a8d92;margin-top:6px}
.tbx-cab .pk-empty{color:#6b6e73;font-size:15px;text-align:center;padding:24px 8px}
.tbx-cab .ver{text-align:center;color:#a19c93;font-size:12px;margin-top:6px}
.tbx-cab .me .chip{flex:none;font-size:12px;font-weight:800;padding:6px 9px;border-radius:999px;background:#f3f1ec;color:#6b6e73;white-space:nowrap}
.tbx-cab .chip.free{background:#e6f4ec;color:#178a4c}.tbx-cab .chip.busy{background:#fbe9e9;color:#c93c3c}
.tbx-cab .tiles{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin-bottom:12px}.tbx-cab .tiles.four{grid-template-columns:1fr 1fr}
.tbx-cab .tile{display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:96px;padding:14px 12px;background:#fff;border:1px solid #e6e2da;border-radius:16px;font:inherit;color:#1c1d1f;text-align:left;cursor:pointer}
.tbx-cab .tile .ti{font-size:24px;line-height:1;margin-bottom:auto}.tbx-cab .tile b{font-size:15px;font-weight:800;margin-top:10px}.tbx-cab .tile small{font-size:12px;color:#6b6e73;font-weight:600}
.tbx-cab .tile small.new{color:#e0412f;font-weight:800}
.tbx-cab .seg{display:inline-flex;background:#f3f1ec;border-radius:10px;padding:3px;gap:2px}.tbx-cab .seg button{border:0;background:none;font:inherit;font-weight:800;font-size:13px;line-height:1;padding:0 6px;min-width:44px;height:34px;border-radius:8px;color:#6b6e73;cursor:pointer}
.tbx-cab .seg button.on{background:#fff;color:#1c1d1f;box-shadow:0 1px 3px rgba(0,0,0,.08)}
.tbx-cab .idea{background:#eef3fb;border:1px solid #d8e3f5;border-radius:16px;padding:6px 14px;margin-bottom:12px}.tbx-cab .idea .row .i{background:#fff}
.tbx-cab .row .t small{display:block;font-size:13px;font-weight:600;color:#6b6e73;margin-top:2px}
.tbx-cab .idea .row .t small{display:block;font-size:12px;font-weight:600;color:#4a6a9c;margin-top:2px}.tbx-cab .idea textarea{margin-top:4px}
.tbx-cab .foot{text-align:center;color:#a19c93;font-size:12px;margin-top:10px;line-height:2}.tbx-cab .foot button{border:0;background:none;font:inherit;color:#6b6e73;text-decoration:underline;cursor:pointer;padding:0}.tbx-cab .foot button.o{color:#c93c3c}`;
/* ---------------- 📈 аналітика: заробіток (рейси, netto) мінус витрати (netto, якщо ПДВ повертаю, інакше brutto) ---------------- */
const ANA_CN = { 'Diesel': 'Дизель', 'Maut/Vignette': 'Мито/віньєтка', 'Unterkunft': 'Житло', 'Parken': 'Паркування', 'Service/Reparatur': 'Сервіс/ремонт', 'Spesen/Essen': 'Харчування/добові' };
const anaNum = (v) => { const n = parseFloat(String(v == null ? '' : v).replace(/\s/g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
const anaVr = (cat, vat) => vat > 0 && cat !== 'Spesen/Essen' && cat !== 'Unterkunft';
async function anaRows(ns) {
  try {
    const out = []; let from = 0;
    for (;;) {
      const { data, error } = await sb.from('docs').select('id,data').eq('ns', ns).order('id').range(from, from + 999);
      if (error) throw error; out.push(...data); if (data.length < 1000) break; from += 1000;
    }
    return await withPending(ns, out);
  } catch (e) { return await withPending(ns, (await OFF.get('ns:' + ns)) || []); }
}
async function anaLoad() {
  const [t, x] = await Promise.all([anaRows('fahrtenbuch'), anaRows('ausgaben')]);
  const ok = (r) => r.id !== 'settings' && r.data && /^\d{4}-\d\d-\d\d/.test(r.data.date || '');
  const trips = t.filter(ok).map((r) => ({ date: r.data.date.slice(0, 10), price: anaNum(r.data.price), km: anaNum(r.data.km), client: String(r.data.client || '').trim(), paid: !!r.data.paid, from: r.data.from || '', to: r.data.to || '' }));
  const exps = x.filter(ok).map((r) => {
    const d = r.data, amount = anaNum(d.amount), vat = d.vat == null ? 20 : anaNum(d.vat), cat = d.cat || 'Sonstiges';
    const net = amount / (1 + vat / 100), vr = d.vr == null ? anaVr(cat, vat) : (!!d.vr && vat > 0);
    return { date: d.date.slice(0, 10), cat, amount, net, cost: vr ? net : amount, back: vr ? amount - net : 0, liters: anaNum(d.liters) };
  });
  return { trips, exps };
}
const anaIso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function anaRange(mode, off, cf, ct) {
  const now = new Date(), y = now.getFullYear(), m = now.getMonth();
  const MN = ['січень', 'лютий', 'березень', 'квітень', 'травень', 'червень', 'липень', 'серпень', 'вересень', 'жовтень', 'листопад', 'грудень'];
  const mName = (a) => { if (LANG === 'uk') return MN[a.getMonth()][0].toUpperCase() + MN[a.getMonth()].slice(1) + ' ' + a.getFullYear(); const t = a.toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' }); return t[0].toUpperCase() + t.slice(1); };
  if (mode === 'm') { const a = new Date(y, m + off, 1), b = new Date(y, m + off + 1, 0); return { a: anaIso(a), b: anaIso(b), label: mName(a), prev: () => anaRange('m', off - 1) }; }
  if (mode === 'q') { const q0 = Math.floor(m / 3) + off, a = new Date(y, q0 * 3, 1), b = new Date(y, q0 * 3 + 3, 0), qn = Math.floor(a.getMonth() / 3) + 1; return { a: anaIso(a), b: anaIso(b), label: LANG === 'uk' ? qn + '-й квартал ' + a.getFullYear() : 'Q' + qn + ' ' + a.getFullYear(), prev: () => anaRange('q', off - 1) }; }
  if (mode === 'y') { return { a: (y + off) + '-01-01', b: (y + off) + '-12-31', label: String(y + off) + ' рік', prev: () => anaRange('y', off - 1) }; }
  const a = cf || anaIso(new Date(y, m, 1)), b = ct || anaIso(now);
  const days = Math.round((new Date(b) - new Date(a)) / 864e5) + 1;
  const fmt = (s) => s.slice(8, 10) + '.' + s.slice(5, 7) + '.' + s.slice(0, 4);
  return { a, b, label: fmt(a) + ' – ' + fmt(b), prev: () => { const pb = new Date(a); pb.setDate(pb.getDate() - 1); const pa = new Date(pb); pa.setDate(pa.getDate() - days + 1); return { a: anaIso(pa), b: anaIso(pb) }; } };
}
function anaSum(D, a, b) {
  const T = D.trips.filter((r) => r.date >= a && r.date <= b), E = D.exps.filter((r) => r.date >= a && r.date <= b);
  const s = (L, k) => L.reduce((x, r) => x + r[k], 0);
  const earn = s(T, 'price'), cost = s(E, 'cost'), km = s(T, 'km');
  const dz = E.filter((r) => r.cat === 'Diesel'), lit = s(dz, 'liters');
  return { T, E, earn, cost, profit: earn - cost, km, trips: T.length, back: s(E, 'back'), dieselEur: s(dz, 'cost'), lit };
}
const anaEur = (n, d) => (n < 0 ? '−' : '') + Math.abs(n).toLocaleString('uk-UA', { minimumFractionDigits: d == null ? 0 : d, maximumFractionDigits: d == null ? 0 : d }) + ' €';
const anaCSS = `.tbx-cab .ana-hero{display:flex;align-items:center;gap:12px;width:100%;margin-bottom:12px;padding:14px 16px;background:#fff;border:1px solid #e6e2da;border-radius:16px;font:inherit;color:#1c1d1f;text-align:left;cursor:pointer}
.tbx-cab .ana-hero .ti{font-size:26px}.tbx-cab .ana-hero b{display:block;font-size:16px;font-weight:800}.tbx-cab .ana-hero small{display:block;font-size:13px;color:#6b6e73;font-weight:600;margin-top:2px}
.tbx-cab .ana-per{display:flex;align-items:center;justify-content:space-between;gap:8px;margin:10px 0 12px}.tbx-cab .ana-per b{font-size:17px;font-weight:800;text-align:center;flex:1}
.tbx-cab .ana-per button{width:42px;height:42px;border-radius:12px;border:1px solid #e6e2da;background:#fff;font-size:20px;font-weight:800;color:#1c1d1f;cursor:pointer}.tbx-cab .ana-per button:disabled{opacity:.3}
.tbx-cab .ana-k{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}.tbx-cab .ana-k>div{background:#fff;border:1px solid #e6e2da;border-radius:16px;padding:12px 14px;min-width:0}
.tbx-cab .ana-k .big{grid-column:1/3}.tbx-cab .ana-k small{display:block;font-size:12px;font-weight:800;color:#6b6e73;text-transform:uppercase;letter-spacing:.04em}
.tbx-cab .ana-k b{display:block;font-size:22px;font-weight:800;margin-top:4px;overflow-wrap:anywhere}.tbx-cab .ana-k .big b{font-size:30px}
.tbx-cab .ana-k i{display:block;font-style:normal;font-size:12px;font-weight:700;color:#6b6e73;margin-top:4px}.tbx-cab .ana-k i.up{color:#178a4c}.tbx-cab .ana-k i.dn{color:#c93c3c}
.tbx-cab .ana-h{font-size:13px;font-weight:800;color:#6b6e73;text-transform:uppercase;letter-spacing:.05em;margin:18px 4px 8px}
.tbx-cab .ana-li{display:flex;justify-content:space-between;gap:10px;padding:9px 0;border-bottom:1px solid #efebe4;font-size:15px}.tbx-cab .ana-li:last-child{border-bottom:0}.tbx-cab .ana-li span{color:#6b6e73}.tbx-cab .ana-li b{font-weight:800;white-space:nowrap}
.tbx-cab .ana-bar{margin:8px 0 12px}.tbx-cab .ana-bar .l{display:flex;justify-content:space-between;font-size:14px;font-weight:700;margin-bottom:5px;gap:8px}.tbx-cab .ana-bar .l span{color:#6b6e73;font-weight:600;white-space:nowrap}
.tbx-cab .ana-bar .t{height:8px;border-radius:4px;background:#f3f1ec;overflow:hidden}.tbx-cab .ana-bar .f{height:100%;border-radius:4px;background:#257de0}
.tbx-cab .ana-gw{position:relative;padding:78px 0 0 58px}.tbx-cab .ana-gr{position:absolute;left:0;right:0;top:78px;height:150px;pointer-events:none}
.tbx-cab .ana-gr div{position:absolute;left:58px;right:0;border-top:1px solid #efebe4}.tbx-cab .ana-gr span{position:absolute;right:100%;margin-right:8px;top:-8px;font-size:11px;line-height:16px;font-weight:700;color:#6b6e73;white-space:nowrap}
.tbx-cab .ana-ch{position:relative;display:flex;height:150px;touch-action:pan-y;cursor:pointer;-webkit-user-select:none;user-select:none}.tbx-cab .ana-ch .c{flex:1;height:100%;min-width:0;border-radius:6px}
.tbx-cab .ana-ch .c.sel{background:rgba(120,120,128,.14)}.tbx-cab .ana-ch .p{display:flex;align-items:flex-end;gap:2px;height:100%;justify-content:center}
.tbx-cab .ana-ch .p div{width:36%;max-width:12px;border-radius:4px 4px 0 0}.tbx-cab .ana-ch .e{background:#257de0}.tbx-cab .ana-ch .x{background:#f47230}
.tbx-cab .ana-mm{display:flex;margin-top:6px}.tbx-cab .ana-mm span{flex:1;min-width:0;text-align:center;font-size:10px;font-weight:700;color:#6b6e73}
.tbx-cab .ana-pop{position:absolute;bottom:calc(100% + 6px);z-index:2;min-width:150px;background:#fff;border:1px solid #e6e2da;border-radius:12px;box-shadow:0 6px 20px rgba(0,0,0,.14);padding:7px 11px 8px;font-size:13px;line-height:1.35;pointer-events:none;white-space:nowrap}
.tbx-cab .ana-pop b{display:block;font-weight:800}.tbx-cab .ana-pop div{display:flex;justify-content:space-between;gap:14px}.tbx-cab .ana-pop span{color:#6b6e73}.tbx-cab .ana-pop em{font-style:normal}.tbx-cab .ana-pop i{display:inline-block;width:8px;height:8px;border-radius:2px;margin-right:6px}.tbx-cab .ana-pop strong{font-weight:800}
.tbx-cab .ana-lg{display:flex;gap:14px;font-size:13px;font-weight:700;color:#6b6e73;margin-top:10px}.tbx-cab .ana-lg i{display:inline-block;width:10px;height:10px;border-radius:3px;margin-right:5px;vertical-align:-1px}
.tbx-cab .ana-tip{font-size:14px;margin-top:6px;line-height:1.5;color:#6b6e73;font-size:13px}.tbx-cab .ana-tip b{font-weight:800}
.tbx-cab .ana-cu{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}.tbx-cab .ana-cu label{font-size:12px;font-weight:800;color:#6b6e73}.tbx-cab .ana-cu input{width:100%;box-sizing:border-box;font:inherit;font-size:16px;height:46px;padding:0 10px;border:1px solid #e6e2da;border-radius:12px;background:#fff;color:#1c1d1f}`;
async function anaPreview(ov) {
  try {
    const D = await anaLoad(), r = anaRange('m', 0), S = anaSum(D, r.a, r.b), el = ov.querySelector('#tbx-ana-s'); if (!el) return;
    el.textContent = (S.trips || S.E.length) ? r.label + ': прибуток ' + anaEur(S.profit) : 'Заробіток, витрати і прибуток';
  } catch (e) {}
}
function analyticsView(ov) {
  const main = ov.querySelector('.w'); main.style.display = 'none';
  const v = document.createElement('div'); v.className = 'w'; ov.appendChild(v); ov.scrollTop = 0;
  let D = null, mode = 'm', off = 0, cf = '', ct = '';
  const back = () => { v.remove(); main.style.display = ''; };
  const pct = (cur, old) => { if (!old) return ''; const p = Math.round((cur - old) / Math.abs(old) * 100); return p === 0 ? '<i>як і раніше</i>' : '<i class="' + (p > 0 ? 'up' : 'dn') + '">' + (p > 0 ? '↑ ' : '↓ ') + Math.abs(p) + ' % до попереднього</i>'; };
  const pctCost = (cur, old) => pct(cur, old).replace('class="up"', 'class="X"').replace('class="dn"', 'class="up"').replace('class="X"', 'class="dn"');
  function draw() {
    const R = anaRange(mode, off, cf, ct), S = anaSum(D, R.a, R.b), P0 = R.prev(), P = anaSum(D, P0.a, P0.b);
    const marg = S.earn > 0 ? Math.round(S.profit / S.earn * 100) : null;
    /* категорії */
    const cats = {}; S.E.forEach((r) => { cats[r.cat] = (cats[r.cat] || 0) + r.cost; });
    const CL = Object.entries(cats).sort((a, b) => b[1] - a[1]), cmax = CL.length ? CL[0][1] : 1;
    /* клієнти */
    const cl = {}; S.T.forEach((r) => { const k = r.client || 'Без клієнта'; (cl[k] = cl[k] || [0, 0])[0] += r.price; cl[k][1]++; });
    const CLI = Object.entries(cl).sort((a, b) => b[1][0] - a[1][0]).slice(0, 6), clmax = CLI.length ? CLI[0][1][0] || 1 : 1;
    /* неоплачено – за весь час */
    const un = {}; let unS = 0, unN = 0; D.trips.forEach((r) => { if (r.paid || !r.price) return; const k = r.client || 'Без клієнта'; (un[k] = un[k] || [0, 0])[0] += r.price; un[k][1]++; unS += r.price; unN++; });
    /* графік: 12 місяців до кінця періоду */
    const end = new Date(R.b), MS = [];
    for (let i = 11; i >= 0; i--) { const a = new Date(end.getFullYear(), end.getMonth() - i, 1), b = new Date(end.getFullYear(), end.getMonth() - i + 1, 0), s = anaSum(D, anaIso(a), anaIso(b)); MS.push({ d: a, earn: s.earn, cost: s.cost }); }
    const top = Math.max(1, ...MS.map((x) => Math.max(x.earn, x.cost))), p10 = 10 ** Math.floor(Math.log10(top));
    const mx = [1, 2, 3, 4, 5, 6, 8, 10].find((k) => k * p10 >= top) * p10; /* round number for the top line */
    const MN = ['Січ', 'Лют', 'Бер', 'Кві', 'Тра', 'Чер', 'Лип', 'Сер', 'Вер', 'Жов', 'Лис', 'Гру'];
    const kmCost = S.km ? S.cost / S.km : 0, kmEarn = S.km ? S.earn / S.km : 0;
    const empty = !S.trips && !S.E.length;
    v.innerHTML = `<button class="tbx-link" data-an="back" style="margin:0 0 10px;font-size:15px">‹ Кабінет</button>
      <h1>📈 Аналітика</h1>
      <div class="seg" style="display:flex;width:100%;box-sizing:border-box">${[['m', 'Місяць'], ['q', 'Квартал'], ['y', 'Рік'], ['c', 'Свій']].map((t) => `<button type="button" data-md="${t[0]}" style="flex:1"${t[0] === mode ? ' class="on"' : ''}>${t[1]}</button>`).join('')}</div>
      ${mode === 'c' ? `<div class="ana-cu" style="margin-top:12px"><div><label>З</label><input type="date" id="ana-f" value="${R.a}"></div><div><label>По</label><input type="date" id="ana-t" value="${R.b}"></div></div>`
        : `<div class="ana-per"><button data-an="prev" aria-label="Попередній">‹</button><b>${esc(R.label)}</b><button data-an="next" aria-label="Наступний"${off >= 0 ? ' disabled' : ''}>›</button></div>`}
      ${empty ? '<div class="card pk-empty">За цей період немає ні рейсів, ні витрат.</div>' : `
      <div class="ana-k">
        <div class="big"><small>✅ Прибуток</small><b style="color:${S.profit >= 0 ? '#178a4c' : '#c93c3c'}">${anaEur(S.profit)}</b><i>${marg == null ? '' : 'маржа ' + marg + ' %'}</i>${pct(S.profit, P.profit)}</div>
        <div><small>💶 Заробив</small><b>${anaEur(S.earn)}</b>${pct(S.earn, P.earn)}</div>
        <div><small>💸 Витратив</small><b>${anaEur(S.cost)}</b>${pctCost(S.cost, P.cost)}</div>
      </div>
      <div class="card" style="padding-top:4px;padding-bottom:4px">
        <div class="ana-li"><span>Рейсів</span><b>${S.trips}</b></div>
        <div class="ana-li"><span>Кілометрів</span><b>${Math.round(S.km).toLocaleString('uk-UA')} км</b></div>
        ${S.trips ? `<div class="ana-li"><span>Середня ціна рейсу</span><b>${anaEur(S.earn / S.trips)}</b></div>` : ''}
        ${S.km ? `<div class="ana-li"><span>Заробіток на 1 км</span><b>${anaEur(kmEarn, 2)}</b></div><div class="ana-li"><span>Витрати на 1 км</span><b>${anaEur(kmCost, 2)}</b></div><div class="ana-li"><span>Прибуток на 1 км</span><b>${anaEur(kmEarn - kmCost, 2)}</b></div>` : ''}
        ${S.dieselEur ? `<div class="ana-li"><span>Дизель</span><b>${anaEur(S.dieselEur)}${S.lit ? ' · ' + Math.round(S.lit) + ' л' : ''}</b></div>` : ''}
        ${S.lit && S.km ? `<div class="ana-li"><span>Витрата пального</span><b>${(S.lit / S.km * 100).toFixed(1).replace('.', ',')} л/100 км</b></div>` : ''}
        <div class="ana-li"><span>ПДВ до повернення</span><b>${anaEur(S.back, 2)}</b></div>
      </div>`}
      <div class="ana-h">Останні 12 місяців</div>
      <div class="card"><div class="ana-gw"><div class="ana-gr">${[1, .5, 0].map((k) => `<div style="bottom:${k * 100}%"><span>${anaEur(mx * k)}</span></div>`).join('')}</div>
        <div class="ana-ch">${MS.map((x, i) => `<div class="c" data-mi="${i}"><div class="p"><div class="e" style="height:${Math.max(0, x.earn) / mx * 100}%"></div><div class="x" style="height:${Math.max(0, x.cost) / mx * 100}%"></div></div></div>`).join('')}<div class="ana-pop" style="display:none"></div></div>
        <div class="ana-mm">${MS.map((x) => `<span>${MN[x.d.getMonth()]}</span>`).join('')}</div></div>
        <div class="ana-lg"><span><i style="background:#257de0"></i>Заробив</span><span><i style="background:#f47230"></i>Витратив</span></div>
        <div class="ana-tip">Торкнись графіка й веди пальцем, щоб побачити суми</div></div>
      ${CL.length ? `<div class="ana-h">Витрати по категоріях</div><div class="card">${CL.map(([c, n]) => `<div class="ana-bar"><div class="l">${esc(ANA_CN[c] || c)}<span>${anaEur(n)} · ${Math.round(n / (S.cost || 1) * 100)} %</span></div><div class="t"><div class="f" style="width:${n / cmax * 100}%"></div></div></div>`).join('')}</div>` : ''}
      ${CLI.length ? `<div class="ana-h">Клієнти за період</div><div class="card">${CLI.map(([c, a]) => `<div class="ana-bar"><div class="l">${esc(c)}<span>${anaEur(a[0])} · ${a[1]} рейс.</span></div><div class="t"><div class="f" style="width:${a[0] / clmax * 100}%"></div></div></div>`).join('')}</div>` : ''}
      <div class="ana-h">Неоплачені рейси (за весь час)</div>
      <div class="card" style="padding-top:4px;padding-bottom:4px">${unN ? `<div class="ana-li"><span>Тобі винні</span><b style="color:#c93c3c">${anaEur(unS)} · ${unN} рейс.</b></div>` + Object.entries(un).sort((a, b) => b[1][0] - a[1][0]).map(([c, a]) => `<div class="ana-li"><span>${esc(c)}</span><b>${anaEur(a[0])} · ${a[1]}</b></div>`).join('') : '<div class="ana-li"><span>Усі рейси оплачені</span><b>✓</b></div>'}</div>
      ${caboHTML()}
      ${empty ? '' : '<button class="btn" data-an="csv" style="margin-top:14px">📤 Звіт за період (Excel)</button>'}
      <div class="sm" style="margin:12px 4px 0;line-height:1.5">Заробіток – ціни рейсів без ПДВ з «Поїздок». Витрати – без ПДВ, якщо ПДВ повертаєш, інакше повна сума (перемикач у формі витрати).</div>`;
    const f = v.querySelector('#ana-f'), t = v.querySelector('#ana-t');
    if (f) f.onchange = () => { cf = f.value; if (ct && cf > ct) ct = cf; draw(); };
    if (t) t.onchange = () => { ct = t.value; if (cf && ct < cf) cf = ct; draw(); };
    v.__R = R; chart(MS, MN);
  }
  /* cabotage: trips that start and end in the same foreign country. EU rule: at most 3 within 7 days after an international unloading there */
  let HOME = (() => { try { return localStorage.getItem('tb_home_cc') || ''; } catch (e) { return ''; } })();
  if (!HOME) sb.rpc('tb_me').then(({ data }) => { const v = data && (String(data.vat || '').slice(0, 2) || (data.firm || {}).country); if (/^[A-Z]{2}$/.test(v || '')) { HOME = v; try { localStorage.setItem('tb_home_cc', v); } catch (e) {} if (D) draw(); } }).catch(() => {});
  function caboHTML() {
    const ccOf = (s) => { const m = String(s || '').match(/,\s*([A-Z]{2})\s*$/); return m ? m[1] : ''; }, home = HOME || 'AT';
    const since = anaIso(new Date(Date.now() - 6 * 864e5)), C = {};
    let abroad = false;
    D.trips.forEach((r) => { const a = ccOf(r.from), b = ccOf(r.to); if ((a && a !== home) || (b && b !== home)) abroad = true; if (!a || a !== b || a === home || r.date < since) return; (C[a] = C[a] || []).push(r.date); });
    if (!abroad) return '';
    const L = Object.entries(C).sort((x, y) => y[1].length - x[1].length);
    return '<div class="ana-h">🚚 Каботаж за 7 днів</div><div class="card" style="padding-top:4px;padding-bottom:4px">' + (L.length ? L.map(([c, d]) => {
      const n = d.length, first = d.sort()[0], till = new Date(new Date(first + 'T12:00:00').getTime() + 6 * 864e5);
      return '<div class="ana-li"><span>' + c + ' · ' + (n >= 3 ? '<b style="color:#c93c3c">' + tr('ліміт вичерпано') + '</b>' : tr('ще можна') + ' ' + (3 - n)) + '</span><b' + (n >= 3 ? ' style="color:#c93c3c"' : '') + '>' + n + ' / 3 · ' + tr('до') + ' ' + till.toLocaleDateString(LOCALE, { day: 'numeric', month: 'short' }) + '</b></div>';
    }).join('') : '<div class="ana-li"><span>Каботажних рейсів не було</span><b>0 / 3</b></div>') + '</div><div class="sm" style="margin:6px 4px 0;line-height:1.5">Рейс усередині чужої країни. За правилами ЄС – до 3 за 7 днів після міжнародного вивантаження в цій країні, потім 4 дні перерви. Країну беру з адрес поїздок.</div>';
  }
  /* sums above the bars: mouse over, tap, or slide a finger along the chart */
  function chart(MS, MN) {
    const ch = v.querySelector('.ana-ch'), pop = v.querySelector('.ana-pop'); if (!ch) return; const cs = ch.querySelectorAll('.c'); let cur = -1;
    const hide = () => { if (cur >= 0) cs[cur].classList.remove('sel'); cur = -1; pop.style.display = 'none'; };
    const show = (e) => {
      const r = ch.getBoundingClientRect(), i = Math.max(0, Math.min(11, Math.floor((e.clientX - r.left) / r.width * 12))); if (i === cur) return;
      if (cur >= 0) cs[cur].classList.remove('sel'); cur = i; cs[i].classList.add('sel');
      const x = MS[i], pr = x.earn - x.cost;
      pop.innerHTML = '<b>' + MN[x.d.getMonth()] + ' ' + x.d.getFullYear() + '</b>' + [['#257de0', 'Заробив', x.earn], ['#f47230', 'Витратив', x.cost], ['', 'Прибуток', pr]].map((t) => '<div><span>' + (t[0] ? '<i style="background:' + t[0] + '"></i>' : '<i></i>') + '<em>' + t[1] + '</em></span><strong>' + anaEur(t[2]) + '</strong></div>').join('');
      pop.style.display = ''; pop.style.left = Math.max(0, Math.min(r.width - pop.offsetWidth, (i + .5) * r.width / 12 - pop.offsetWidth / 2)) + 'px';
    };
    ch.addEventListener('pointerdown', show); ch.addEventListener('pointermove', show);
    ch.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') hide(); });
    v.addEventListener('pointerdown', (e) => { if (!e.target.closest('.ana-ch') && ch.isConnected) hide(); });
  }
  const csv = () => reportSave(v.__R.a, v.__R.b, true);
  v.addEventListener('click', (ev) => {
    const md = ev.target.closest('[data-md]'); if (md) { mode = md.getAttribute('data-md'); off = 0; draw(); return; }
    const b = ev.target.closest('[data-an]'); if (!b) return; const a = b.getAttribute('data-an');
    if (a === 'back') return back();
    if (a === 'prev') { off--; draw(); }
    if (a === 'next' && off < 0) { off++; draw(); }
    if (a === 'csv') csv();
  });
  v.innerHTML = '<div class="card pk-empty">⏳ Рахую…</div>';
  anaLoad().then((d) => { D = d; draw(); }).catch((e) => { v.innerHTML = '<button class="tbx-link" data-an="back">‹ Кабінет</button><div class="card pk-empty">Не вдалося завантажити: ' + esc(String((e && e.message) || e)) + '</div>'; });
}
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
/* ---------------- new ideas → a bar and a dot on «Кабінет» for the owner ----------------
   One tab of the app listens (Supabase realtime); the bar is shown in the tab you are looking at. */
const FB_SEEN = () => 'tb_fb_seen_' + (USER ? USER.id : '');
const fbFrames = () => { try { return TOP ? Array.from(TOP.document.querySelectorAll('iframe')).map((f) => f.contentWindow).filter(Boolean) : [window]; } catch (e) { return [window]; } };
const fbVisible = () => { try { if (!TOP) return window; const f = TOP.document.querySelector('iframe.on'); return (f && f.contentWindow) || window; } catch (e) { return window; } };
window.tbFbBadge = (n) => { const t = document.querySelector('.tbx-tab'); if (!t) return; let d = t.querySelector('.tbx-dot'); if (!n) { if (d) d.remove(); return; } if (!d) { d = document.createElement('span'); d.className = 'tbx-dot'; d.style.cssText = 'position:absolute;top:4px;right:calc(50% - 18px);min-width:16px;height:16px;padding:0 4px;box-sizing:border-box;border-radius:8px;background:#e0412f;color:#fff;font:800 10px/16px Manrope,system-ui,sans-serif;text-align:center'; if (getComputedStyle(t).position === 'static') t.style.position = 'relative'; t.appendChild(d); } d.textContent = n > 9 ? '9+' : String(n); };
const openInCab = async (fn) => {
  if (!document.querySelector('.tbx-cab')) { const t = document.querySelector('.tbx-tab'); if (t) t.click(); }
  for (let i = 0; i < 20 && !document.querySelector('.tbx-cab'); i++) await new Promise((r) => setTimeout(r, 100));
  const ov = document.querySelector('.tbx-cab'); if (ov) { cabHome(ov); fn(ov); }
};
window.tbOpenInbox = () => openInCab(inboxView);
window.tbOpenFirms = () => openInCab((ov) => MK.firms(ov));
window.tbFbBar = (n, who) => {
  let bar = document.getElementById('tbx-fb-bar'); if (bar) bar.remove();
  bar = document.createElement('div'); bar.id = 'tbx-fb-bar';
  bar.style.cssText = 'position:fixed;left:10px;right:10px;top:calc(10px + env(safe-area-inset-top));z-index:9450;background:#1c1d1f;color:#fff;border-radius:14px;padding:12px 14px;display:flex;align-items:center;gap:10px;font:700 14px/1.3 Manrope,system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.25)';
  bar.innerHTML = '<span style="flex:1">💡 ' + (n > 1 ? 'Нові ідеї: ' + n : 'Нова ідея' + (who ? ' від ' + esc(who) : '')) + '</span><button data-o style="border:0;border-radius:10px;background:#178a4c;color:#fff;font:inherit;padding:9px 12px">Переглянути</button><button data-x style="border:0;background:none;color:#aaa;font-size:18px;padding:4px">✕</button>';
  bar.querySelector('[data-o]').onclick = () => { bar.remove(); window.tbOpenInbox(); };
  bar.querySelector('[data-x]').onclick = () => bar.remove();
  document.body.appendChild(bar);
};
function fbMarkSeen() { try { localStorage.setItem(FB_SEEN(), new Date().toISOString()); (TOP || window).tbFbCount = 0; } catch (e) {} fbFrames().forEach((w) => { try { w.tbFbBadge && w.tbFbBadge(0); w.document.getElementById('tbx-fb-bar') && w.document.getElementById('tbx-fb-bar').remove(); } catch (e) {} }); }
async function fbUnseen() {
  let since = ''; try { since = localStorage.getItem(FB_SEEN()) || ''; } catch (e) {}
  let q = sb.from('feedback').select('id', { count: 'exact', head: true }).eq('done', false).neq('user_id', USER.id);
  if (since) q = q.gt('created_at', since);
  const { count, error } = await q; return error ? 0 : count || 0;
}
async function fbWatch() {
  const host = TOP || window; if (host.tbFbOwner) { setTimeout(() => window.tbFbBadge(host.tbFbCount || 0), 1500); return; } host.tbFbOwner = PAGE; /* only one tab listens */
  const { data: adm, error } = await sb.rpc('is_app_admin'); if (error || !adm) return;
  const show = (n, who, bar) => { host.tbFbCount = n; fbFrames().forEach((w) => { try { w.tbFbBadge && w.tbFbBadge(n); } catch (e) {} }); if (bar && n) { const w = fbVisible(); try { (w.tbFbBar || window.tbFbBar)(n, who); } catch (e) { window.tbFbBar(n, who); } } };
  const check = async (bar) => show(await fbUnseen(), '', bar);
  check(true);
  sb.channel('feedback-' + Math.random().toString(36).slice(2))
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'feedback' }, async (p) => {
      if (p.new && p.new.user_id === USER.id) return;
      show(await fbUnseen(), p.new && p.new.email, true);
    }).subscribe();
  document.addEventListener('visibilitychange', () => { if (!document.hidden) check(false); });
}
/* ---------------- push notifications (Firebase): the phone's address goes to push_tokens,
   a Supabase function sends e.g. «💡 Нова ідея» to it. Tapping the notification opens the right place. ---------------- */
async function pushSetup() {
  if (!isNative() || !USER || PUBLIC) return;
  const host = TOP || window; if (host.tbPushOwner) return; host.tbPushOwner = PAGE; /* once per app start */
  try { const r = await window.Capacitor.nativePromise('TbTheme', 'pushReady', {}); if (!r || !r.ready) return; } catch (e) { return; } /* older APK or no Firebase in this build */
  let PN; try { ({ PushNotifications: PN } = await import('@capacitor/push-notifications')); } catch (e) { return; }
  try {
    PN.addListener('registration', async (t) => {
      let build = null; try { const { App } = await import('@capacitor/app'); build = parseInt((await App.getInfo()).build, 10) || null; } catch (e) {}
      const row = { token: t.value, user_id: USER.id, platform: 'android', updated_at: new Date().toISOString() };
      try {
        const { error } = await sb.from('push_tokens').upsert(Object.assign({ app_build: build }, row), { onConflict: 'token' });
        if (error) await sb.from('push_tokens').upsert(row, { onConflict: 'token' }); /* app_build column not added yet */
      } catch (e) {}
    });
    PN.addListener('registrationError', (e) => console.warn('push registration', e));
    let perm = await PN.checkPermissions();
    if (perm.receive === 'prompt' || perm.receive === 'prompt-with-rationale') {
      let asked = false; try { asked = localStorage.getItem('tb_push_asked') === '1'; } catch (e) {}
      if (asked) return;
      try { localStorage.setItem('tb_push_asked', '1'); } catch (e) {}
      const w = fbVisible();
      const ok = await (w.tbDialogX || tbDialog)({ title: '🔔 Увімкнути сповіщення?', text: 'Додаток зможе повідомляти про важливе, навіть коли він закритий: нові ідеї, нагадування. Дозвіл можна змінити в налаштуваннях телефона.', ok: 'Увімкнути', cancel: 'Не зараз' });
      if (!ok) return;
      perm = await PN.requestPermissions();
    }
    if (perm.receive !== 'granted') return;
    try { await PN.createChannel({ id: 'tb', name: 'TB Transport', description: 'Ідеї, нагадування', importance: 4 }); } catch (e) {}
    await PN.register();
  } catch (e) { console.warn('push setup', e); }
}
window.tbDialogX = (o) => tbDialog(o);
/* ---------------- tapping a push notification ----------------
   The listener is added right at start (not after the permission check), and the tap is also written down,
   so it still works if the app reloads its pages at that moment (e.g. right after an update was published). */
const PUSH_PENDING = 'tb_push_pending';
async function pushHandle(d) {
  const done = () => { try { localStorage.removeItem(PUSH_PENDING); } catch (e) {} }; /* only once the person has seen it */
  if (d.kind === 'feedback') { await window.tbOpenInbox(); return done(); }
  if (d.kind === 'load') { done(); return MK.fromPush(d); }
  if (d.kind === 'update') {
    const v = parseInt(d.version, 10) || 0;
    let mine = 0; try { const { App } = await import('@capacitor/app'); mine = parseInt((await App.getInfo()).build, 10) || 0; } catch (e) {}
    if (v && mine && mine >= v) { done(); return tbDialog({ title: 'Остання версія ✓', text: 'У тебе вже версія 1.' + mine + '.', ok: 'Добре' }); }
    const go = await tbDialog({ title: '🆕 Нова версія' + (v ? ' 1.' + v : ''), text: 'Завантаж файл і встанови поверх – усі дані залишаться, вони в хмарі.', ok: 'Встановити', cancel: 'Пізніше' });
    done(); if (go) window.open(APK_URL, '_system');
  }
}
window.tbPushHandle = (d) => pushHandle(d);
function pushRunPending() {
  try {
    if (TOP && TOP.tbCur !== PAGE) return;
    const p = JSON.parse(localStorage.getItem(PUSH_PENDING) || 'null');
    if (!p || Date.now() - p.t > 3 * 60e3) { localStorage.removeItem(PUSH_PENDING); return; }
    setTimeout(() => pushHandle(p.d), 500);
  } catch (e) {}
}
async function pushTapListen() {
  if (!isNative() || !USER || PUBLIC) return;
  const host = TOP || window; if (host.tbPushTapOwner) return; host.tbPushTapOwner = PAGE;
  try {
    const { PushNotifications: PN } = await import('@capacitor/push-notifications');
    PN.addListener('pushNotificationActionPerformed', (a) => {
      const d = (a && a.notification && a.notification.data) || {};
      if (!d.kind) return;
      try { localStorage.setItem(PUSH_PENDING, JSON.stringify({ d, t: Date.now() })); } catch (e) {}
      const w = fbVisible(); setTimeout(() => (w.tbPushHandle || pushHandle)(d), 400);
    });
  } catch (e) {}
}
/* cabinet header: name, company and today's status from the status page */
async function cabHeader(ov) {
  const me = await profMe();
  if (me && me.name) { ov.querySelector('#tbx-nm').textContent = me.name; ov.querySelector('#tbx-av').textContent = me.name[0].toUpperCase(); ov.querySelector('#tbx-co').textContent = me.company || USER.email; return; }
  let st = null;
  try { const r = await readStatus(USER.id); st = r && r.state; } catch (e) {}
  if (!st) st = await OFF.get('status');
  if (!st) return;
  const nm = (st.name || '').trim(), co = (st.company || (st.firm && st.firm.name) || '').trim();
  if (nm) { ov.querySelector('#tbx-nm').textContent = nm; ov.querySelector('#tbx-av').textContent = nm[0].toUpperCase(); }
  ov.querySelector('#tbx-co').textContent = co || USER.email;
}
/* ---------------- 👤 profile: everything about the person in one place ----------------
   name and phone, the company (UID, insurance, bank), the fleet, the role, how to sign in, password, leaving and deleting */
async function profileView(ov) {
  const main = ov.querySelector('.w'); main.style.display = 'none';
  const v = document.createElement('div'); v.className = 'w'; ov.appendChild(v); ov.scrollTop = 0;
  const back = () => { v.remove(); main.style.display = ''; cabHeader(ov); };
  const mk = MK.on(), app = USER.app_metadata || {}, prov = app.providers || (app.provider ? [app.provider] : []), google = prov.includes('google'), pass = prov.includes('email') || !google;
  let me = mk ? await profMe(true) : null, msg = '', pwOpen = false, fl = null, refN = null;
  if (mk) sb.rpc('tb_ref_stats').then(({ data }) => { if (!data) return; refN = data; const sm = v.querySelector('[data-x=invite] small'); /* only the line: what is typed above stays */
    if (sm) sm.textContent = tr('Запрошено') + ': ' + data.n + (data.active ? ' · ' + tr('активні') + ': ' + data.active : ''); });
  if (mk && me && me.role === 'driver') { try { const { data } = await sb.rpc('tb_fleet_list'); fl = data; } catch (e) {} }
  const LG = MK.role() === 'logist', st = me && me.vat ? (me.vat_status === 'ok' ? '✅ ' + tr('перевірено') : me.vat_status === 'no' ? '⚠️ ' + tr('UID не підтверджено') : '🔎 ' + tr('перевіряється')) : tr('не заповнено');
  const row = (a, i, t, sm) => `<button class="row" data-x="${a}"><span class="i">${i}</span><span class="t">${t}${sm ? `<small>${esc(sm)}</small>` : ''}</span><span class="g">›</span></button>`;
  function draw() {
    const nm = (me && me.name) || '', ini = esc(((nm || USER.email || '?')[0] || '?').toUpperCase());
    v.innerHTML = `<button class="tbx-link" data-x="back" style="margin:0 0 10px;font-size:15px">‹ Кабінет</button><h1>Профіль</h1>
      <div class="card me"><div class="av">${ini}</div><div style="min-width:0;flex:1"><div class="em">${esc(nm || USER.email)}</div><div class="sm">${esc(USER.email || '')}<br>${tr('Вхід')}: ${[google && 'Google', pass && tr('e-mail і пароль')].filter(Boolean).join(' · ')}</div></div></div>
      ${mk ? `<div class="card"><h3 style="margin:0 0 2px;font-size:16px">👤 ${tr('Особисте')}</h3><div class="sm" style="margin:0">${tr('Бачать логісти й водії, з якими ти домовився про вантаж, і сторінка статусу.')}</div>
        <label>Ім'я</label><input id="pf-name" maxlength="60" autocomplete="name" value="${esc(nm)}">
        <label>Телефон (WhatsApp)</label><input id="pf-phone" type="tel" autocomplete="tel" placeholder="+43 660 1234567" value="${esc(me && me.phone ? '+' + me.phone : '')}">
        ${LG ? '' : `<label>Авто</label><input id="pf-veh" maxlength="80" placeholder="Fiat Doblo, 750 kg" value="${esc((me && me.vehicle) || '')}">`}
        <button class="btn" data-x="save">Зберегти</button><div class="msg" style="min-height:0">${esc(msg)}</div></div>` : ''}
      <div class="card" style="padding-top:6px;padding-bottom:6px">
        ${mk ? row('firm', '🏢', tr('Моя фірма'), [me && me.company, st].filter(Boolean).join(' · ')) : ''}
        ${mk && !LG ? row('fleet', '🚚', tr('Мій флот'), fl && fl.owner ? tr('водій фірми') + ' ' + (fl.owner.company || fl.owner.name || '') : fl && fl.crew && fl.crew.length ? fl.crew.length + ' ' + tr('водіїв') : tr('додай своїх водіїв')) : ''}
        ${mk && me && me.admin ? `<div class="row" style="cursor:default"><span class="i">🔁</span><span class="t">Я</span><span class="seg">${[['driver', 'Водій'], ['logist', 'Логіст']].map((r) => `<button type="button" data-ro="${r[0]}"${r[0] === MK.role() ? ' class="on"' : ''}>${r[1]}</button>`).join('')}</span></div>` : ''}
        ${mk ? row('invite', '📨', tr('Запросити людей'), refN == null ? tr('логістів і водіїв, яких знаєш') : tr('Запрошено') + ': ' + refN.n + (refN.active ? ' · ' + tr('активні') + ': ' + refN.active : '')) : ''}
        <button class="row" data-x="pw"${pwOpen ? '' : ' style="border-bottom:0"'}><span class="i">🔑</span><span class="t">${pass ? 'Змінити пароль' : 'Додати пароль'}${pass ? '' : `<small>${tr('щоб входити й без Google')}</small>`}</span><span class="g">${pwOpen ? '⌄' : '›'}</span></button>
        ${pwOpen ? `<div class="pw" style="border-bottom:0"><label>Новий пароль</label><input id="pf-p1" type="password" autocomplete="new-password"><label>Повтори пароль</label><input id="pf-p2" type="password" autocomplete="new-password"><button class="btn" data-x="psave">Зберегти пароль</button><div class="msg" id="pf-pm"></div></div>` : ''}
      </div>
      <div class="card" style="padding-top:6px;padding-bottom:6px">
        <button class="row" data-x="out"><span class="i">🚪</span><span class="t">Вийти з акаунта</span><span class="g">›</span></button>
        <button class="row" data-x="del" style="border-bottom:0;color:#c93c3c"><span class="i">🗑</span><span class="t">Видалити акаунт<small>${tr('назавжди, разом з усіма даними')}</small></span><span class="g">›</span></button>
      </div>`;
  }
  v.addEventListener('click', async (ev) => {
    const ro = ev.target.closest('[data-ro]'); if (ro) return MK.switchRole(ro.getAttribute('data-ro'));
    const b = ev.target.closest('[data-x]'); if (!b) return; const a = b.getAttribute('data-x');
    if (a === 'back') return back();
    if (a === 'save') {
      const name = v.querySelector('#pf-name').value.trim(), ph = MK.phoneOf(v.querySelector('#pf-phone').value), veh = v.querySelector('#pf-veh') ? v.querySelector('#pf-veh').value.trim() : '';
      if (!name) { msg = tr('Впиши ім’я.'); return draw(); }
      if (!ph) { msg = tr('Перевір телефон: з кодом країни, наприклад +43 660 1234567.'); return draw(); }
      b.disabled = true;
      try { me = await MK.meSave({ name, phone: ph, vehicle: veh, company: me && me.company }); PROF_ME = me; msg = ''; tbxToast('✓ ' + tr('Збережено'), 1500); statusSync(); } catch (e) { msg = tr('Не вдалося') + ': ' + String((e && e.message) || e); }
      return draw();
    }
    if (a === 'firm') { await MK.firm(); me = await profMe(true); statusSync(); return draw(); }
    if (a === 'fleet') return MK.fleet(async () => { try { const { data } = await sb.rpc('tb_fleet_list'); fl = data; } catch (e) {} draw(); });
    if (a === 'invite') { const lg = MK.role() === 'logist', u = (CFG.LINK_BASE_URL || CFG.PUBLIC_BASE_URL).replace(/\/$/, '') + '/?ref=' + USER.id.slice(0, 8);
      return shareUrl('TB Transport', tr(lg ? 'Я викладаю вантажі на TB Transport – біржі для бусів до 3,5 т. Реєструйся, і зможеш брати мої вантажі:' : 'Я на TB Transport – біржі вантажів для бусів до 3,5 т. Виклади вантаж, і водії поруч одразу його побачать:'), u); }
    if (a === 'pw') { pwOpen = !pwOpen; draw(); if (pwOpen) v.querySelector('#pf-p1').focus(); return; }
    if (a === 'psave') {
      const m = v.querySelector('#pf-pm'), p1 = v.querySelector('#pf-p1').value, p2 = v.querySelector('#pf-p2').value; m.style.color = '#b87300';
      if (p1.length < 6) { m.textContent = tr('Пароль – щонайменше 6 символів.'); return; }
      if (p1 !== p2) { m.textContent = tr('Паролі не збігаються.'); return; }
      m.textContent = '⏳ …'; const { error } = await sb.auth.updateUser({ password: p1 });
      if (error) { m.textContent = tr('Не вдалося') + ': ' + error.message; return; }
      m.style.color = '#178a4c'; m.textContent = tr('Пароль збережено') + ' ✓'; v.querySelector('#pf-p1').value = ''; v.querySelector('#pf-p2').value = ''; return;
    }
    if (a === 'out') { if (await tbDialog({ title: 'Вийти з акаунта?', text: 'Твої дані залишаться в хмарі – увійдеш знову тим самим e-mail.', ok: 'Вийти', cancel: 'Скасувати', danger: true })) { await nbStop(); await sb.auth.signOut(); reloadAll(); } return; }
    if (a === 'del') return deleteAccount();
  });
  draw();
}
/* from another page (status, loads): open the cabinet straight on the profile */
window.tbProfile = () => { const t = document.querySelector('.tbx-tab'); if (t && !document.querySelector('.tbx-cab')) t.click(); let n = 0; const go = () => { const ov = document.querySelector('.tbx-cab'); if (ov) return profileView(ov); if (n++ < 40) setTimeout(go, 50); }; go(); };
/* any link through the phone's share menu, otherwise copied */
async function shareUrl(title, text, url) {
  try {
    if (isNative()) { const { Share } = await import('@capacitor/share'); await Share.share({ title, text, url, dialogTitle: title }); return; }
    if (navigator.share) { await navigator.share({ title, text, url }); return; }
  } catch (e) { if (e && /cancel/i.test(String(e.message || e))) return; }
  let ok = true; try { await navigator.clipboard.writeText(text + '\n' + url); } catch (e) { ok = false; }
  tbDialog({ title: ok ? 'Посилання скопійовано ✓' : 'Посилання', text: ok ? 'Встав його в чат.' : 'Скопіюй його:', value: url, ok: 'Готово' });
}
/* «Поділитися статусом»: the phone's own share menu (Telegram, WhatsApp, …), otherwise copy */
async function shareStatus() {
  const url = window.TB_PUBLIC_URL; if (!url) return tbDialog({ title: 'Посилання ще немає', text: 'Спершу збережи свій статус на вкладці «Статус».', ok: 'Добре' });
  /* what the logist receives is always English, whatever language the app is in */
  const text = 'My status and available dates (updated automatically):', title = 'My status – TB Transport';
  try {
    if (isNative()) { const { Share } = await import('@capacitor/share'); await Share.share({ title, text, url, dialogTitle: tr('Надіслати логісту') }); return; }
    if (navigator.share) { await navigator.share({ title, text, url }); return; }
  } catch (e) { if (e && /cancel/i.test(String(e.message || e))) return; }
  let ok = true; try { await navigator.clipboard.writeText(text + '\n' + url); } catch (e) { ok = false; }
  tbDialog({ title: ok ? 'Посилання скопійовано ✓' : 'Посилання для логістів', text: ok ? 'Встав його логісту в чат.' : 'Скопіюй його:', value: url, ok: 'Готово' });
}
async function pushPerm() {
  if (!isNative()) return 'web';
  try { const r = await window.Capacitor.nativePromise('TbTheme', 'pushReady', {}); if (!r || !r.ready) return 'old'; } catch (e) { return 'old'; }
  try { const { PushNotifications: PN } = await import('@capacitor/push-notifications'); return (await PN.checkPermissions()).receive; } catch (e) { return 'old'; }
}
async function notifState(el) {
  if (!el) return; const p = await pushPerm();
  el.textContent = p === 'granted' ? 'увімкнено ✓' : p === 'web' ? 'лише в додатку' : p === 'old' ? 'онови додаток' : 'вимкнено';
}
async function pushEnable(el) {
  const p = await pushPerm();
  if (p === 'web') return tbDialog({ title: '🔔 Сповіщення', text: 'Сповіщення працюють у додатку на телефоні.', ok: 'Добре' });
  if (p === 'old') return tbDialog({ title: '🔔 Сповіщення', text: 'У цій версії додатка ще немає сповіщень – встанови останню (Перевірити оновлення внизу Кабінету).', ok: 'Добре' });
  const { PushNotifications: PN } = await import('@capacitor/push-notifications');
  let r = p;
  if (r !== 'granted') r = (await PN.requestPermissions()).receive;
  if (r !== 'granted') { notifState(el); return tbDialog({ title: 'Сповіщення вимкнені', text: 'Телефон не дозволяє їх показувати. Увімкни в налаштуваннях: Налаштування → Програми → TB Transport → Сповіщення.', ok: 'Зрозуміло' }); }
  try { await PN.createChannel({ id: 'tb', name: 'TB Transport', description: 'Ідеї, нагадування', importance: 4 }); } catch (e) {}
  try { await PN.register(); } catch (e) {}
  notifState(el);
  if (p === 'granted') tbDialog({ title: 'Сповіщення увімкнені ✓', text: 'Ти отримуватимеш повідомлення про нові версії' + ((TOP || window).tbFbOwner ? ' і нові ідеї' : '') + '.', ok: 'Добре' });
  else tbxToast('🔔 Сповіщення увімкнено', 3000);
}
/* ---------------- ideas from users: everyone can send, only the app owner (table app_admins) reads them ---------------- */
async function inboxCount(ov) {
  try {
    const { data: adm, error } = await sb.rpc('is_app_admin'); if (error || !adm) return;
    const row = ov.querySelector('#tbx-inbox'); if (row) row.style.display = '';
    const admRow = ov.querySelector('#tbx-adm'); if (admRow) { admRow.style.display = ''; admPreview(ov); }
    const tl = ov.querySelector('#tbx-tiles'); if (tl) tl.classList.add('four');
    MK.firmsCount(ov);
    const { count } = await sb.from('feedback').select('id', { count: 'exact', head: true }).eq('done', false);
    const el = ov.querySelector('#tbx-inbox-n'); if (el) { el.textContent = count ? count + ' нових' : 'від користувачів'; el.classList.toggle('new', !!count); }
  } catch (e) {}
}
function inboxView(ov) {
  fbMarkSeen();
  const main = ov.querySelector('.w'); main.style.display = 'none';
  const v = document.createElement('div'); v.className = 'w'; ov.appendChild(v); ov.scrollTop = 0;
  let list = [];
  const back = () => { v.remove(); main.style.display = ''; inboxCount(ov); };
  const dt = (x) => new Date(x).toLocaleString('uk-UA', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const PG = { status: 'Статус', fahrtenbuch: 'Поїздки', ausgaben: 'Витрати', planer: 'Планер' };
  function draw(msg) {
    const open = list.filter((x) => !x.done), done = list.filter((x) => x.done);
    const item = (x) => `<div class="card" style="${x.done ? 'opacity:.55' : ''}">
        <div class="sm" style="margin:0 0 6px">${esc(x.email || '')} · ${esc(dt(x.created_at))}${x.page ? ' · ' + esc(PG[x.page] || x.page) : ''}</div>
        <div data-noi18n style="white-space:pre-wrap;overflow-wrap:anywhere;font-weight:600;font-size:15px;line-height:1.45">${esc(x.text)}</div>
        <div style="display:flex;gap:8px;margin-top:10px">
          <button class="btn" data-ia="done" data-id="${x.id}" style="height:40px;margin:0;flex:1;font-size:14px;${x.done ? 'background:#f3f1ec;color:#1c1d1f' : 'background:#178a4c'}">${x.done ? '↩ Повернути' : '✓ Зроблено'}</button>
          <button class="btn" data-ia="del" data-id="${x.id}" style="height:40px;margin:0;width:56px;font-size:14px;background:#f3f1ec;color:#c93c3c">🗑</button>
        </div></div>`;
    v.innerHTML = `<button class="tbx-link" data-ia="back" style="margin:0 0 10px;font-size:15px">‹ Кабінет</button>
      <h1>📬 Ідеї${open.length ? ' (' + open.length + ' нов.)' : ''}</h1>
      ${open.length ? '<button class="btn" data-ia="copy" style="margin:0 0 12px">📋 Копіювати нові для Claude</button>' : ''}
      ${msg ? '<div class="msg" style="color:#178a4c;margin:0 0 10px">' + esc(msg) + '</div>' : ''}
      ${list.length ? open.map(item).join('') + (done.length ? '<div class="sm" style="margin:16px 4px 8px">Зроблено</div>' + done.map(item).join('') : '') : '<div class="card pk-empty">Поки що ідей немає.</div>'}`;
  }
  async function load() {
    v.innerHTML = '<div class="card pk-empty">⏳ Завантажую…</div>';
    const { data, error } = await sb.from('feedback').select('*').order('created_at', { ascending: false }).limit(300);
    if (error) { v.innerHTML = '<button class="tbx-link" data-ia="back">‹ Кабінет</button><div class="card pk-empty">Не вдалося завантажити: ' + esc(error.message) + '</div>'; return; }
    list = data || []; draw();
  }
  v.addEventListener('click', async (ev) => {
    const b = ev.target.closest('[data-ia]'); if (!b) return; const a = b.getAttribute('data-ia'), id = +b.getAttribute('data-id');
    if (a === 'back') return back();
    if (a === 'copy') {
      const open = list.filter((x) => !x.done);
      const txt = 'Ідеї користувачів TB Transport:\n\n' + open.map((x, i) => (i + 1) + ') ' + x.text + '\n   — ' + (x.email || '') + ', ' + dt(x.created_at) + (x.page ? ', ' + (PG[x.page] || x.page) : '')).join('\n\n');
      let ok = true; try { await navigator.clipboard.writeText(txt); } catch (e) { ok = false; }
      if (ok) draw('Скопійовано ✓ Встав у чат з Claude.'); else tbDialog({ title: 'Скопіюй вручну', value: txt, ok: 'Готово' });
      return;
    }
    const x = list.find((y) => y.id === id); if (!x) return;
    if (a === 'done') { const { error } = await sb.from('feedback').update({ done: !x.done }).eq('id', id); if (!error) { x.done = !x.done; draw(); } else tbxToast('Не вдалося: ' + error.message, 5000); }
    if (a === 'del') { if (!(await tbDialog({ title: 'Видалити цю ідею?', ok: 'Видалити', cancel: 'Скасувати', danger: true }))) return; const { error } = await sb.from('feedback').delete().eq('id', id); if (!error) { list = list.filter((y) => y.id !== id); draw(); } else tbxToast('Не вдалося: ' + error.message, 5000); }
  });
  load();
}
/* ---------------- car parts: what was bought, exact model / part number, where, km ----------------
   Cloud: docs, ns 'parts' – one row per part. */
const PK_CATS = [['brakes', '🛑', 'Гальма'], ['oil', '🛢', 'Масло'], ['filter', '🧽', 'Фільтри'], ['tyres', '🛞', 'Шини'], ['wipers', '🌧', 'Двірники'], ['light', '💡', 'Лампи'],
  ['battery', '🔋', 'Акумулятор'], ['belt', '⚙️', 'Ремені'], ['susp', '🔩', 'Підвіска'], ['fluid', '🧪', 'Рідини'], ['other', '📦', 'Інше']];
const pkCat = (k) => PK_CATS.find((c) => c[0] === k) || PK_CATS[PK_CATS.length - 1];
let PK = null;
/* shared list with a friend ("garage"): GAR = {id, code, emails:[…]} or null; GAR_OFF = the shared tables are not in Supabase yet */
let GAR = null, GAR_OFF = false;
const noTable = (e) => !!e && (e.code === '42P01' || e.code === 'PGRST205' || e.code === 'PGRST202' || /does not exist|Could not find/i.test(e.message || ''));
async function garageLoad() {
  GAR = null;
  const { data, error } = await sb.from('garage_members').select('garage_id').eq('user_id', USER.id).limit(1);
  if (error) { GAR_OFF = noTable(error); if (GAR_OFF) return null; throw error; }
  GAR_OFF = false;
  if (!data || !data.length) return null;
  const gid = data[0].garage_id;
  const [g, m] = await Promise.all([sb.from('garages').select('code').eq('id', gid).maybeSingle(), sb.from('garage_members').select('email,user_id').eq('garage_id', gid)]);
  GAR = { id: gid, code: (g.data && g.data.code) || '', emails: ((m.data || []).filter((x) => x.user_id !== USER.id).map((x) => x.email || '?')) };
  return GAR;
}
const pkSort = () => PK.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.id).localeCompare(String(a.id)));
async function personalParts() { const { data, error } = await sb.from('docs').select('id,data').eq('ns', 'parts'); if (error) throw error; return data || []; }
async function partsLoad() {
  if (!USER) return [];
  try { await garageLoad(); } catch (e) { GAR = null; }
  let rows;
  if (GAR) { const { data, error } = await sb.from('garage_parts').select('id,data').eq('garage_id', GAR.id); if (error) throw error; rows = data || []; }
  else rows = await personalParts();
  PK = rows.map((r) => Object.assign({ id: r.id }, r.data || {})); pkSort();
  return PK;
}
async function partSave(id, d) {
  const now = new Date().toISOString();
  const { error } = GAR ? await sb.from('garage_parts').upsert({ garage_id: GAR.id, id, data: d, updated_by: USER.id, updated_at: now })
    : await sb.from('docs').upsert({ user_id: USER.id, ns: 'parts', id, data: d, updated_at: now });
  if (error) throw error;
}
async function partDel(id) {
  const { error } = GAR ? await sb.from('garage_parts').delete().eq('garage_id', GAR.id).eq('id', id) : await sb.from('docs').delete().eq('ns', 'parts').eq('id', id);
  if (error) throw error;
}
/* my own parts go into the shared list (and leave the personal one, so nothing is doubled) */
async function movePersonalToGarage() {
  const mine = await personalParts(); if (!mine.length) return 0;
  const { error } = await sb.from('garage_parts').upsert(mine.map((r) => ({ garage_id: GAR.id, id: r.id, data: Object.assign({ by: USER.email }, r.data || {}), updated_by: USER.id })));
  if (error) throw error;
  await sb.from('docs').delete().eq('ns', 'parts').in('id', mine.map((r) => r.id));
  return mine.length;
}
async function garageRpc(fn, args) { const { data, error } = await sb.rpc(fn, args || {}); if (error) throw error; return typeof data === 'string' ? JSON.parse(data) : data; }
/* bottom sheet with several buttons → value of the pressed one, or null */
function pkSheet(title, text, btns, input) {
  return new Promise((res) => {
    if (!document.getElementById('tbx-dlg-css')) { const st = document.createElement('style'); st.id = 'tbx-dlg-css'; st.textContent = DLG_CSS; document.head.appendChild(st); }
    const bg = document.createElement('div'); bg.className = 'tbx-dlg' + (input ? ' kb' : '');
    bg.innerHTML = '<div class="bx" role="dialog" aria-modal="true"><div class="hd"></div><h3>' + esc(title) + '</h3>' + (text ? '<p>' + esc(text) + '</p>' : '') +
      (input ? '<input placeholder="' + esc(input.placeholder || '') + '" autocapitalize="characters" autocomplete="off" style="text-transform:uppercase;letter-spacing:.15em;font-weight:800;font-size:20px;text-align:center">' : '') +
      '<div class="bt" style="flex-direction:column">' + btns.map((b) => '<button type="button" data-v="' + esc(b[0]) + '" class="' + (b[2] || '') + '">' + esc(b[1]) + '</button>').join('') + '</div></div>';
    const inp = bg.querySelector('input');
    const done = (v) => { bg.remove(); res(v == null ? null : (inp ? { v, text: inp.value } : v)); };
    bg.addEventListener('click', (e) => { if (e.target === bg) done(null); const b = e.target.closest('button[data-v]'); if (b) done(b.getAttribute('data-v') || null); });
    if (inp) inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(btns[0][0]); });
    document.body.appendChild(bg); if (inp) inp.focus();
  });
}
async function garageFlow() {
  const sqlMsg = 'Спільний список ще не ввімкнений у хмарі. Один раз відкрий Supabase → SQL Editor, встав файл supabase/schema.sql з репозиторію і натисни Run. Після цього спробуй знову.';
  if (GAR_OFF) { await tbDialog({ title: '👥 Спільний список', text: sqlMsg, ok: 'Зрозуміло' }); return false; }
  try {
    if (GAR) {
      const who = GAR.emails.length ? 'Разом з: ' + GAR.emails.join(', ') + '.' : 'Друг ще не приєднався.';
      const a = await pkSheet('👥 Спільний список', who + ' Код для друга: ' + GAR.code + ' – він вводить його у себе: Кабінет → Запчастини → 👥.',
        [['copy', '📋 Скопіювати код'], ['leave', 'Вийти зі спільного списку', 'red'], ['', 'Закрити', 'no']]);
      if (a === 'copy') { try { await navigator.clipboard.writeText(GAR.code); tbxToast('Код ' + GAR.code + ' скопійовано', 2500); } catch (e) { tbDialog({ title: 'Код', value: GAR.code, ok: 'Готово' }); } }
      if (a === 'leave') {
        if (!(await tbDialog({ title: 'Вийти зі спільного списку?', text: 'Копія всіх запчастин залишиться в тебе в особистому списку. Друг і далі бачитиме спільний список.', ok: 'Вийти', cancel: 'Скасувати', danger: true }))) return false;
        const shared = (PK || []).slice(), gid = GAR.id;
        if (shared.length) { const { error } = await sb.from('docs').upsert(shared.map((x) => { const d = Object.assign({}, x); delete d.id; return { user_id: USER.id, ns: 'parts', id: x.id, data: d, updated_at: new Date().toISOString() }; })); if (error) throw error; }
        const { error } = await sb.from('garage_members').delete().eq('garage_id', gid).eq('user_id', USER.id); if (error) throw error;
        tbxToast('Ти вийшов зі спільного списку', 3000); return true;
      }
      return false;
    }
    const a = await pkSheet('👥 Спільний список з другом', 'Ви обидва бачите одні й ті самі запчастини і можете додавати, змінювати й видаляти. Твої вже записані запчастини перейдуть у спільний список.',
      [['new', '➕ Створити і отримати код'], ['join', '🔑 У мене є код друга', 'no'], ['', 'Скасувати', 'no']]);
    if (a === 'new') {
      const g = await garageRpc('create_garage'); await garageLoad(); const n = await movePersonalToGarage();
      await pkSheet('Готово ✓', 'Код для друга: ' + g.code + '. Він відкриває в додатку Кабінет → Запчастини → 👥 → «У мене є код друга» і вводить його.' + (n ? ' Твої запчастини (' + n + ') вже у спільному списку.' : ''),
        [['copy', '📋 Скопіювати код']]).then(async (v) => { if (v === 'copy') { try { await navigator.clipboard.writeText(g.code); tbxToast('Код скопійовано', 2000); } catch (e) {} } });
      return true;
    }
    if (a === 'join') {
      const r = await pkSheet('🔑 Код друга', 'Шість знаків, які дав тобі друг.', [['ok', 'Приєднатися'], ['', 'Скасувати', 'no']], { placeholder: 'ABC234' });
      if (!r || r.v !== 'ok') return false;
      const code = String(r.text || '').toUpperCase().replace(/[^A-Z0-9]/g, ''); if (code.length < 4) { tbxToast('Впиши код друга', 2500); return false; }
      try { await garageRpc('join_garage', { c: code }); } catch (e) { if (/garage_not_found/.test((e && e.message) || '')) { await tbDialog({ title: 'Код не знайдено', text: 'Перевір код «' + code + '» у друга і спробуй ще раз.', ok: 'Добре' }); return false; } throw e; }
      await garageLoad(); const n = await movePersonalToGarage();
      tbxToast('Ти у спільному списку ✓' + (n ? ' Твої ' + n + ' запч. додано' : ''), 3500); return true;
    }
  } catch (e) {
    if (noTable(e)) { GAR_OFF = true; await tbDialog({ title: '👥 Спільний список', text: sqlMsg, ok: 'Зрозуміло' }); }
    else tbDialog({ title: 'Не вдалося', text: (e && e.message) || String(e), ok: 'OK' });
  }
  return false;
}
function partsView(ov) {
  const main = ov.querySelector('.w'); main.style.display = 'none';
  const v = document.createElement('div'); v.className = 'w'; ov.appendChild(v); ov.scrollTop = 0;
  let q = '', cat = '', form = null, msg = '';
  const back = () => { v.remove(); main.style.display = ''; const el = ov.querySelector('#tbx-pk-n'); if (el && PK) el.textContent = PK.length ? String(PK.length) : ''; };
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };
  const eur = (x) => (x || x === 0) && x !== '' && !isNaN(+x) ? (+x).toFixed(2).replace('.', ',') + ' €' : '';
  const dmy = (d) => (d ? d.split('-').reverse().join('.') : '');
  const match = (x) => { if (cat && x.cat !== cat) return false; if (!q) return true;
    const t = [x.name, x.model, x.oe, x.spec, x.shop, x.note, pkCat(x.cat)[2]].join(' ').toLowerCase(); return q.toLowerCase().split(/\s+/).every((w) => t.indexOf(w) >= 0); };
  function formHtml() {
    const f = form, inp = (k, label, ph, extra) => `<div><label>${label}</label><input data-pk="${k}" value="${esc(f[k] || '')}" placeholder="${esc(ph || '')}"${extra || ''}></div>`;
    return `<div class="card"><h1 style="font-size:18px;margin:0 0 4px">${f.id ? '✏️ Редагувати' : '➕ Нова запчастина'}</h1>
      <label>Категорія</label><select data-pk="cat">${PK_CATS.map((c) => `<option value="${c[0]}"${f.cat === c[0] ? ' selected' : ''}>${c[1]} ${c[2]}</option>`).join('')}</select>
      ${inp('name', 'Що це', 'Передні гальмівні колодки')}
      ${inp('model', 'Виробник і модель / артикул', 'Bosch 0 986 494 xxx')}
      <div class="pk-g2">${inp('oe', 'OE-номер (оригінал)', 'необовʼязково')}${inp('spec', 'Характеристики', '5W-30, 4,8 л …')}</div>
      <div class="pk-g2">${inp('shop', 'Де купив', 'ATU, Autodoc …')}${inp('price', 'Ціна, €', '64,90', ' inputmode="decimal"')}</div>
      <div class="pk-g2">${inp('date', 'Дата', '', ' type="date"')}${inp('km', 'Пробіг, км', '123456', ' inputmode="numeric"')}</div>
      ${inp('url', 'Посилання на товар', 'https://…', ' type="url"')}
      <label>Примітка</label><textarea data-pk="note" placeholder="Підійшло без проблем, наступного разу брати те саме …">${esc(f.note || '')}</textarea>
      <button class="btn" data-pa="save">💾 Зберегти</button>
      <button class="btn" data-pa="cancel" style="background:#f3f1ec;color:#1c1d1f;margin-top:8px">Скасувати</button>
      <div class="msg" id="tbx-pk-m" style="color:#b87300"></div></div>`;
  }
  function itemHtml(x) {
    const c = pkCat(x.cat), d = [];
    if (x.spec) d.push(esc(x.spec)); if (x.oe) d.push('OE: <b>' + esc(x.oe) + '</b>');
    const buy = [x.shop ? esc(x.shop) : '', x.price !== '' && x.price != null ? '<b>' + esc(eur(x.price)) + '</b>' : '', dmy(x.date), x.km ? esc(Number(x.km).toLocaleString('de-AT')) + ' км' : ''].filter(Boolean);
    return `<div class="pk-it"><div class="pk-h"><div style="min-width:0"><div class="pk-c">${c[1]} ${esc(c[2])}</div><div class="pk-n">${esc(x.name || c[2])}</div></div>
      <div class="pk-act"><button data-pa="edit" data-id="${esc(x.id)}" title="Редагувати">✏️</button><button class="del" data-pa="del" data-id="${esc(x.id)}" title="Видалити">✕</button></div></div>
      ${x.model ? `<button class="pk-m" data-pa="copy" data-v="${esc(x.model)}" title="Скопіювати">📋 ${esc(x.model)}</button>` : ''}
      ${d.length ? '<div class="pk-d">' + d.join(' · ') + '</div>' : ''}
      ${buy.length ? '<div class="pk-d">🛒 ' + buy.join(' · ') + '</div>' : ''}
      ${x.url ? `<div class="pk-d"><a href="${esc(x.url)}" data-pa="url" style="color:#1d4f9c;font-weight:800">🔗 Відкрити товар</a></div>` : ''}
      ${x.note ? '<div class="pk-d">📝 ' + esc(x.note) + '</div>' : ''}
      ${GAR && x.by && x.by !== USER.email ? '<div class="pk-by">додав ' + esc(String(x.by).split('@')[0]) + '</div>' : ''}</div>`;
  }
  function draw() {
    if (form) { v.innerHTML = `<div class="pk-top"><button class="pk-back" data-pa="cancel">‹ Назад</button><h1>🔧 Запчастини</h1></div>` + formHtml(); return; }
    const L = PK || [], rows = L.filter(match), used = {}; L.forEach((x) => { used[x.cat || 'other'] = 1; });
    v.innerHTML = `<div class="pk-top"><button class="pk-back" data-pa="back">‹ Кабінет</button><h1>🔧 Запчастини</h1><button class="pk-add" data-pa="new">+ Додати</button></div>
      <div class="card" style="padding:12px 14px"><input id="tbx-pk-q" type="search" placeholder="Пошук: колодки, масло, Bosch …" value="${esc(q)}" autocomplete="off">
      <button class="pk-sh${GAR ? ' on' : ''}" data-pa="share"><span style="font-size:18px">👥</span><span>${GAR ? 'Спільний список' + (GAR.emails.length ? ' з ' + esc(GAR.emails.map((m) => m.split('@')[0]).join(', ')) : '') + '<small>Код для друга: ' + esc(GAR.code) + (GAR.emails.length ? '' : ' · друг ще не приєднався') + '</small>' : 'Поділитися з другом<small>Однакові машини? Ведіть один список разом</small>'}</span></button>
      ${L.length ? '<div class="pk-chips"><button data-pa="cat" data-c="" class="' + (cat ? '' : 'on') + '">Усі ' + L.length + '</button>' + PK_CATS.filter((c) => used[c[0]]).map((c) => `<button data-pa="cat" data-c="${c[0]}" class="${cat === c[0] ? 'on' : ''}">${c[1]} ${c[2]}</button>`).join('') + '</div>' : ''}</div>
      ${msg ? '<div class="msg" style="color:#178a4c;text-align:center;margin:0 0 8px">' + esc(msg) + '</div>' : ''}
      ${PK === null ? '<div class="pk-empty">⏳ Завантажую…</div>' : rows.length ? rows.map(itemHtml).join('') : L.length ? '<div class="pk-empty">Нічого не знайдено.</div>' : '<div class="pk-empty">Тут будуть запчастини, які ти купував для авто: точна модель, артикул, де купив і на якому пробігу. Наступного разу просто відкриєш і купиш те саме.<br><br><button class="pk-add" data-pa="new">+ Додати першу</button></div>'}`;
    const qi = v.querySelector('#tbx-pk-q');
    qi.addEventListener('input', () => { q = qi.value.trim(); const pos = qi.selectionStart; draw(); const n = v.querySelector('#tbx-pk-q'); n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) {} });
  }
  v.addEventListener('input', (e) => { const k = e.target.getAttribute && e.target.getAttribute('data-pk'); if (k && form) form[k] = e.target.value; });
  v.addEventListener('change', (e) => { const k = e.target.getAttribute && e.target.getAttribute('data-pk'); if (k && form) form[k] = e.target.value; });
  v.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-pa]'); if (!b) return; const a = b.getAttribute('data-pa');
    if (a === 'back') { back(); return; }
    if (a === 'new') { form = { cat: cat || 'brakes', date: today() }; msg = ''; draw(); ov.scrollTop = 0; return; }
    if (a === 'cancel') { form = null; draw(); return; }
    if (a === 'cat') { cat = b.getAttribute('data-c'); draw(); return; }
    if (a === 'share') { if (await garageFlow()) { PK = null; msg = ''; draw(); try { await partsLoad(); } catch (er) { PK = PK || []; } } draw(); return; }
    if (a === 'url') { e.preventDefault(); window.open(b.getAttribute('href'), isNative() ? '_system' : '_blank'); return; }
    if (a === 'copy') { const t = b.getAttribute('data-v'); try { await navigator.clipboard.writeText(t); tbxToast('Скопійовано: ' + t, 2500); } catch (er) { tbDialog({ title: 'Артикул', value: t, ok: 'Готово' }); } return; }
    const x = (PK || []).find((r) => r.id === b.getAttribute('data-id'));
    if (a === 'edit' && x) { form = Object.assign({}, x); if (form.price != null && form.price !== '') form.price = String(form.price).replace('.', ','); msg = ''; draw(); ov.scrollTop = 0; return; }
    if (a === 'del' && x) {
      if (!(await tbDialog({ title: 'Видалити запчастину?', text: (x.name || pkCat(x.cat)[2]) + (x.model ? ' – ' + x.model : ''), ok: 'Видалити', cancel: 'Скасувати', danger: true }))) return;
      try { await partDel(x.id); PK = PK.filter((r) => r.id !== x.id); msg = 'Видалено'; } catch (er) { msg = ''; tbxToast('Не вдалося видалити', 3000); } draw(); return; }
    if (a === 'save') {
      const m = v.querySelector('#tbx-pk-m'), f = form;
      if (!String(f.name || '').trim() && !String(f.model || '').trim()) { m.textContent = 'Впиши, що це, або модель / артикул.'; return; }
      const pr = String(f.price || '').trim().replace(',', '.'), price = pr === '' ? '' : (isNaN(parseFloat(pr)) ? '' : Math.round(parseFloat(pr) * 100) / 100);
      let url = String(f.url || '').trim(); if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url;
      const d = { cat: f.cat || 'other', name: String(f.name || '').trim(), model: String(f.model || '').trim(), oe: String(f.oe || '').trim(), spec: String(f.spec || '').trim(),
        shop: String(f.shop || '').trim(), price, date: f.date || '', km: String(f.km || '').replace(/\D/g, ''), url, note: String(f.note || '').trim(), by: f.by || USER.email };
      const id = f.id || 'p' + Date.now().toString(36);
      b.disabled = true; m.textContent = '⏳ Зберігаю…';
      try { await partSave(id, d); const nx = Object.assign({ id }, d); PK = (PK || []).filter((r) => r.id !== id).concat([nx]);
        PK.sort((a1, b1) => String(b1.date || '').localeCompare(String(a1.date || '')) || String(b1.id).localeCompare(String(a1.id)));
        form = null; msg = 'Збережено ✓'; draw(); ov.scrollTop = 0; }
      catch (er) { b.disabled = false; m.textContent = 'Не вдалося зберегти: ' + ((er && er.message) || er); }
    }
  });
  draw();
  partsLoad().then(() => { if (v.isConnected && !form) draw(); }).catch(() => { if (v.isConnected && !form) { PK = PK || []; msg = ''; v.querySelector('.pk-empty') && (v.querySelector('.pk-empty').textContent = 'Не вдалося завантажити – перевір інтернет.'); } });
}
/* "TB Transport · версія 1.123 · сторінки 8d685e8" – the app (APK) number and the pages' update */
async function showVersion(el) {
  if (!el) return;
  const parts = ['TB Transport'];
  try {
    if (isNative()) {
      const { App } = await import('@capacitor/app');
      const i = await Promise.race([App.getInfo(), new Promise((r) => setTimeout(() => r(null), 3000))]);
      parts.push(i && i.build ? 'версія 1.' + i.build : 'версія ?');
    }
  } catch (e) { parts.push('версія ?'); }
  const pv = (() => { try { return new URL(document.querySelector('script[src*="shim.js"]').src).searchParams.get('v') || ''; } catch (e) { return ''; } })();
  if (pv) parts.push('сторінки ' + pv.slice(0, 7));
  el.textContent = parts.join(' · ');
}
const CAB_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg>';
/* The "Кабінет" tab is added the moment the bottom menu appears (not after sign-in),
   so the menu never jumps from 4 to 5 tabs when you switch pages. */
/* close whatever is open inside the cabinet (its own «back» does the cleaning up) */
function cabHome(ov) {
  const main = ov.querySelector('.w');
  for (let i = 0; i < 5; i++) {
    const sub = [...ov.children].filter((x) => x !== main && x.classList.contains('w')).pop(); if (!sub) break;
    const b = sub.querySelector('[data-cv=back],[data-an=back],[data-ia=back],[data-pa=cancel],[data-pa=back],[data-x=back]');
    if (b) b.click(); else { sub.remove(); main.style.display = ''; } /* still loading */
  }
  ov.scrollTop = 0;
}
let CAB_ADDED = false;
function accountButton() {
  if (CAB_ADDED || PUBLIC) return; CAB_ADDED = true;
  let tab = null, prevOn = null;
  let navEl = null;
  function close() {
    document.documentElement.classList.remove('tbx-lock'); const ov = document.querySelector('.tbx-cab'); if (ov) ov.remove();
    if (navEl) navEl.querySelectorAll('a.on').forEach((x) => { if (x !== prevOn) x.classList.remove('on'); });
    if (prevOn) prevOn.classList.add('on');
  }
  window.tbHidden = () => { if (document.querySelector('.tbx-cab')) close(); };
  function attach(nav) {
    if (nav.querySelector('.tbx-tab')) return; navEl = nav;
    tab = document.createElement('a'); tab.className = 'tbx-tab'; tab.href = '#'; tab.innerHTML = '<span class="ic">' + CAB_ICON + '</span>Кабінет';
    tab.addEventListener('click', async (e) => {
      e.preventDefault();
      const op = document.querySelector('.tbx-cab'); if (op) { cabHome(op); return; } /* already here: its main page, never another tab */
      prevOn = nav.querySelector('a.on:not(.tbx-tab)'); if (prevOn) prevOn.classList.remove('on'); tab.classList.add('on');
      if (!USER) await READY; if (PUBLIC || !USER) { close(); return; }
      document.documentElement.classList.add('tbx-lock'); cabinet();
    });
    nav.addEventListener('click', (e) => {
      const a = e.target.closest('a'); if (!a || a === tab || !document.querySelector('.tbx-cab')) return;
      if (a.getAttribute('href')) { tab.classList.remove('on'); a.classList.add('on'); return; } /* going to another page: keep the cabinet until it opens */
      close(); e.preventDefault(); e.stopImmediatePropagation();
    }, true);
    nav.appendChild(tab); MK.addTab();
    window.addEventListener('pageshow', (e) => { if (e.persisted && document.querySelector('.tbx-cab')) close(); });
  }
  const found = document.getElementById('tbnav'); if (found) { attach(found); return; }
  const mo = new MutationObserver(() => { const n = document.getElementById('tbnav'); if (n) { mo.disconnect(); attach(n); } });
  mo.observe(document.documentElement, { childList: true, subtree: true });
}

/* ---------------- dialogs in the app's own style (instead of the grey Android boxes) ----------------
   tbDialog({title, text, ok, cancel, danger, input, placeholder, value}) → true/false, or the typed text / null */
const DLG_CSS = `
/* a dialog with a text field sits at the top, so the keyboard never covers it */
.tbx-dlg.kb{align-items:flex-start;padding:calc(10px + env(safe-area-inset-top)) 10px 10px;box-sizing:border-box}
.tbx-dlg.kb .bx{border-radius:22px;max-height:55vh;overflow-y:auto;overscroll-behavior:contain;padding-bottom:16px}.tbx-dlg.kb .hd{display:none}.tbx-dlg.kb h3{margin-top:10px}
.tbx-dlg.c{align-items:center;padding:16px;box-sizing:border-box;overscroll-behavior:contain}
.tbx-dlg.c .bx{border-radius:22px;max-height:82vh;overflow-y:auto;overscroll-behavior:contain;padding-bottom:16px}.tbx-dlg.c .hd{display:none}
.tbx-dlg .nw{margin:0 0 12px}.tbx-dlg .nw b{display:block;font-size:12px;font-weight:800;color:#8a8d92;text-transform:uppercase;letter-spacing:.05em;margin:12px 0 6px}
.tbx-dlg .nw div{font-size:14px;line-height:1.45;color:#1c1d1f;padding:8px 0;border-bottom:1px solid #efebe4}.tbx-dlg .nw div:last-child{border-bottom:0}
.tbx-dlg{position:fixed;inset:0;z-index:9800;background:rgba(20,20,22,.42);display:flex;align-items:flex-end;justify-content:center;animation:tbxf .15s ease-out}
.tbx-dlg .bx{width:100%;max-width:560px;background:#fff;border-radius:22px 22px 0 0;padding:8px 16px calc(16px + env(safe-area-inset-bottom));box-sizing:border-box;font-family:Manrope,system-ui,-apple-system,Roboto,sans-serif;color:#1c1d1f;animation:tbxu .22s cubic-bezier(.2,.8,.2,1)}
.tbx-dlg .hd{width:40px;height:4px;border-radius:4px;background:#dcd8d0;margin:4px auto 14px}
.tbx-dlg h3{margin:0 0 6px;font-size:18px;font-weight:800}
.tbx-dlg p{margin:0 0 12px;color:#6b6e73;font-size:14px;line-height:1.45;overflow-wrap:anywhere;white-space:pre-line}
.tbx-dlg input{width:100%;box-sizing:border-box;height:48px;font:inherit;font-size:15px;padding:0 12px;border:1px solid #e6e2da;border-radius:12px;background:#fff;color:#1c1d1f;margin-bottom:4px}
.tbx-dlg .bt{display:flex;gap:10px;margin-top:12px}
.tbx-dlg button{flex:1;height:50px;border-radius:14px;border:0;font:inherit;font-weight:800;font-size:15px;cursor:pointer;background:#1c1d1f;color:#fff}
.tbx-dlg button.no{background:#f3f1ec;color:#1c1d1f}
.tbx-dlg button.red{background:#c93c3c;color:#fff}`;
/* «Видалити акаунт» – Google Play requires it in the app. Two confirmations, then: stop location sharing,
   remove own files in Storage, delete the account with all cloud data (RPC tb_delete_me), clear this phone's cache. */
async function deleteAccount() {
  if (!(await tbDialog({ title: 'Видалити акаунт?', text: 'Назавжди буде видалено акаунт і всі дані в хмарі: поїздки, витрати, клієнтів, статус, групи, вантажі й налаштування.\nФайли у твоєму Google Drive залишаться.\nЦе не можна скасувати.', ok: 'Далі', cancel: 'Скасувати', danger: true }))) return;
  const mail = String((USER && USER.email) || '').trim().toLowerCase();
  const typed = await tbDialog({ title: 'Підтвердь видалення', text: 'Введи свій e-mail, щоб підтвердити.', input: '', placeholder: mail, ok: 'Видалити назавжди', cancel: 'Скасувати', danger: true });
  if (typed === null) return;
  if (mail && String(typed).trim().toLowerCase() !== mail) { await tbDialog({ title: 'E-mail не збігається', text: 'Акаунт не видалено.', ok: 'OK' }); return; }
  try { await nbStop(); } catch (e) {}
  try {
    const { data } = await sb.storage.from('assets').list(USER.id, { limit: 1000 });
    if (data && data.length) await sb.storage.from('assets').remove(data.map((f) => USER.id + '/' + f.name));
  } catch (e) {}
  const { error } = await sb.rpc('tb_delete_me');
  if (error) { await tbDialog({ title: 'Не вдалося видалити', text: (isNetErr(error) ? 'Немає інтернету. ' : '') + 'Спробуй ще раз пізніше.', ok: 'OK' }); return; }
  await tbDialog({ title: 'Акаунт видалено', text: 'Усі твої дані в хмарі видалено.', ok: 'OK', center: true, modal: true });
  try { await sb.auth.signOut({ scope: 'local' }); } catch (e) {}
  try { const keep = localStorage.getItem('tb_lang'); localStorage.clear(); if (keep) localStorage.setItem('tb_lang', keep); } catch (e) {}
  try { indexedDB.deleteDatabase('tb-offline'); } catch (e) {}
  reloadAll();
}

function tbDialog(o) {
  return new Promise((res) => {
    if (!document.getElementById('tbx-dlg-css')) { const st = document.createElement('style'); st.id = 'tbx-dlg-css'; st.textContent = DLG_CSS; document.head.appendChild(st); }
    const bg = document.createElement('div'); bg.className = 'tbx-dlg' + (o.input !== undefined ? ' kb' : o.center ? ' c' : '');
    const hasIn = o.input !== undefined || o.value !== undefined;
    bg.innerHTML = '<div class="bx" role="dialog" aria-modal="true"><div class="hd"></div>' + (o.title ? '<h3>' + esc(o.title) + '</h3>' : '') + (o.text ? '<p>' + esc(o.text) + '</p>' : '') + (o.html || '') +
      (hasIn ? '<input type="' + (o.value !== undefined ? 'text' : 'url') + '"' + (o.value !== undefined ? ' readonly' : '') + ' placeholder="' + esc(o.placeholder || '') + '">' : '') +
      '<div class="bt">' + (o.cancel ? '<button type="button" class="no" data-r="0">' + esc(o.cancel) + '</button>' : '') + '<button type="button" class="' + (o.danger ? 'red' : '') + '" data-r="1">' + esc(o.ok || 'OK') + '</button></div></div>';
    const inp = hasIn ? bg.querySelector('input') : null; /* fields inside o.html keep their own values */ if (inp) inp.value = o.value !== undefined ? o.value : o.input || '';
    /* the page behind must not scroll while a dialog is open */
    const de = document.documentElement, bd = document.body, keep = [de.style.overflow, bd.style.overflow];
    de.style.overflow = 'hidden'; bd.style.overflow = 'hidden';
    const done = (r) => { bg.remove(); if (!document.querySelector('.tbx-dlg')) { de.style.overflow = keep[0]; bd.style.overflow = keep[1]; } res(o.input !== undefined ? (r ? inp.value : null) : r); };
    bg.addEventListener('touchmove', (e) => { if (!e.target.closest('.bx')) e.preventDefault(); }, { passive: false });
    bg.addEventListener('click', (e) => { if (e.target === bg) { if (!o.modal) done(false); return; } const b = e.target.closest('button[data-r]'); if (b) done(b.getAttribute('data-r') === '1'); });
    if (inp) inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') done(true); });
    document.body.appendChild(bg);
    if (inp && o.value !== undefined) { inp.focus(); inp.select(); } else if (inp) inp.focus();
  });
}

/* ---------------- typing: the field moves up, so the phone keyboard (about the lower half) never hides it ----------------
   Works for every page and the Кабінет; extra space at the end lets even the last field move up. */
(function keepFieldVisible() {
  let coarse = false; try { coarse = matchMedia('(pointer: coarse)').matches; } catch (e) {} if (!coarse) return;
  const NO = /^(checkbox|radio|file|button|submit|reset|range|color|date|time|month|week|datetime-local|hidden)$/;
  const typed = (el) => el && !el.readOnly && !el.disabled && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && !NO.test(el.type)));
  const st = document.createElement('style'); st.textContent = 'html.tbx-typing:not(.tbx-lock) body::after{content:"";display:block;height:55vh}html.tbx-typing .tbx-cab::after,html.tbx-typing .tbx-ov::after{content:"";display:block;height:55vh;flex:none}';
  (document.head || document.documentElement).appendChild(st);
  let full = 0, off = null, t = null;
  document.addEventListener('focusin', (ev) => {
    const el = ev.target; if (!typed(el) || el.closest('.tbx-dlg,.mpk')) return;
    clearTimeout(off); clearTimeout(t);
    const cl = document.documentElement.classList; if (!full || !cl.contains('tbx-typing')) full = window.innerHeight; /* the whole screen, measured before the keyboard opens */
    cl.add('tbx-typing');
    t = setTimeout(() => { /* after the keyboard is up */
      if (document.activeElement !== el) return;
      const r = el.getBoundingClientRect(); if (r.top >= 60 && r.bottom <= full * 0.42) return;
      const box = el.closest('.tbx-cab,.tbx-ov'), by = r.top - Math.min(110, full * 0.15);
      (box || window).scrollBy({ top: by, behavior: 'smooth' });
    }, 320);
  });
  document.addEventListener('focusout', () => { clearTimeout(off); off = setTimeout(() => { if (!typed(document.activeElement)) document.documentElement.classList.remove('tbx-typing'); }, 250); });
})();
/* ---------------- dropdowns: app-style bottom sheet instead of the Android picker ---------------- */
const SHEET_CSS = `
*{-webkit-tap-highlight-color:transparent}
select{-webkit-appearance:none;appearance:none;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='%236b6e73' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 9l6 6 6-6'/%3E%3C/svg%3E")!important;background-repeat:no-repeat!important;background-position:right 12px center!important;background-size:16px!important;padding-right:36px!important}
.tbx-sh-bg{position:fixed;inset:0;z-index:9600;background:rgba(20,20,22,.42);display:flex;align-items:flex-end;justify-content:center;animation:tbxf .15s ease-out}.tbx-sh-bg:not(.tbx-files){z-index:10050} /* above everything, the sign-in screen (9999) too */
#tbx-lang0{width:100%;height:36px;font:inherit;font-size:14px;font-weight:700;padding:0 28px 0 10px;border-radius:10px;border:1px solid rgba(128,128,128,.35);background:transparent;color:inherit;cursor:pointer;-webkit-appearance:none;appearance:none;background-image:linear-gradient(45deg,transparent 50%,currentColor 50%),linear-gradient(135deg,currentColor 50%,transparent 50%);background-position:calc(100% - 15px) 15px,calc(100% - 10px) 15px;background-size:5px 5px;background-repeat:no-repeat}
.tbx-sh{width:100%;max-width:560px;max-height:72vh;overflow-y:auto;overscroll-behavior:contain;background:#fff;border-radius:22px 22px 0 0;padding:8px 10px calc(14px + env(safe-area-inset-bottom));box-sizing:border-box;font-family:Manrope,system-ui,-apple-system,Roboto,sans-serif;color:#1c1d1f;animation:tbxu .22s cubic-bezier(.2,.8,.2,1)}
.tbx-sh .hd{width:40px;height:4px;border-radius:4px;background:#dcd8d0;margin:4px auto 12px}
.tbx-sh .tt{font-weight:800;font-size:16px;margin:0 8px 8px}
.tbx-sh .gr{font-size:12px;font-weight:800;color:#8a8d92;text-transform:uppercase;letter-spacing:.06em;margin:12px 8px 4px}
.tbx-sh button{display:flex;width:100%;align-items:center;gap:10px;min-height:52px;padding:8px 12px;border:0;border-radius:14px;background:none;font:inherit;font-weight:700;font-size:15px;color:#1c1d1f;text-align:left;line-height:1.3}
.tbx-sh button span{flex:1}
.tbx-sh button.on{background:#f3f1ec}
.tbx-sh button.on::after{content:'';width:20px;height:20px;flex:none;border-radius:50%;background:#1c1d1f url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' stroke='white' stroke-width='3' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M6 12l4 4 8-8'/%3E%3C/svg%3E") center/14px no-repeat}
.tbx-sh button:disabled{opacity:.4}
.tbx-sh button:active{background:#efebe4}
@keyframes tbxf{from{opacity:0}to{opacity:1}}@keyframes tbxu{from{transform:translateY(40px);opacity:.6}to{transform:none;opacity:1}}`;
function selectTitle(sel) {
  if (sel.id) { const l = document.querySelector('label[for="' + sel.id + '"]'); if (l) return l.textContent.trim(); }
  let p = sel.previousElementSibling; if (p && p.tagName === 'LABEL') return p.textContent.trim();
  const par = sel.parentElement; if (par) { const l = par.querySelector(':scope > label'); if (l) return l.textContent.trim(); }
  return '';
}
function openSheet(sel) {
  if (document.querySelector('.tbx-sh-bg:not(.tbx-files)')) return;
  const bg = document.createElement('div'); bg.className = 'tbx-sh-bg';
  const sh = document.createElement('div'); sh.className = 'tbx-sh'; sh.setAttribute('role', 'listbox');
  const t = selectTitle(sel);
  sh.innerHTML = '<div class="hd"></div>' + (t ? '<div class="tt">' + esc(t) + '</div>' : '');
  const add = (o) => { const b = document.createElement('button'); b.type = 'button'; b.innerHTML = '<span>' + esc(o.textContent) + '</span>'; if (o.selected) b.className = 'on'; b.disabled = o.disabled;
    b.onclick = () => { close(); if (sel.value !== o.value) { sel.value = o.value; sel.dispatchEvent(new Event('input', { bubbles: true })); sel.dispatchEvent(new Event('change', { bubbles: true })); } }; sh.appendChild(b); };
  [].forEach.call(sel.children, (c) => { if (c.tagName === 'OPTGROUP') { const g = document.createElement('div'); g.className = 'gr'; g.textContent = c.label; sh.appendChild(g); [].forEach.call(c.children, add); } else if (c.tagName === 'OPTION' && !c.hidden) add(c); });
  function close() { bg.remove(); document.removeEventListener('keydown', key); }
  function key(e) { if (e.key === 'Escape') close(); }
  bg.addEventListener('click', (e) => { if (e.target === bg) close(); }); document.addEventListener('keydown', key);
  bg.appendChild(sh); document.body.appendChild(bg);
  const on = sh.querySelector('button.on'); if (on) on.scrollIntoView({ block: 'center' });
}
function nicerSelects() {
  let last = 0;
  const pick = (e) => { const s = e.target && e.target.closest ? e.target.closest('select') : null; if (!s || s.disabled || s.multiple) return null; return s; };
  /* open only on a real tap: a touch that turns into scrolling (moves, or the browser cancels it) does nothing */
  let down = null;
  document.addEventListener('pointerdown', (e) => { const s = pick(e); down = s ? { s, x: e.clientX, y: e.clientY, id: e.pointerId, t: Date.now() } : null; }, true);
  document.addEventListener('pointermove', (e) => { if (down && e.pointerId === down.id && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) down = null; }, true);
  document.addEventListener('pointercancel', () => { down = null; }, true);
  window.addEventListener('scroll', () => { down = null; }, true);
  document.addEventListener('pointerup', (e) => {
    const d = down; down = null; if (!d || e.pointerId !== d.id) return;
    const s = pick(e); if (s !== d.s || Date.now() - d.t > 700) return;
    e.preventDefault(); s.blur(); if (Date.now() - last > 400) { last = Date.now(); openSheet(s); }
  }, true);
  ['mousedown', 'click', 'touchend'].forEach((ev) => document.addEventListener(ev, (e) => { if (pick(e)) { e.preventDefault(); } }, { capture: true, passive: false }));
  document.addEventListener('keydown', (e) => { const s = pick(e); if (s && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openSheet(s); } }, true);
}

/* ---------------- short messages and photo helpers ---------------- */
function tbxToast(t, ms) {
  let e = document.getElementById('tbx-toast');
  if (!e) { e = document.createElement('div'); e.id = 'tbx-toast'; e.style.cssText = 'position:fixed;left:50%;bottom:calc(92px + env(safe-area-inset-bottom));transform:translateX(-50%);background:#1c1d1f;color:#fff;font:700 14px/1.35 Manrope,system-ui,sans-serif;padding:11px 16px;border-radius:12px;z-index:9700;max-width:90vw;text-align:center;box-shadow:0 6px 20px rgba(0,0,0,.25)'; document.body.appendChild(e); }
  e.textContent = t; e.style.display = ''; clearTimeout(e._t); if (ms !== 0) e._t = setTimeout(() => { e.style.display = 'none'; }, ms || 3500);
}
function fileB64(blob) { return new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result).split(',')[1] || ''); r.onerror = rej; r.readAsDataURL(blob); }); }
function shrinkPhoto(file) {
  return new Promise((res) => {
    const url = URL.createObjectURL(file), img = new Image();
    img.onload = () => { const M = 2000, w = img.naturalWidth, h = img.naturalHeight, k = Math.min(1, M / Math.max(w, h)); const cv = document.createElement('canvas'); cv.width = Math.round(w * k); cv.height = Math.round(h * k);
      const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url); cv.toBlob((b) => res(b || file), 'image/jpeg', 0.82); };
    img.onerror = () => { URL.revokeObjectURL(url); res(file); }; img.src = url;
  });
}
/* ---------------- photo / scan picker: camera, gallery or files ---------------- */
let PICK_PASS = null;
const nativeClick = HTMLInputElement.prototype.click;
function wantsChooser(inp) {
  if (!inp || inp.tagName !== 'INPUT' || inp.type !== 'file') return null;
  if (PICK_PASS === inp) return null; /* our own second click: let Android open it */
  const acc = inp.dataset.tbxAcc != null ? inp.dataset.tbxAcc : (inp.getAttribute('accept') || '');
  if (!/image/i.test(acc)) return null; /* JSON import etc. – normal picker */
  inp.dataset.tbxAcc = acc; return acc;
}
function photoChooser() {
  /* pages open their hidden inputs with input.click() */
  HTMLInputElement.prototype.click = function () { const acc = wantsChooser(this); if (acc == null) { if (PICK_PASS === this) PICK_PASS = null; return nativeClick.call(this); } chooserSheet(this, acc); };
  /* a tap straight on a visible file field */
  document.addEventListener('click', (ev) => {
    if (!ev.isTrusted) return; const acc = wantsChooser(ev.target); if (acc == null) return;
    ev.preventDefault(); ev.stopImmediatePropagation(); chooserSheet(ev.target, acc);
  }, true);
}
function chooserSheet(inp, acc) {
  {
    if (document.querySelector('.tbx-sh-bg:not(.tbx-files)')) return;
    const bg = document.createElement('div'); bg.className = 'tbx-sh-bg';
    const sh = document.createElement('div'); sh.className = 'tbx-sh';
    sh.innerHTML = '<div class="hd"></div><div class="tt">Додати фото чи скан</div>' +
      (docScanOn() ? '<button type="button" data-k="doc" style="border:1.5px solid var(--ink,#1c1d1f)"><span>📄 Сканувати документ<small style="display:block;font-weight:600;font-size:12px;color:#6b6e73;margin-top:2px">' + tr('Сам знайде аркуш, обріже й вирівняє – чек, CMR') + '</small></span></button>' : '') +
      '<button type="button" data-k="cam"><span>📷 Сфотографувати</span></button>' +
      '<button type="button" data-k="gal"><span>🖼 З галереї</span></button>' +
      '<button type="button" data-k="file"><span>📁 З файлів (фото, PDF)</span></button>' +
      (hasScanner() ? '<button type="button" data-k="scan"><span>🖨 Зі сканера (Canon, USB-C)</span></button>' : '');
    const close = () => bg.remove();
    bg.addEventListener('click', (e) => { if (e.target === bg) close(); });
    sh.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-k]'); if (!b) return; const k = b.getAttribute('data-k'); close();
      if (k === 'scan') { scanFlow(inp); return; }
      if (k === 'doc') { docScanFlow(inp); return; }
      if (k === 'cam') { inp.setAttribute('accept', 'image/*'); inp.setAttribute('capture', 'environment'); }
      else if (k === 'gal') { inp.setAttribute('accept', 'image/*'); inp.removeAttribute('capture'); }
      else { inp.setAttribute('accept', acc || 'image/*,application/pdf'); inp.removeAttribute('capture'); }
      PICK_PASS = inp; nativeClick.call(inp); PICK_PASS = null;
    });
    bg.appendChild(sh); document.body.appendChild(bg);
  }
}

/* ---------------- 🖨 scanner (Canon LiDE 210 over USB-C, native TbScanner plugin) ---------------- */
/* only in an APK that has the plugin (older APKs get the option after updating) */
const scanCap = () => { try { if (TOP && TOP.Capacitor && TOP.Capacitor.isPluginAvailable) return TOP.Capacitor; } catch (e) {} return window.Capacitor; };
/* the Canon scanner is the app owner's own tool: the button shows only for him (answer kept, checked again at each start) */
let OWNER = (() => { try { return localStorage.getItem('tb_owner') === '1'; } catch (e) { return false; } })(), ownerAsked = false;
function ownerCheck() { if (ownerAsked || !USER) return; ownerAsked = true; sb.rpc('is_app_admin').then(({ data, error }) => { if (error) return; OWNER = data === true; try { localStorage.setItem('tb_owner', OWNER ? '1' : ''); } catch (e) {} }).catch(() => {}); }
const hasScanner = () => { ownerCheck(); if (!OWNER) return false; try { const C = scanCap(); return !!(C && C.isNativePlatform && C.isNativePlatform() && C.isPluginAvailable('TbScanner')); } catch (e) { return false; } };
function b64File(b64, name, mime) {
  const bin = atob(b64), u = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
  return new File([u], name, { type: mime || 'image/jpeg' });
}
async function scanFlow(inp) {
  const files = [];
  for (;;) {
    tbxToast('⏳ Сканую… ' + (files.length ? 'сторінка ' + (files.length + 1) : 'перший скан до хвилини (калібрування)'), 0);
    let r;
    try { r = await scanCap().nativePromise('TbScanner', 'scan', { dpi: 200, color: true }); }
    catch (e) {
      tbxToast('', 1);
      const code = e && e.code, msg = (e && (e.message || e.errorMessage)) || String(e);
      const showLog = code === 'SCAN' || code === 'ERROR' || code === 'USB';
      const copy = await tbDialog({ title: '🖨 Сканер', text: msg, ok: 'Зрозуміло', cancel: showLog ? 'Скопіювати журнал' : undefined });
      if (showLog && copy === false) {
        try { const l = await scanCap().nativePromise('TbScanner', 'log', {}); await navigator.clipboard.writeText(l.text || ''); tbxToast('Журнал скопійовано'); } catch (x) { tbxToast('Не вдалося скопіювати журнал'); }
      }
      break;
    }
    files.push(b64File(r.base64, r.name, r.mime));
    tbxToast('', 1);
    if (!inp.multiple) break;
    const more = await tbDialog({ title: '✓ Скановано сторінок: ' + files.length, text: 'Поклади наступну сторінку і натисни «Ще сторінку», або «Готово», щоб надіслати.', ok: 'Ще сторінку', cancel: 'Готово' });
    if (!more) break;
  }
  if (!files.length) return;
  const dt = new DataTransfer(); files.forEach((f) => dt.items.add(f));
  inp.files = dt.files;
  inp.dispatchEvent(new Event('change', { bubbles: true }));
}

/* ---------------- 📄 document scan on the phone (ML Kit Document Scanner in the app, TbDocScan): finds the sheet, crops,
   straightens and cleans it like a scanner – receipts, CMR. Free, runs on the phone. Older APKs and the website keep the usual photo. */
const docScanOn = () => { try { const C = scanCap(); return !!(C && C.isNativePlatform && C.isNativePlatform() && C.isPluginAvailable('TbDocScan')); } catch (e) { return false; } };
/* → array of JPEG files; [] when the person cancelled; null when this phone can't (no Play services, too little memory) */
async function docScan(pages) {
  try {
    const r = await scanCap().nativePromise('TbDocScan', 'scan', { pages: pages || 1, gallery: true });
    const stamp = new Date().toISOString().slice(0, 19).replace(/[-:T]/g, '');
    return (r && r.pages || []).map((d, i) => b64File(String(d).split(',')[1] || '', 'scan-' + stamp + '-' + (i + 1) + '.jpg', 'image/jpeg'));
  } catch (e) {
    const m = String((e && (e.message || e.code)) || e);
    if (/busy/.test(m)) return [];
    tbxToast(/unsupported|UNSUPPORTED/i.test(m) ? tr('Сканер документів на цьому телефоні недоступний – зроби звичайне фото.') : tr('Сканер не відкрився') + ': ' + m, 5000);
    return null;
  }
}
async function docScanFlow(inp) {
  const files = await docScan(inp.multiple ? 10 : 1);
  if (files === null) { inp.setAttribute('accept', 'image/*'); inp.setAttribute('capture', 'environment'); PICK_PASS = inp; nativeClick.call(inp); PICK_PASS = null; return; }
  if (!files.length) return;
  const dt = new DataTransfer(); files.forEach((f) => dt.items.add(f));
  inp.files = dt.files;
  inp.dispatchEvent(new Event('change', { bubbles: true }));
}

/* ---------------- loader: any data request (Supabase, TomTom …) ---------------- */
let LOADN = 0, loadT = null, pillT = null;
function loadUI(on) {
  let bar = document.getElementById('tbx-load'), pill = document.getElementById('tbx-loadpill');
  if (!bar && document.body) {
    bar = document.createElement('div'); bar.id = 'tbx-load'; document.body.appendChild(bar);
    pill = document.createElement('div'); pill.id = 'tbx-loadpill'; pill.textContent = 'Завантажую дані…'; document.body.appendChild(pill);
  }
  if (!bar) return;
  clearTimeout(loadT); clearTimeout(pillT);
  if (on) {
    loadT = setTimeout(() => bar.classList.add('on'), 250);          /* quick answers: no flicker */
    pillT = setTimeout(() => pill.classList.add('on'), 1200);        /* slow ones: clear message */
  } else { bar.classList.remove('on'); pill.classList.remove('on'); }
}
var BG_QUIET = 0; /* >0: background work, no loading bar */
(function loadWatch() {
  const of = window.fetch; if (!of || of._tbx) return;
  const quiet = (u) => /api\.github\.com|\/realtime\/|google-analytics/.test(u);
  const f = function (input, init) {
    const u = String((input && input.url) || input || '');
    if (BG_QUIET > 0 || quiet(u)) return of.apply(this, arguments);
    if (LOADN++ === 0) loadUI(true);
    const done = () => { if (--LOADN <= 0) { LOADN = 0; loadUI(false); } };
    let p; try { p = of.apply(this, arguments); } catch (e) { done(); throw e; }
    return Promise.resolve(p).then((r) => { done(); return r; }, (e) => { done(); throw e; });
  };
  f._tbx = true; window.fetch = f;
})();
/* «…» / «Завантажую…» placeholders get a spinner */
const SPIN_RE = /^(…|\.\.\.|⏳.*|Завантаж[^.!?]{0,30}…|[^.!?]{0,40}(ще завантажується|рахує|будую|шукаю)[^.!?]{0,30}…)$/i;
function spinScan(root) {
  document.querySelectorAll('.tbx-spin').forEach((el) => {
    const t = (el.textContent || '').trim();
    if (el.children.length || !SPIN_RE.test(t)) el.classList.remove('tbx-spin');
  });
  (root || document.body).querySelectorAll('div,span,p,td,b,em,small').forEach((el) => {
    if (el.children.length || el.classList.contains('tbx-spin') || el.closest('#tbx-loadpill')) return;
    const t = (el.textContent || '').trim();
    if (t && t.length < 90 && SPIN_RE.test(t)) el.classList.add('tbx-spin');
  });
}

/* ---------------- ✕ in address fields: clear with one tap ---------------- */
const ADDR_SEL = ['[data-c="from"]', '[data-c="to"]', '[data-o="from"]', '[data-o="to"]', '[data-g="from"]', '[data-g="to"]',
  '[data-k="currentLocation"]', '[data-k="freeCity"]', '[data-pk="from"]', '[data-pk="to"]',
  '[data-j="from"]', '[data-j="to"]', '[data-j="fromA"]', '[data-j="toA"]', '[data-f="vendor"]', '#pf', '#pt', '#pv']
  .map((x) => 'input' + x).join(',');
const CLR = new Set();
function clrPlace(inp) {
  const b = inp._tbxClr; if (!b) return;
  if (!inp.isConnected) { CLR.delete(inp); b.remove(); return; }
  b.hidden = !inp.value || inp.disabled || inp.readOnly || !inp.offsetWidth;
  if (b.hidden) return;
  b.style.top = (inp.offsetTop + inp.offsetHeight / 2) + 'px';
  b.style.left = (inp.offsetLeft + inp.offsetWidth - 38) + 'px';
}
function clrInput(inp) {
  inp.focus();
  /* execCommand gives a real (trusted) input event, so the pages reset their saved place too */
  try { inp.select(); document.execCommand('delete'); } catch (e) {}
  if (inp.value) { inp.value = ''; inp.dispatchEvent(new Event('input', { bubbles: true })); }
  inp.dispatchEvent(new Event('change', { bubbles: true }));
  clrPlace(inp);
}
function clrAttach(inp) {
  if (inp._tbxClr || !inp.parentElement) return;
  const par = inp.parentElement;
  if (getComputedStyle(par).position === 'static') par.style.position = 'relative';
  const b = document.createElement('button');
  b.type = 'button'; b.className = 'tbx-clr'; b.textContent = '✕'; b.setAttribute('aria-label', 'Очистити поле'); b.tabIndex = -1;
  b.addEventListener('pointerdown', (e) => e.preventDefault());
  b.addEventListener('mousedown', (e) => e.preventDefault());
  b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); clrInput(inp); });
  inp.insertAdjacentElement('afterend', b);
  inp.style.paddingRight = '42px';
  inp._tbxClr = b; CLR.add(inp);
  ['input', 'change', 'focus', 'blur'].forEach((ev) => inp.addEventListener(ev, () => setTimeout(() => clrPlace(inp), 0)));
  clrPlace(inp);
}
(function clrInit() {
  let q = 0;
  const scan = () => { q = 0; document.querySelectorAll(ADDR_SEL).forEach(clrAttach); CLR.forEach(clrPlace); spinScan(); };
  const go = () => {
    scan();
    new MutationObserver(() => { if (!q) q = requestAnimationFrame(scan); }).observe(document.body, { childList: true, subtree: true, characterData: true });
    setInterval(() => CLR.forEach(clrPlace), 700);   /* value set by a suggestion pick, layout changes */
    window.addEventListener('resize', () => CLR.forEach(clrPlace));
  };
  if (document.body) go(); else document.addEventListener('DOMContentLoaded', go);
})();

/* ---------------- profile (per-user settings outside the pages) ---------------- */
let PROFILE = {};
async function loadProfile() {
  ownerCheck();
  const { data, error } = await sb.from('docs').select('data').eq('ns', '_profile').eq('id', 'me').maybeSingle();
  if (error && isNetErr(error)) PROFILE = (await OFF.get('profile')) || {};
  else { PROFILE = (data && data.data) || {}; OFF.set('profile', PROFILE); }
}
async function saveProfile(patch) {
  PROFILE = Object.assign({}, PROFILE, patch);
  await sb.from('docs').upsert({ user_id: USER.id, ns: '_profile', id: 'me', data: PROFILE });
}

/* ---------------- offline: copies on the phone + a queue of changes made without internet ----------------
   Everything the pages show is also kept in IndexedDB. A change made without connection is saved there,
   shown at once, and sent to the cloud as soon as the connection is back (all tabs share one queue). */
const OFF = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('tb-offline', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('kv');
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const tx = async (mode, fn) => { const db = await open(); return new Promise((res, rej) => { const t = db.transaction('kv', mode); const st = t.objectStore('kv'); const out = fn(st); t.oncomplete = () => res(out && out.result); t.onerror = () => rej(t.error); }); };
  const get = (k) => tx('readonly', (s) => s.get(k)).catch(() => undefined);
  const set = (k, v) => tx('readwrite', (s) => s.put(v, k)).catch(() => {});
  const lock = (fn) => (navigator.locks && navigator.locks.request ? navigator.locks.request('tb-queue', fn) : fn());
  const key = (k) => 'u:' + (USER ? USER.id : '-') + ':' + k;
  return {
    get: (k) => get(key(k)), set: (k, v) => set(key(k), v),
    async queue() { return (await get(key('queue'))) || []; },
    async push(op) { await lock(async () => { const q = (await get(key('queue'))) || []; q.push(Object.assign({ at: Date.now() }, op)); await set(key('queue'), q); }); },
    async take(fn) { return lock(async () => { const q = (await get(key('queue'))) || []; if (!q.length) return 0; const left = await fn(q); await set(key('queue'), left); return q.length - left.length; }); }
  };
})();
const isNetErr = (e) => navigator.onLine === false || /failed to fetch|networkerror|network request failed|load failed|fetch failed|timeout|aborted|err_internet|err_name_not_resolved/i.test(String((e && (e.message || e.code || e.details)) || e || ''));
let QTOAST = 0;
function queuedToast() { if (Date.now() - QTOAST > 20000) { QTOAST = Date.now(); tbxToast('📴 Без інтернету – збережено на телефоні, відправлю, коли з\'явиться зв\'язок', 5000); } }
/* apply waiting changes of one page on top of what the cloud returned, so nothing "disappears" before it is sent */
async function withPending(ns, rows) {
  const q = await OFF.queue(); if (!q.length) return rows;
  const m = new Map(rows.map((r) => [r.id, r.data]));
  q.forEach((op) => { if (op.ns !== ns) return; if (op.t === 'del') m.delete(op.id); else if (op.t === 'put') m.set(op.id, op.data); });
  return Array.from(m, ([id, data]) => ({ id, data }));
}
/* entries that were waiting on the old address (arrive.js) join this phone's queue */
async function queueArrived() {
  const j = localStorage.getItem('tb_q_in'); if (!j) return; localStorage.removeItem('tb_q_in');
  for (const op of (JSON.parse(j)[USER.id] || [])) if (op && /^(put|del|status)$/.test(op.t)) await OFF.push(op);
  setTimeout(flushQueue, 1500);
}
async function flushQueue() {
  if (!USER || navigator.onLine === false) return;
  let sent = 0;
  try {
    await sb.auth.getSession(); /* refreshes the sign-in if it ran out while offline */
    sent = await OFF.take(async (q) => {
      for (let i = 0; i < q.length; i++) {
        const op = q[i]; let error = null;
        if (op.t === 'put') ({ error } = await sb.from('docs').upsert({ user_id: USER.id, ns: op.ns, id: op.id, data: op.data, updated_at: new Date(op.at).toISOString() }));
        else if (op.t === 'del') ({ error } = await sb.from('docs').delete().eq('ns', op.ns).eq('id', op.id).eq('user_id', USER.id));
        else if (op.t === 'status') ({ error } = await sb.from('status').upsert({ user_id: USER.id, state: op.state, updated_at: new Date(op.at).toISOString() }));
        if (error) { if (isNetErr(error)) return q.slice(i); console.error('queue op dropped', op, error); }
      }
      return [];
    });
  } catch (e) { return; }
  if (sent > 0) { tbxToast('✅ Зв\'язок є – збережене без інтернету відправлено (' + sent + ')', 3500); (window.tbRefresh || []).forEach((f) => { try { f(); } catch (e) {} }); }
}
window.addEventListener('online', () => setTimeout(flushQueue, 1500));
document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(flushQueue, 800); });
setInterval(flushQueue, 45e3);

/* ---------------- db: the pages' Firestore-like collection API ----------------
   The list is loaded once; after that only changes travel (own saves are applied locally,
   other phones' changes come through Supabase realtime). A full reload happens only after a long pause. */
const COLS = {}; /* one shared list per page, however often the page asks for it */
function makeDb() {
  function collection() { return COLS[PAGE] || (COLS[PAGE] = makeCollection()); }
  function makeCollection() {
    const ns = PAGE;
    const listeners = new Set();
    let rows = null;               /* Map id -> data, what the page sees */
    let channel = null, timer = null, loadedAt = 0, hiddenAt = 0;
    const cacheKey = 'ns:' + ns;
    const snap = () => { const list = Array.from(rows || new Map(), ([id, data]) => ({ id, data })); return { docs: list.map((r) => ({ id: r.id, exists: true, data: () => r.data })), size: list.length, empty: !list.length }; };
    const notify = () => { const s = snap(); listeners.forEach((l) => { try { l.cb(s); } catch (e) { console.error(e); } }); };
    const saveCache = () => OFF.set(cacheKey, Array.from(rows || new Map(), ([id, data]) => ({ id, data })));
    async function fetchAll() {
      const out = []; let from = 0;
      for (;;) {
        const { data, error } = await sb.from('docs').select('id,data').eq('ns', ns).range(from, from + 999);
        if (error) throw { code: error.code || error.message, message: error.message };
        out.push(...data); if (data.length < 1000) break; from += 1000;
      }
      return out;
    }
    /* full load from the cloud; without internet – the copy on the phone */
    async function load() {
      try {
        const list = await withPending(ns, await fetchAll());
        rows = new Map(list.map((r) => [r.id, r.data])); loadedAt = Date.now(); saveCache();
      } catch (e) {
        if (!isNetErr(e) && rows) throw e;
        const cached = await OFF.get(cacheKey);
        if (!cached && !rows) throw e;
        if (cached) rows = new Map((await withPending(ns, cached)).map((r) => [r.id, r.data]));
      }
      return rows;
    }
    async function emit() { try { await load(); } catch (e) { listeners.forEach((l) => l.err && l.err(e)); return; } notify(); }
    const later = () => { clearTimeout(timer); timer = setTimeout(emit, 250); };
    (window.tbRefresh = window.tbRefresh || []).push(() => { if (listeners.size) later(); });
    const ensure = async () => rows || load();
    async function put(id, d) {
      d = JSON.parse(JSON.stringify(d));
      if (await ensure().then(() => true, () => false)) { rows.set(id, d); saveCache(); notify(); }
      const { error } = await sb.from('docs').upsert({ user_id: USER.id, ns, id, data: d, updated_at: new Date().toISOString() });
      if (error) { if (isNetErr(error)) { await OFF.push({ t: 'put', ns, id, data: d }); queuedToast(); return; } throw { code: error.message }; }
    }
    function doc(id) {
      id = id || ('d' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6));
      return {
        id,
        async get() {
          try {
            const { data, error } = await sb.from('docs').select('data').eq('ns', ns).eq('id', id).maybeSingle();
            if (error) throw error;
            const pend = (await withPending(ns, data ? [{ id, data: data.data }] : [])).find((r) => r.id === id);
            return { id, exists: !!pend, data: () => (pend ? pend.data : undefined) };
          } catch (e) {
            if (!isNetErr(e)) throw e;
            const m = await ensure(); const v = m.get(id);
            return { id, exists: v !== undefined, data: () => v };
          }
        },
        async set(obj, opt) {
          let d = obj;
          if (opt && opt.merge) { const cur = await this.get(); d = Object.assign({}, cur.data() || {}, obj); }
          await put(id, d);
        },
        async update(patch) {
          const cur = await this.get(); if (!cur.exists) throw { code: 'not_found' };
          const d = JSON.parse(JSON.stringify(cur.data()));
          Object.keys(patch).forEach((k) => {
            if (k.indexOf('.') < 0) { d[k] = patch[k]; return; }
            const ps = k.split('.'); let o = d; for (let i = 0; i < ps.length - 1; i++) { o[ps[i]] = Object.assign({}, o[ps[i]] || {}); o = o[ps[i]]; } o[ps[ps.length - 1]] = patch[k];
          });
          await put(id, d);
        },
        async delete() {
          if (await ensure().then(() => true, () => false)) { rows.delete(id); saveCache(); notify(); }
          const { error } = await sb.from('docs').delete().eq('ns', ns).eq('id', id).eq('user_id', USER.id);
          if (error) { if (isNetErr(error)) { await OFF.push({ t: 'del', ns, id }); queuedToast(); return; } throw { code: error.message }; }
        }
      };
    }
    /* a change from another phone (or another tab): apply just that row */
    function onRealtime(p) {
      const r = p.new && p.new.ns ? p.new : p.old;
      if (!r || r.ns !== ns || !rows) { if (!rows) later(); return; }
      if (p.eventType === 'DELETE') rows.delete(r.id); else rows.set(r.id, p.new.data);
      saveCache(); clearTimeout(timer); timer = setTimeout(notify, 120);
    }
    return {
      doc,
      async add(obj) { const d = doc(); await d.set(obj); return d; },
      async get() { await load(); return snap(); },
      onSnapshot(cb, err) {
        const l = { cb, err }; listeners.add(l);
        if (rows) { setTimeout(() => { try { cb(snap()); } catch (e) { console.error(e); } }, 0); if (Date.now() - loadedAt > 10 * 60e3) later(); }
        else emit();
        if (!channel) {
          channel = sb.channel('docs-' + ns + '-' + Math.random().toString(36).slice(2))
            .on('postgres_changes', { event: '*', schema: 'public', table: 'docs', filter: 'user_id=eq.' + USER.id }, onRealtime)
            .subscribe((s) => { if (s === 'SUBSCRIBED' && loadedAt && Date.now() - loadedAt > 5e3) later(); /* reconnected: catch up once */ });
          document.addEventListener('visibilitychange', () => {
            if (document.hidden) { hiddenAt = Date.now(); return; }
            if (hiddenAt && Date.now() - hiddenAt > 2 * 60e3) later(); /* back after a long pause: one full check */
          });
        }
        return () => { listeners.delete(l); };
      }
    };
  }
  return { collection };
}

/* ---------------- TomTom: same arguments and answers as the TomTom connector ----------------
   Main path: TomTom's classic REST APIs (routing/1, search/2) – they work with every standard key.
   The SDK (Orbis APIs) is only a fallback. Answers are converted to the connector's GeoJSON. */
const ISO3 = { AUT: 'AT', DEU: 'DE', CHE: 'CH', CZE: 'CZ', SVK: 'SK', HUN: 'HU', SVN: 'SI', HRV: 'HR', ITA: 'IT', FRA: 'FR', ESP: 'ES', PRT: 'PT', POL: 'PL', ROU: 'RO', BGR: 'BG',
  SRB: 'RS', GRC: 'GR', MKD: 'MK', BIH: 'BA', MNE: 'ME', ALB: 'AL', XKX: 'XK', KOS: 'XK', NLD: 'NL', BEL: 'BE', LUX: 'LU', DNK: 'DK', SWE: 'SE', NOR: 'NO', FIN: 'FI', EST: 'EE', LVA: 'LV', LTU: 'LT',
  UKR: 'UA', MDA: 'MD', BLR: 'BY', RUS: 'RU', TUR: 'TR', GBR: 'GB', IRL: 'IE', LIE: 'LI', MCO: 'MC', AND: 'AD', SMR: 'SM', VAT: 'VA', CYP: 'CY', MLT: 'MT', ISL: 'IS', GEO: 'GE', ARM: 'AM', AZE: 'AZ' };
const cc2 = (c) => (c && c.length === 3 ? ISO3[c] || c.slice(0, 2) : c);
const camel = (t) => String(t || '').toLowerCase().replace(/_([a-z])/g, (m, x) => x.toUpperCase());
async function ttGet(path, params, body) {
  const qs = new URLSearchParams(); qs.set('key', CFG.TOMTOM_KEY);
  Object.keys(params || {}).forEach((k) => { const v = params[k]; if (v === undefined || v === null || v === '') return; (Array.isArray(v) ? v : [v]).forEach((x) => qs.append(k, String(x))); });
  const url = 'https://api.tomtom.com' + path + '?' + qs.toString();
  let status = 0, txt = '';
  /* TomTom allows browser requests, so plain fetch first; the phone's own HTTP only if that fails */
  try {
    const r = body ? await fetch(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }) : await fetch(url);
    status = r.status; txt = await r.text();
  }
  catch (e) {
    if (!isNative()) throw { code: 'network' };
    const o = { url, responseType: 'text', connectTimeout: 20000, readTimeout: 45000 };
    const r = body ? await CapacitorHttp.post(Object.assign(o, { headers: { 'Content-Type': 'application/json' }, data: body })) : await CapacitorHttp.get(o);
    status = r.status; txt = typeof r.data === 'string' ? r.data : JSON.stringify(r.data);
  }
  let j = null; try { j = JSON.parse(txt); } catch (e) {}
  if (status === 401 || status === 403) throw { code: 'tt_key' };
  if (status === 429) throw { code: 'busy' };
  if (status >= 400 || !j) throw { code: 'http_' + status, msg: j && ((j.error && (j.error.description || j.error)) || j.detailedError && j.detailedError.message) };
  return j;
}
/* the classic Routing API names route types differently from the map SDK ("fast" there is "fastest" here; an unknown name = HTTP 400) */
const TT_RT = { fast: 'fastest', efficient: 'eco' };
function classicRouting(a) {
  const locs = (a.locations || []).map((p) => p[1] + ',' + p[0]).join(':');
  const q = { routeType: TT_RT[a.routeType] || a.routeType || 'fastest', travelMode: 'car', avoid: a.avoid, maxAlternatives: a.maxAlternatives, sectionType: a.sectionType,
    traffic: a.traffic ? 'true' : undefined, departAt: a.departAt, arriveAt: a.arriveAt, vehicleWeight: a.vehicleWeight, vehicleMaxSpeed: a.vehicleMaxSpeed, computeTravelTimeFor: 'all' };
  /* avoidAreas: [[south, west, north, east], …] – "do not drive through this box" (e.g. one paid tunnel) */
  const body = a.avoidAreas && a.avoidAreas.length ? { avoidAreas: { rectangles: a.avoidAreas.slice(0, 10).map((b) => ({
    southWestCorner: { latitude: b[0], longitude: b[1] }, northEastCorner: { latitude: b[2], longitude: b[3] } })) } } : null;
  return ttGet('/routing/1/calculateRoute/' + locs + '/json', q, body).then((j) => {
    const features = (j.routes || []).map((r, idx) => {
      const coords = [], sections = { leg: [] }, progress = [];
      let dist = 0, time = 0;
      (r.legs || []).forEach((L) => {
        const s = coords.length;
        (L.points || []).forEach((p) => coords.push([p.longitude, p.latitude]));
        sections.leg.push({ startPointIndex: s, endPointIndex: coords.length - 1, summary: L.summary });
        progress.push({ pointIndex: s, distanceInMeters: dist, travelTimeInSeconds: time });
        dist += (L.summary && L.summary.lengthInMeters) || 0; time += (L.summary && L.summary.travelTimeInSeconds) || 0;
      });
      progress.push({ pointIndex: coords.length - 1, distanceInMeters: dist, travelTimeInSeconds: time });
      (r.sections || []).forEach((s) => {
        const t = camel(s.sectionType); if (t === 'travelMode') return;
        const o = { startPointIndex: s.startPointIndex, endPointIndex: s.endPointIndex };
        if (s.countryCode) { o.countryCodeISO3 = s.countryCode; o.countryCodeISO2 = cc2(s.countryCode); }
        (sections[t] = sections[t] || []).push(o);
      });
      return { type: 'Feature', geometry: { type: 'LineString', coordinates: coords }, properties: { index: idx, summary: r.summary, sections, progress } };
    });
    const out = { type: 'FeatureCollection', features };
    if (a.response_detail === 'geometry') out.geometry = { type: 'FeatureCollection', features: features.map((f, i) => ({ type: 'Feature', geometry: f.geometry, properties: { index: i } })) };
    return out;
  });
}
function searchFeature(r) {
  const p = r.position || {};
  return { type: 'Feature', id: r.id, geometry: { type: 'Point', coordinates: [p.lon, p.lat] }, properties: { type: r.type, score: r.score, dist: r.dist, address: r.address || {}, poi: r.poi } };
}
const searchFC = (j) => ({ type: 'FeatureCollection', features: (j.results || []).filter((r) => r.position).map(searchFeature) });
/* ---------- pasted freight addresses ----------
   "INTEPLAST, S.A. Industria Técnica del Plástico / Crta/Camprodon Km.2 / E 17813 La Vall de Bianya"
   → company "INTEPLAST", street "Carretera Camprodon", postal 17813, city "La Vall de Bianya", country ES.
   Works with line breaks, commas or everything glued into one line. */
const PLATE = { A: 'AT', AT: 'AT', B: 'BE', BE: 'BE', BG: 'BG', CH: 'CH', CZ: 'CZ', D: 'DE', DE: 'DE', DK: 'DK', E: 'ES', ES: 'ES', EST: 'EE', EE: 'EE',
  F: 'FR', FR: 'FR', FIN: 'FI', FI: 'FI', GB: 'GB', UK: 'GB', GR: 'GR', H: 'HU', HU: 'HU', HR: 'HR', I: 'IT', IT: 'IT', IRL: 'IE', IE: 'IE', L: 'LU', LU: 'LU',
  LT: 'LT', LV: 'LV', NL: 'NL', N: 'NO', NO: 'NO', P: 'PT', PT: 'PT', PL: 'PL', RO: 'RO', S: 'SE', SE: 'SE', SK: 'SK', SLO: 'SI', SI: 'SI', SRB: 'RS', RS: 'RS',
  UA: 'UA', TR: 'TR', MD: 'MD', BIH: 'BA', BA: 'BA', MK: 'MK', NMK: 'MK', AL: 'AL', MNE: 'ME', ME: 'ME', LI: 'LI', FL: 'LI' };
const LAND = { spain: 'ES', espana: 'ES', espanya: 'ES', spanien: 'ES', germany: 'DE', deutschland: 'DE', austria: 'AT', osterreich: 'AT', france: 'FR', frankreich: 'FR',
  italy: 'IT', italia: 'IT', italien: 'IT', poland: 'PL', polska: 'PL', polen: 'PL', portugal: 'PT', netherlands: 'NL', niederlande: 'NL', nederland: 'NL', belgium: 'BE',
  belgien: 'BE', belgique: 'BE', czechia: 'CZ', 'czech republic': 'CZ', tschechien: 'CZ', slovakia: 'SK', slowakei: 'SK', hungary: 'HU', ungarn: 'HU', slovenia: 'SI',
  slowenien: 'SI', croatia: 'HR', kroatien: 'HR', switzerland: 'CH', schweiz: 'CH', romania: 'RO', rumanien: 'RO', ukraine: 'UA', denmark: 'DK', danemark: 'DK', sweden: 'SE', schweden: 'SE' };
const LEGAL = /\b(s\.?\s?a\.?\s?u?|s\.?\s?l\.?\s?u?|s\.?\s?l\.?\s?l\.?|gmbh(\s?&\s?co\.?\s?kg)?|ag|kg|ohg|e\.?\s?k\.?|ug|ltd\.?|limited|llc|inc\.?|plc|s\.?\s?r\.?\s?l\.?|s\.?\s?p\.?\s?a\.?|s\.?\s?a\.?\s?s\.?|sarl|b\.?\s?v\.?|n\.?\s?v\.?|s\.?\s?r\.?\s?o\.?|a\.?\s?s\.?|sp\.?\s?z\s?o\.?\s?o\.?|kft\.?|d\.?\s?o\.?\s?o\.?|lda\.?|oy|ab|aps|a\/s)\b\.?/i;
const STREET = /\b(c(a)?rre?te?ra|crta|ctra|carr|c\/|calle|cl\.?|avda|avd|avenida|av\.|paseo|pº|plaza|pza|pl\.|cam[ií]|cami|camino|ronda|traves[sí]a|pol[ií]gono|pol\.|p\.\s?i\.|zona industrial|parque|parc|via|viale|strada|loc\.|localit[aà]|rue|route|chemin|all[ée]e|bd|boulevard|zi|za|ul\.?|ulica|al\.|aleja|str\.|stra(ss|ß)e|weg|gasse|platz|allee|ring|damm|ufer|industriestr|gewerbe|straat|laan|weg|utca|cesta|ulice)\b/i;
/* words that start a street ("Crta/…", "C/ Mayor", "Via Roma") – there a company name glued in front can be cut off */
const STREET_START = /\s(?=(c(a)?rre?te?ra|crta|ctra|c\/|calle|avda|avenida|av\.|paseo|plaza|pza|camino|cam[ií]|ronda|pol[ií]gono|pol\.|via|viale|strada|rue|route|chemin|all[ée]e|boulevard|ul\.|ulica|aleja)(\b|\s|\/))/i;
const anorm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();
function expandStreet(s) {
  return String(s)
    .replace(/\b(crta|ctra|carr|cra)\b\.?\s*\/?\s*/i, 'Carretera ').replace(/(^|\s)c\/\s*/i, '$1Calle ').replace(/\bavda?\b\.?\s*\/?\s*/i, 'Avenida ')
    .replace(/\bpza\b\.?\s*/i, 'Plaza ').replace(/\bpol\.?\s*ind\.?\s*/i, 'Polígono Industrial ').replace(/\bp\.\s?i\.\s*/i, 'Polígono Industrial ')
    .replace(/\bstr\.(\s|$)/i, 'straße$1').replace(/\bul\.\s*/i, 'ulica ')
    .replace(/[,\s]*\b(km|pk|p\.k\.)\.?\s*[\d.,]+\b.*$/i, '').replace(/[,\s]*\b(s\/n|s\.n\.|n[ºo°]\.?)\s*$/i, '')
    .replace(/\s+/g, ' ').trim();
}
function tbAddrParse(raw) {
  let s = String(raw || '').replace(/\r/g, '').replace(/[\t;|]+/g, '\n').trim();
  if (s.length < 6) return null;
  let cc = '';
  /* country written out at the end: "..., Spain" */
  const parts0 = s.split(/\n|,/).map((x) => x.trim()).filter(Boolean);
  const lastN = anorm(parts0[parts0.length - 1]);
  if (parts0.length > 1 && LAND[lastN]) { cc = LAND[lastN]; parts0.pop(); s = parts0.join('\n'); }
  /* glued lines "PlásticoCrta/Camprodon Km.2E 17813" → put the breaks back */
  s = s.replace(/([a-zà-ÿ0-9.])(?=(Crta|Ctra|Carretera|Calle|Avda|C\/|Str\.|Strasse|Straße|Via|Rue|Pol\.)\b)/g, '$1\n')
       .replace(/(\d)(?=[A-Z]{1,3}[\s-]?\d{4,5}\b)/g, '$1\n');
  /* postal code (+ optional plate prefix) followed by the city */
  const re = /(?:^|[\s,\n])(?:([A-Z]{1,3})\s?[-–]\s?|([A-Z]{1,3})\s)?(\d{5}|\d{4}|\d{2}-\d{3}|\d{3}\s\d{2})\s+([^\d\n,][^\n,]*?)\s*(?=$|[\n,])/g;
  let m = null, x;
  while ((x = re.exec(s))) m = x;
  if (!m) return null;
  const pre = m[1] || m[2] || '';
  if (pre && PLATE[pre]) cc = cc || PLATE[pre];
  const postal = m[3].replace(/\s/g, ' '), city = m[4].replace(/\s+/g, ' ').trim();
  if (city.length < 2) return null;
  const head = s.slice(0, m.index + (/^[\s,\n]/.test(m[0]) ? 1 : 0)).trim();
  let segs = head.split(/\n|,/).map((y) => y.trim()).filter(Boolean);
  /* street = last segment that looks like a street (keyword or number); the rest is the company */
  let si = -1;
  for (let i = segs.length - 1; i >= 0; i--) { if (STREET.test(segs[i]) || /\d/.test(segs[i])) { si = i; break; } }
  if (si < 0 && segs.length > 1) si = segs.length - 1;
  let street = si >= 0 ? segs[si] : '';
  /* one long line: cut the company off in front of the street keyword */
  let company = segs.slice(0, Math.max(si, 0)).join(', ');
  if (street) {
    const k = street.search(STREET_START);
    if (k > 0) { company = [company, street.slice(0, k + 1).trim()].filter(Boolean).join(', '); street = street.slice(k + 1).trim(); }
  }
  company = company.split(LEGAL)[0].replace(/[,.\s-]+$/, '').trim();
  if (anorm(company).length < 3) company = '';
  const streetX = street ? expandStreet(street) : '';
  const messy = !!((pre && PLATE[pre]) || company || streetX !== street || /\n/.test(s));
  return { company, street: streetX, postal, city, cc, messy };
}
window.tbAddrParse = tbAddrParse;
const sameCity = (f, P) => {
  const a = (f.properties && f.properties.address) || {};
  if (P.cc && a.countryCode && a.countryCode !== P.cc) return false;
  const c = anorm(P.city), mu = anorm(a.municipality), sub = anorm(a.municipalitySubdivision);
  return (a.postalCode && a.postalCode.replace(/\s/g, '') === P.postal.replace(/\s/g, '')) || (mu && (mu.indexOf(c) >= 0 || c.indexOf(mu) >= 0)) || (sub && c.indexOf(sub) >= 0);
};
/* several small searches instead of one hopeless long one: company there → street → postal code + city */
async function addrChain(P, base, limit) {
  const run = (q, idx, lim) => ttGet('/search/2/search/' + encodeURIComponent(q) + '.json', Object.assign({}, base, P.cc ? { countrySet: P.cc } : {}, { limit: lim, idxSet: idx })).then(searchFC).catch(() => ({ features: [] }));
  const place = P.postal + ' ' + P.city;
  const jobs = [];
  if (P.company) jobs.push(run(P.company + ' ' + P.city, 'POI', 3));
  if (P.street) jobs.push(run(P.street + ', ' + place, 'PAD,Addr,Str', 4));
  const got = await Promise.all(jobs);
  let out = [];
  got.forEach((g) => { out = out.concat((g.features || []).filter((f) => sameCity(f, P))); });
  if (!out.length) { const g = await run(place, 'Geo,Str,PAD,Addr', 3); out = (g.features || []).filter((f) => sameCity(f, P)); }
  if (!out.length) { const g = await run(P.city, 'Geo', 3); out = g.features || []; }
  const seen = {};
  out = out.filter((f) => { const k = f.geometry.coordinates.map((v) => v.toFixed(4)).join(','); if (seen[k]) return false; seen[k] = 1; return true; });
  return { type: 'FeatureCollection', features: out.slice(0, limit) };
}
function classicSearch(tool, a) {
  if (tool === 'tomtom-fuzzy-search' || tool === 'tomtom-geocode') {
    const P = tbAddrParse(a.query);
    if (P) {
      const base = {}; if (a.language) base.language = a.language;
      if (!P.cc && a.countries && a.countries.length === 1) P.cc = a.countries[0];
      const plain = () => classicSearchRaw(tool, a);
      if (P.messy) return addrChain(P, base, a.limit || 6);
      return plain().then((r) => (r && r.features && r.features.length ? r : addrChain(P, base, a.limit || 6)));
    }
  }
  return classicSearchRaw(tool, a);
}
/* long-press "Paste" of a multi-line address: keep the line breaks as commas (an input field would glue the lines) */
document.addEventListener('paste', (e) => {
  const t = e.target;
  if (!t || t.tagName !== 'INPUT' || !/^(text|search|)$/.test(t.type || '')) return;
  const txt = e.clipboardData && e.clipboardData.getData('text/plain');
  if (!txt || !/\n/.test(txt.trim())) return;
  const flat = txt.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).join(', ');
  e.preventDefault();
  if (!document.execCommand('insertText', false, flat)) { t.setRangeText(flat, t.selectionStart, t.selectionEnd, 'end'); t.dispatchEvent(new Event('input', { bubbles: true })); }
}, true);
function classicSearchRaw(tool, a) {
  const base = {};
  if (a.language) base.language = a.language;
  if (a.countries && a.countries.length) base.countrySet = a.countries.join(',');
  if (a.position) { base.lon = a.position[0]; base.lat = a.position[1]; if (a.radius !== undefined) base.radius = a.radius; }
  if (tool === 'tomtom-fuzzy-search') {
    return ttGet('/search/2/search/' + encodeURIComponent(a.query) + '.json', Object.assign(base, { limit: a.limit || 10, typeahead: a.typeahead ? 'true' : undefined, idxSet: a.idxSet })).then(searchFC);
  }
  if (tool === 'tomtom-geocode') return ttGet('/search/2/geocode/' + encodeURIComponent(a.query) + '.json', Object.assign(base, { limit: a.limit || 10 })).then(searchFC);
  if (tool === 'tomtom-nearby') {
    const cats = (a.poiCategories || []).filter((c) => /^\d+$/.test(String(c)));
    return ttGet('/search/2/nearbySearch/.json', Object.assign(base, { lon: a.position[0], lat: a.position[1], radius: a.radius || 1000, limit: a.limit || 20, categorySet: cats.length ? cats.join(',') : undefined })).then(searchFC);
  }
  return null;
}
/* "📍 My location" for the address fields: phone GPS + TomTom address of that point */
function gpsNow() {
  return new Promise((res, rej) => {
    if (!navigator.geolocation) { rej({ msg: 'GPS на цьому пристрої недоступний.' }); return; }
    navigator.geolocation.getCurrentPosition((p) => res([p.coords.longitude, p.coords.latitude]),
      (e) => rej({ msg: e && e.code === 1 ? 'Дозволь додатку доступ до місцезнаходження (Налаштування → Додатки → TB Transport → Дозволи).' : 'Не вдалося визначити місце – перевір, чи увімкнений GPS.' }),
      { enableHighAccuracy: true, timeout: 20000, maximumAge: 60000 });
  });
}
window.tbMyPlace = async function () {
  const g = await gpsNow();
  let addr = {};
  try { const j = await ttGet('/search/2/reverseGeocode/' + g[1] + ',' + g[0] + '.json', { language: 'de-DE' }); addr = (j.addresses && j.addresses[0] && j.addresses[0].address) || {}; } catch (e) {}
  if (!addr.freeformAddress) addr.freeformAddress = g[1].toFixed(5) + ', ' + g[0].toFixed(5);
  try { localStorage.setItem('tb_lastpos', JSON.stringify({ lat: g[1], lon: g[0], t: Date.now() })); } catch (e) {}
  return { type: 'Feature', geometry: { type: 'Point', coordinates: g }, properties: { type: 'Point Address', address: addr, myPlace: true } };
};
/* "📍 Моє місцезнаходження" under any address field: shown when the field is empty, fills it from GPS */
window.tbHere = function (inp, onPick) {
  if (!inp || inp.dataset.tbHere) return; inp.dataset.tbHere = '1';
  const mine = () => { const n = inp.nextElementSibling; return n && n.classList.contains('tbx-here') ? n : null; };
  const close = () => { const d = mine(); if (d) d.remove(); };
  const open = () => {
    if (inp.value.trim().length >= 2 || mine()) return;
    const dd = document.createElement('div'); dd.className = 'ac tbx-here';
    const el = document.createElement('div'); el.className = 'on'; el.innerHTML = '<b>📍 Моє місцезнаходження</b><span>по GPS телефона</span>';
    el.addEventListener('pointerdown', (e) => {
      e.preventDefault(); if (el.dataset.busy) return; el.dataset.busy = '1'; el.querySelector('b').textContent = '⏳ Визначаю, де ти…';
      window.tbMyPlace().then((f) => { close(); onPick(f); }).catch((er) => { close(); tbxToast((er && er.msg) || 'Не вдалося визначити місце.', 5000); });
    });
    dd.appendChild(el); inp.insertAdjacentElement('afterend', dd);
  };
  inp.addEventListener('focus', open);
  inp.addEventListener('input', () => { if (inp.value.trim().length < 2) setTimeout(open, 0); else close(); });
  inp.addEventListener('blur', () => setTimeout(() => { const d = mine(); if (d && !d.querySelector('[data-busy]')) d.remove(); }, 150));
};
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
  let first = null;
  try {
    const r = tool === 'tomtom-routing' ? await classicRouting(a) : await classicSearch(tool, a);
    if (r) return r;
  } catch (e) { first = e; console.warn('TomTom (classic)', tool, e); }
  try {
    const { calculateRoute, discoverPlaces, geocode } = await tomtomSdk();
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
  } catch (e) { console.warn('TomTom (sdk)', tool, e); throw first || ttError(e); }
  throw first || { code: 'not_in_manifest' };
}
const mcp = {
  async callTool(server, tool, args) {
    if (server === 'TomTom Maps') return tomtom(tool, args);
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
const drive = makeDrive(sb);
const assets = {
  async delete(id) { if (isDrive(id)) return drive.trash(id); await sb.storage.from('assets').remove([USER.id + '/' + id]); },
  async url(id) { if (isDrive(id)) return drive.blobUrl(id); const { data } = await sb.storage.from('assets').createSignedUrl(USER.id + '/' + id, 3600); return data && data.signedUrl; }
};


/* ---------------- 📁 own Google Drive: connect / disconnect (Кабінет → Налаштування) ---------------- */
let GD_ON = false;
async function driveStatus(ov) {
  try {
    const j = await drive.call('status'); GD_ON = !!j.connected;
    if (!j.configured) return;
    if (GD_ON !== !!PROFILE.drive) { drive.reset(); await saveProfile({ drive: GD_ON }); }
    const row = ov.querySelector('#tbx-gd-row'), st = ov.querySelector('#tbx-gd-st'); if (row) row.style.display = ''; if (st) st.textContent = GD_ON ? 'підключено ✓' : 'потрібен для фото';
  } catch (e) {} /* the function is not set up yet, or no internet: the row stays hidden */
}
/* asks, opens Google in the browser; done() runs when the person is back and the Drive is connected */
async function driveConnect(done) {
  GD_ON = false;
  if (!(await tbDialog({ title: '📁 Підключити Google Диск', text: 'Фото CMR і чеків зберігаються на твоєму Google Диску, у папці «TB Transport», тому його треба підключити. Додаток бачить лише файли, які створив сам. Зараз відкриється браузер для входу в Google.', ok: 'Підключити', cancel: 'Скасувати' }))) return false;
  const w = isNative() ? null : window.open('about:blank', '_blank'); /* opened at once, or the browser blocks it */
  try {
    const { url } = await drive.call('connect'), u = url + '&l=' + LANG;
    if (isNative()) window.open(u, '_system'); else if (w) w.location.href = u; else location.href = u;
    const seen = async () => {
      if (document.hidden) return; let j = null; try { j = await drive.call('status'); } catch (e) { return; }
      if (!j.connected || GD_ON) return; GD_ON = true; stop(); drive.reset(); await saveProfile({ drive: true }).catch(() => {});
      tbxToast('✓ Google Диск підключено'); if (done) done(); setTimeout(autoBackup, 3000);
    };
    const stop = () => document.removeEventListener('visibilitychange', seen);
    document.addEventListener('visibilitychange', seen); setTimeout(stop, 15 * 60e3); return true;
  } catch (e) { if (w) w.close(); tbxToast('Не вдалося: ' + ((e && e.message) || e), 5000); return false; }
}
async function driveRow(ov) {
  if (GD_ON) {
    if (!(await tbDialog({ title: 'Google Диск підключено ✓', text: 'Нові CMR і чеки йдуть у папку «TB Transport» на твоєму Диску. Якщо відʼєднати, додавати нові фото не вийде, а старі залишаться на Диску.', ok: 'Відʼєднати', cancel: 'Закрити', danger: true }))) return;
    try { await drive.call('disconnect'); drive.reset(); await driveStatus(ov); tbxToast('Google Диск відʼєднано'); } catch (e) { tbxToast('Не вдалося: ' + ((e && e.message) || e), 5000); }
    return;
  }
  await driveConnect(() => driveStatus(ov));
}

/* ---------------- 📎 CMR and receipts on the person's own Google Drive (a few older files are still in Supabase Storage) ----------------
   Trips keep the list in "cmr", expenses in "files": [{id, type, name}]. Pages call window.TB_FILES(rowId, title). */
const FILE_KEY = { fahrtenbuch: 'cmr', ausgaben: 'files' };
function pickFiles() {
  return new Promise((res) => {
    const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*,application/pdf'; inp.multiple = true; inp.style.display = 'none';
    inp.onchange = () => { const L = [].slice.call(inp.files || []); inp.remove(); res(L); };
    document.body.appendChild(inp); inp.click();
  });
}
/* names on Google Drive are always English, whatever language the app is in */
const CAT_EN = { 'Diesel': 'Diesel', 'Maut/Vignette': 'Toll', 'Unterkunft': 'Accommodation', 'Parken': 'Parking', 'Service/Reparatur': 'Service', 'Reifen': 'Tyres', 'Versicherung': 'Insurance', 'Telefon/Internet': 'Phone', 'Software/Börse': 'Software', 'Buchhaltung': 'Accounting', 'Spesen/Essen': 'Meals', 'Waschen': 'Car wash', 'Sonstiges': 'Other' };
const driveName = (d, title, n, pdf) => [String(d.date || '').slice(0, 10), String(title || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80), n].filter(Boolean).join(' ') + (pdf ? '.pdf' : '.jpg');
/* ---------------- 📷 scan a receipt (Витрати): the text is read on the phone (ML Kit in the app), the form gets the sum, date, litres,
   VAT, vendor and payment; the person checks and saves. The photo then goes to their Google Drive like any receipt. Only in the app. */
const ocrOn = () => { const C = window.Capacitor; return !!(C && C.isNativePlatform && C.isNativePlatform() && C.isPluginAvailable && C.isPluginAvailable('TbOcr')); };
function pickOne() {
  return new Promise((res) => { const inp = document.createElement('input'); inp.type = 'file'; inp.accept = 'image/*'; inp.style.display = 'none';
    inp.onchange = () => { const f = (inp.files || [])[0] || null; inp.remove(); res(f); }; document.body.appendChild(inp); inp.click(); });
}
const blobB64 = (b) => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = rej; r.readAsDataURL(b); });
if (PAGE === 'ausgaben') {
  if (!window.TB_OCR) window.TB_OCR = ocrOn() ? async () => { /* (a test may put its own in first) */
    let f = null;
    if (docScanOn()) { const L = await docScan(1); if (L === null) f = await pickOne(); else f = L[0] || null; } /* scanner first: a cropped, straight receipt reads much better */
    else f = await pickOne();
    if (!f) return null;
    tbxToast('⏳ ' + tr('Читаю чек…'), 0);
    try {
      const blob = await shrinkPhoto(f), r = await window.Capacitor.nativePromise('TbOcr', 'read', { data: await blobB64(blob) });
      const out = parseReceipt(r.text, r.lines, new Date().toISOString().slice(0, 10)), n = ['amount', 'date', 'liters', 'vendor'].filter((k) => out[k]).length;
      tbxToast(n ? '✓ ' + tr('Чек прочитано – перевір дані') : tr('Текст на фото не розібрав – впиши вручну або сфотографуй рівніше й ближче.'), n ? 2500 : 5000);
      out.blob = blob; return out;
    } catch (e) { tbxToast(tr('Не вдалося прочитати чек') + ': ' + ((e && (e.message || e.code)) || e), 5000); return null; }
  } : null;
  /* after the expense is saved: its receipt photo onto Google Drive and into the expense's "files" */
  if (!window.TB_ATTACH) window.TB_ATTACH = async (id, blob, row) => {
    try {
      const gd = await drive.token(true).catch(() => null);
      if (!gd) { tbxToast('📎 ' + tr('Фото чека не збережено: підключи Google Диск у Кабінеті → Налаштування.'), 6000); return false; }
      tbxToast('⏳ ' + tr('Зберігаю фото чека…'), 0);
      const r = await drive.upload(blob, { type: blob.type || 'image/jpeg', kind: 'beleg', name: driveName(row, [CAT_EN[row.cat] || 'Other', row.vendor, anaNum(row.amount).toFixed(2) + ' EUR'].filter(Boolean).join(' '), 1) });
      const doc = makeDb().collection().doc(id), cur = ((await doc.get()).data() || {}).files;
      await doc.update({ files: (Array.isArray(cur) ? cur : []).concat([{ id: r.id, type: r.contentType, name: tr('Чек') }]) });
      tbxToast('✓ ' + tr('Фото чека на Google Диску'), 2000); return true;
    } catch (e) { tbxToast(tr('Фото чека не збережено') + ': ' + (isNetErr(e) ? tr('немає інтернету') : (e && (e.message || e.code)) || e), 5000); return false; }
  };
}
async function cloudFiles(id, title) {
  const key = FILE_KEY[PAGE], doc = makeDb().collection().doc(id), cmr = key === 'cmr';
  const what = cmr ? 'CMR' : 'Чеки';
  const list = async () => { const s = await doc.get(); const L = (s.data() || {})[key]; return Array.isArray(L) ? L : []; };
  let L = []; try { L = await list(); } catch (e) { tbxToast('Не вдалося відкрити: ' + ((e && (e.message || e.code)) || e), 5000); return; }
  const bg = document.createElement('div'); bg.className = 'tbx-sh-bg tbx-files'; const sh = document.createElement('div'); sh.className = 'tbx-sh'; bg.appendChild(sh);
  let busy = false, old = false; const close = () => bg.remove(); /* old: photos sent earlier through the Google script */
  const err = (e) => tbxToast(isNetErr(e) ? '📴 Для фото потрібен інтернет. Спробуй, коли зʼявиться звʼязок.' : 'Не вдалося: ' + ((e && (e.message || e.code)) || e), 6000);
  const draw = () => {
    sh.innerHTML = '<div class="hd"></div><div class="tt">📎 ' + what + (title ? ' · ' + esc(title) : '') + '</div>' +
      L.map((f, i) => '<div style="display:flex;gap:8px;align-items:center"><button type="button" data-v="' + i + '" style="flex:1;min-width:0"><span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">' + (f.type === 'application/pdf' ? '📄 PDF ' : '🖼 Фото ') + (i + 1) + '</span></button><button type="button" data-d="' + i + '" aria-label="Видалити" style="flex:none;width:56px;justify-content:center">🗑</button></div>').join('') +
      (old ? '<div style="padding:8px 12px;font-size:13px;line-height:1.45;color:#6b6e73">Старі фото лежать на твоєму Google Диску.</div>' : '') +
      '<button type="button" data-add><span>➕ Додати фото чи PDF</span></button>';
  };
  async function add() {
    if (busy) return; busy = true;
    /* photos live only on the person's own Google Drive – the app's cloud has no room for everybody's pictures */
    let gd = null; try { gd = await drive.token(true); } catch (e) { busy = false; err(e); return; }
    busy = false;
    if (!gd) { if (PROFILE.drive) saveProfile({ drive: false }).catch(() => {}); if (await driveConnect(() => { if (bg.isConnected || !L.length) add(); })) tbxToast('Увійди в Google, а потім повернись сюди', 5000); return; }
    const files = await pickFiles(); if (!files.length || busy) return; busy = true;
    const up = [];
    try {
      tbxToast('⏳ Завантажую…', 0);
      const row = (await doc.get()).data() || {};
      for (let i = 0; i < files.length; i++) {
        const f = files[i], pdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name || '');
        tbxToast('⏳ Завантажую… ' + (i + 1) + '/' + files.length, 0);
        const blob = pdf ? f : await shrinkPhoto(f);
        const type = pdf ? 'application/pdf' : (blob.type || 'image/jpeg');
        const r = await drive.upload(blob, { type, kind: cmr ? 'cmr' : 'beleg', name: driveName(row, cmr ? title : [CAT_EN[row.cat] || 'Other', row.vendor, anaNum(row.amount).toFixed(2) + ' EUR'].filter(Boolean).join(' '), L.length + i + 1, pdf) });
        up.push({ id: r.id, type: r.contentType, name: f.name || what });
      }
    } catch (e) { err(e); }
    if (up.length) {
      try { L = (await list()).concat(up); await doc.update({ [key]: L }); if (up.length === files.length) tbxToast('✓ Збережено (' + up.length + ')'); }
      catch (e) { up.forEach((u) => assets.delete(u.id).catch(() => {})); L = L.filter((x) => !up.some((u) => u.id === x.id)); err(e); }
    }
    busy = false; draw();
  }
  async function view(f) {
    if (isDrive(f.id) && f.type === 'application/pdf') { window.open(drive.link(f.id), isNative() ? '_system' : '_blank'); return; }
    tbxToast('⏳ Відкриваю…', 0);
    let gone = null; const u = await assets.url(f.id).catch((e) => { gone = e; return null; });
    if (!u) { err(navigator.onLine === false ? new Error('failed to fetch') : gone && /drive_not_connected/.test(gone.message) ? new Error('спершу підключи Google Диск у Налаштуваннях') : new Error('файл не знайдено')); return; }
    tbxToast('', 1);
    if (f.type === 'application/pdf' && !isDrive(f.id)) { window.open(u, isNative() ? '_system' : '_blank'); return; }
    const o = document.createElement('div'); o.style.cssText = 'position:fixed;inset:0;z-index:9900;background:rgba(0,0,0,.92);overflow:auto;display:flex;align-items:center;justify-content:center';
    o.innerHTML = '<img alt="" style="max-width:100%;max-height:100%;object-fit:contain"><button type="button" aria-label="Закрити" style="position:fixed;top:calc(12px + env(safe-area-inset-top));right:12px;width:44px;height:44px;border:0;border-radius:50%;background:rgba(255,255,255,.2);color:#fff;font-size:20px">✕</button>';
    o.querySelector('img').src = u; o.onclick = () => { o.remove(); if (/^blob:/.test(u)) URL.revokeObjectURL(u); }; document.body.appendChild(o);
  }
  bg.addEventListener('click', async (e) => {
    if (e.target === bg) return close(); if (busy) return;
    const v = e.target.closest('[data-v]'), d = e.target.closest('[data-d]');
    if (e.target.closest('[data-add]')) return add();
    if (v) return view(L[+v.getAttribute('data-v')]);
    if (d) {
      const f = L[+d.getAttribute('data-d')];
      if (!(await tbDialog({ title: 'Видалити цей файл?', text: isDrive(f.id) ? 'Він піде в кошик твого Google Диска.' : 'Його буде видалено назавжди.', ok: 'Видалити', cancel: 'Скасувати', danger: true }))) return;
      try { L = (await list()).filter((x) => x.id !== f.id); await doc.update({ [key]: L }); assets.delete(f.id).catch(() => {}); draw(); } catch (e2) { err(e2); }
    }
  });
  { const d = await doc.get().catch(() => null); old = !!(d && (d.data() || {})[cmr ? 'cmrOn' : 'fileOn']); }
  if (!L.length && !old) return add(); /* nothing to look at yet: straight to camera / gallery / file */
  draw(); document.body.appendChild(bg);
}
window.TB_FILES = cloudFiles;

/* ---------------- 📤 export: one Excel file for a period ---------------- */
const LINK_DAYS = 365;
async function saveBytes(name, bytes, mime) {
  const type = mime || 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', blob = new Blob([bytes], { type });
  if (isNative()) {
    const { Filesystem, Directory } = await import('@capacitor/filesystem');
    const { Share } = await import('@capacitor/share');
    const w = await Filesystem.writeFile({ path: name, data: await fileB64(blob), directory: Directory.Cache });
    try { await Share.share({ title: name, files: [w.uri] }); } catch (e) { if (!/cancel/i.test(String((e && e.message) || e))) throw e; }
    return;
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60e3);
}
async function reportSave(a, b, photos) {
  tbxToast('⏳ Готую Excel…', 0);
  try {
    const [trips, exps] = await Promise.all([anaRows('fahrtenbuch'), anaRows('ausgaben')]);
    const urls = new Map(), ids = [];
    if (photos) [[trips, 'cmr'], [exps, 'files']].forEach(([L, k]) => L.forEach((r) => { const d = r.data || {}, day = String(d.date || '').slice(0, 10); if (day >= a && day <= b && Array.isArray(d[k])) d[k].forEach((f) => ids.push(f.id)); }));
    const gd = ids.filter(isDrive), own = ids.filter((x) => !isDrive(x));
    if (gd.length) {
      /* the accountant must be able to open them: "anyone with the link can view", once per file */
      const shared = new Set((await OFF.get('gdshared')) || []), todo = gd.filter((x) => !shared.has(x)); let stop = null;
      const work = async () => { while (todo.length && !stop) { const x = todo.pop(); try { await drive.share(x); shared.add(x); } catch (e) { if (e.status !== 404) stop = e; } } };
      await Promise.all([work(), work(), work(), work()]); await OFF.set('gdshared', Array.from(shared));
      if (stop) throw /drive_not_connected/.test(stop.message) ? new Error('Спершу підключи Google Диск у Налаштуваннях або вимкни посилання на фото.') : stop;
      gd.forEach((x) => { if (shared.has(x)) urls.set(x, drive.link(x)); });
    }
    for (let i = 0; i < own.length; i += 100) {
      const part = own.slice(i, i + 100);
      const { data, error } = await sb.storage.from('assets').createSignedUrls(part.map((x) => USER.id + '/' + x), LINK_DAYS * 86400);
      if (error) throw error; data.forEach((r, j) => { if (r && r.signedUrl) urls.set(part[j], r.signedUrl); });
    }
    const f = reportFile({ a, b, trips, exps, urls, num: anaNum, vatBack: anaVr });
    if (!f.trips && !f.exps) { tbxToast('За цей період немає ні рейсів, ні витрат.', 4000); return; }
    tbxToast('', 1);
    await saveBytes('TB-Transport_' + a + '_' + b + '.xlsx', f.bytes);
  } catch (e) { tbxToast('', 1); tbDialog({ title: 'Не вдалося зробити файл', text: isNetErr(e) ? 'Потрібен інтернет, щоб додати посилання на фото.' : String((e && e.message) || e), ok: 'Зрозуміло' }); }
}
function exportView(ov) {
  const main = ov.querySelector('.w'); main.style.display = 'none';
  const v = document.createElement('div'); v.className = 'w'; ov.appendChild(v); ov.scrollTop = 0;
  let mode = 'm', off = 0, cf = '', ct = '', photos = true, busy = false;
  const draw = () => {
    const R = anaRange(mode, off, cf, ct);
    v.innerHTML = `<button class="tbx-link" data-x="back" style="margin:0 0 10px;font-size:15px">‹ Кабінет</button><h1>📤 Експорт в Excel</h1>
      <div class="seg" style="display:flex;width:100%;box-sizing:border-box">${[['m', 'Місяць'], ['q', 'Квартал'], ['y', 'Рік'], ['c', 'Свій']].map((t) => `<button type="button" data-xm="${t[0]}" style="flex:1"${t[0] === mode ? ' class="on"' : ''}>${t[1]}</button>`).join('')}</div>
      ${mode === 'c' ? `<div class="ana-cu" style="margin-top:12px"><div><label>З</label><input type="date" id="xp-f" value="${R.a}"></div><div><label>По</label><input type="date" id="xp-t" value="${R.b}"></div></div>`
        : `<div class="ana-per"><button data-x="prev" aria-label="Попередній">‹</button><b>${esc(R.label)}</b><button data-x="next" aria-label="Наступний"${off >= 0 ? ' disabled' : ''}>›</button></div>`}
      <div class="card"><div class="row" style="cursor:default"><span class="t">Посилання на CMR і чеки</span><span class="seg"><button type="button" data-xp="1"${photos ? ' class="on"' : ''}>Так</button><button type="button" data-xp="0"${photos ? '' : ' class="on"'}>Ні</button></span></div>
        <div class="sm" style="margin-top:8px;line-height:1.5">${photos ? PROFILE.drive ? 'Фото відкриє кожен, хто має цей файл. Закрити доступ можна на Google Диску.' : 'Фото відкриє кожен, хто має цей файл. Посилання діють рік.' : 'У файлі будуть лише записи, без посилань на фото.'}</div></div>
      <button class="btn" data-x="go">📤 Зробити файл і поділитися</button>
      <div class="sm" style="margin:12px 4px 0;line-height:1.5">Один файл: підсумок, усі рейси й усі витрати за період. Назви колонок німецькою, для бухгалтерії.</div>`;
    const f = v.querySelector('#xp-f'), t = v.querySelector('#xp-t');
    if (f) f.onchange = () => { cf = f.value; ct = t.value; if (ct && cf > ct) ct = cf; draw(); };
    if (t) t.onchange = () => { ct = t.value; cf = f.value; if (cf && ct < cf) cf = ct; draw(); };
  };
  v.addEventListener('click', async (ev) => {
    const m = ev.target.closest('[data-xm]'); if (m) { mode = m.getAttribute('data-xm'); off = 0; return draw(); }
    const p = ev.target.closest('[data-xp]'); if (p) { photos = p.getAttribute('data-xp') === '1'; return draw(); }
    const b = ev.target.closest('[data-x]'); if (!b) return; const a = b.getAttribute('data-x');
    if (a === 'back') { v.remove(); main.style.display = ''; }
    if (a === 'prev') { off--; draw(); }
    if (a === 'next' && off < 0) { off++; draw(); }
    if (a === 'go' && !busy) { busy = true; const R = anaRange(mode, off, cf, ct); try { await reportSave(R.a, R.b, photos); } finally { busy = false; } }
  });
  draw();
}

/* ---------------- status page: the page's own HTML used to be its database ---------------- */
const STATE_RE = /<script id="state" type="application\/json">([\s\S]*?)<\/script>/;
/* name, phone and company live in one place – Кабінет → Профіль (tb_people). The status page shows a copy:
   it is laid over the page when it opens and again when it is saved, so the two never disagree. */
let PROF_ME = null;
async function profMe(fresh) { if (PROF_ME && !fresh) return PROF_ME; try { if (!MK.on()) return null; PROF_ME = await MK.meGet(); } catch (e) {} return PROF_ME; }
function profOverlay(state, me) {
  if (!state || !me) return state;
  const f = me.firm || {}, F = Object.assign({}, state.firm), d2 = (x) => (x ? String(x).split('-').reverse().join('.') : '');
  if (me.name) state.name = me.name;
  if (me.phone) state.phone = '+' + me.phone;
  if (me.company) { state.company = me.company; F.name = me.company; }
  const addr = [f.addr, [f.zip, f.city].filter(Boolean).join(' '), f.country].filter(Boolean).join(', '); if (addr) F.addr = addr;
  if (me.vat) F.uid = me.vat;
  if (me.ins_company) F.cmr = me.ins_company + (me.ins_until ? ' · bis ' + d2(me.ins_until) : '');
  if (f.gisa && !F.other) F.other = 'GISA ' + f.gisa;
  state.firm = F;
  if (me.vehicle && !(state.vehicle && state.vehicle.model)) state.vehicle = Object.assign({}, state.vehicle, { model: me.vehicle });
  return state;
}
async function statusSync() { /* after the profile changed: the status row gets the new copy too */
  try { const me = await profMe(true); if (!me) return; const r = await readStatus(USER.id); if (!r || !r.state) return;
    const st = profOverlay(r.state, me); OFF.set('status', st); await sb.from('status').upsert({ user_id: USER.id, state: st, updated_at: new Date().toISOString() }); } catch (e) { console.warn('status sync', e); }
}
const artifact = {
  async publish(html) {
    const m = STATE_RE.exec(html); if (!m) throw { code: 'no_state' };
    const state = profOverlay(JSON.parse(m[1]), PROF_ME);
    OFF.set('status', state);
    const { error } = await sb.from('status').upsert({ user_id: USER.id, state, updated_at: new Date().toISOString() });
    if (error) { if (isNetErr(error)) { await OFF.push({ t: 'status', state }); queuedToast(); return; } throw { code: error.message }; }
  }
};
const BLANK_STATUS = { name: '', company: '', status: 'free', currentLocation: '', freeCity: '', freeFrom: '', note: '', liveUrl: '', plan: [],
  vehicle: { model: '', payload: '', length: '', width: '', height: '', between: '', volume: '', pallets: '', rearW: '', rearH: '', sideW: '', sideH: '', sill: '', equipment: '' },
  phone: '', updated: '', firm: { name: '', addr: '', uid: '', cmr: '', other: '' }, photos: [], departDate: '', departTime: '', freeTime: '', addl: '', addlCap: '', speaks: [], days: {}, routes: {} };
/* Someone else's status (logist link): ask the database for that one page only (get_status).
   Before supabase/fix-status-privacy.sql has been run, that function is missing – then read it the old way. */
async function readStatus(uid, token) {
  if (token) { const { data, error } = await sb.rpc('get_status_by_token', { t: token }); return !error && data ? { state: data } : null; }
  if (!USER || USER.id !== uid) {
    const { data, error } = await sb.rpc('get_status', { u: uid });
    if (!error) return data ? { state: data } : null;
  }
  const { data, error } = await sb.from('status').select('state').eq('user_id', uid).maybeSingle();
  if (USER && USER.id === uid) {
    if (!error) { if (data) OFF.set('status', data.state); }
    else { const q = (await OFF.queue()).filter((o) => o.t === 'status').pop(); const st = q ? q.state : await OFF.get('status'); if (st) return { state: st }; }
  }
  return data;
}
let TB_BASE = '';
const LINK_BASE = (CFG.LINK_BASE_URL || '').replace(/\/$/, '');
/* logist link: the short own address when there is one; links sent earlier (…github.io/…/status.html?…) keep working */
const statusLink = (q) => (LINK_BASE ? LINK_BASE + '/?' : (TB_BASE || location.origin) + '/status.html?') + q;
/* own logist link: with a code (?s=…) once one was created, otherwise the old ?u=… link */
async function loadShareToken() {
  let t = null;
  const { data, error } = await sb.from('status').select('share_token').eq('user_id', USER.id).maybeSingle();
  if (!error) { t = data && data.share_token; OFF.set('share_token', t || ''); }
  else if (isNetErr(error)) t = await OFF.get('share_token');
  if (t && TB_BASE) window.TB_PUBLIC_URL = statusLink('s=' + t);
}
async function newShareLink() {
  const go = await tbDialog({ title: '🔄 Нове посилання для логістів?', text: 'Старе посилання (і всі, кому ти його надсилав) перестане працювати. Логістам, з якими працюєш зараз, доведеться надіслати нове.', ok: 'Створити нове', cancel: 'Скасувати', danger: true });
  if (!go) return;
  const { data, error } = await sb.rpc('new_share_token');
  if (error) {
    const m = String(error.message || '');
    return tbDialog({ title: 'Не вдалося', ok: 'Зрозуміло', text: /no_status/.test(m) ? 'Спершу збережи свій статус хоча б раз – тоді можна створити посилання.' : /function|schema cache|does not exist/i.test(m) ? 'Базу даних ще не оновлено: потрібно один раз запустити SQL з файлу supabase/share-link-and-backup.sql у Supabase.' : 'Помилка: ' + m });
  }
  OFF.set('share_token', data);
  window.TB_PUBLIC_URL = statusLink('s=' + data);
  let ok = true; try { await navigator.clipboard.writeText(window.TB_PUBLIC_URL); } catch (e) { ok = false; }
  tbDialog({ title: 'Нове посилання готове ✓', text: (ok ? 'Скопійовано – встав логісту в чат. ' : '') + 'Старе вже не працює.', value: window.TB_PUBLIC_URL, ok: 'Готово' });
}
async function bootStatus(uid, token) {
  const data = await readStatus(uid, token);
  if (PUBLIC && !data) { /* link replaced or wrong: say so instead of an empty page */
    document.body.innerHTML = '<div style="font:600 16px/1.5 Manrope,system-ui,sans-serif;max-width:420px;margin:60px auto;padding:24px;text-align:center;color:#1c1d1f">🔗 Dieser Link ist nicht mehr gültig.<br><span style="color:#6b6e73;font-weight:500">Bitte den Frachtführer um einen neuen Link.<br><br>This link no longer works. Please ask the carrier for a new one.</span></div>';
    return;
  }
  const state = (data && data.state) || Object.assign(JSON.parse(JSON.stringify(BLANK_STATUS)), { updated: new Date().toISOString() });
  if (!PUBLIC && USER && uid === USER.id) profOverlay(state, await profMe());
  window.tbProfileOn = () => !!PROF_ME;
  document.getElementById('state').textContent = JSON.stringify(state).replace(/</g, '\\u003c');
  const src = document.getElementById('app').textContent;
  const s = document.createElement('script'); s.textContent = src; document.body.appendChild(s);
}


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
    BG_QUIET++;
    try {
      if (Date.now() - (await backupAt()) < BK_EVERY || !(await drive.token())) return;
      const b = await backupCollect(); if (!b.n) return; /* nothing to save: never push good copies out with empty ones */
      await drive.upload(new Blob([JSON.stringify(b.out)], { type: 'application/json' }), { type: 'application/json', kind: 'backup', tag: BK_TAG, name: 'TB-Transport ' + anaIso(new Date()) + '.json' });
      const { error } = await sb.from('docs').upsert({ user_id: USER.id, ns: '_profile', id: 'gdbackup', data: { at: Date.now() } }); if (error) throw error;
      for (const f of (await drive.list(BK_TAG)).slice(BK_KEEP)) await drive.trash(f.id);
    } catch (e) { console.warn('auto backup', e); /* tried again next time the app opens */ } finally { BG_QUIET--; }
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

/* ---------------- 📦 loads for drivers and logists (market.js) ---------------- */
const mkPlaces = (r, q) => r.features.map((f) => {
    const a = f.properties.address || {}, city = a.municipality || a.localName || a.countrySubdivision || a.freeformAddress || q, cc = cc2(a.countryCode || a.countryCodeISO3 || '');
    const zip = String(a.postalCode || '').split(',')[0].trim(), poi = f.properties.poi && f.properties.poi.name, full = [poi, a.freeformAddress, cc].filter(Boolean).join(', ');
    return { label: ((cc ? cc + (zip ? '-' : ' ') : '') + (zip ? zip + ' ' : '') + city).slice(0, 120), addr: full.slice(0, 200), p: [f.geometry.coordinates[1], f.geometry.coordinates[0]] }; });
/* an address the search does not know: only its town is looked up (postal code + city, otherwise the last parts of the text) */
async function mkTown(q) {
  const geo = (t, cc) => classicSearchRaw('tomtom-fuzzy-search', { query: t, limit: 5, language: 'de-DE', idxSet: 'Geo,PAD,Str', countries: cc ? [cc] : undefined }).catch(() => ({ features: [] }));
  const P = tbAddrParse(q);
  if (P) { const r = await geo(P.postal + ' ' + P.city, P.cc); const ok = { features: r.features.filter((f) => sameCity(f, P)) }; if (ok.features.length) return mkPlaces(ok, q); }
  const seg = String(q).split(/\n|,/).map((t) => t.trim()).filter((t) => t.length > 2).reverse();
  for (const t of (seg.length > 1 ? seg.slice(0, 2) : [])) { /* a town must carry the name that was typed, not just sound like it */
    const r = await geo(t), n = anorm(t).replace(/\b[a-z]{0,2}\d[\d ]*\b/g, ' ').trim(); if (n.length < 3) continue;
    const hit = r.features.filter((f) => { const a = f.properties.address || {}; return [a.municipality, a.localName, a.municipalitySubdivision].some((c) => c && anorm(c) === n); });
    if (hit.length) return mkPlaces({ features: hit }, q);
  }
  return [];
}
const MK = makeMarket({ bg: { can: () => !!nbCap(), runs: nbRuns, forLoad: () => !!localStorage.getItem(NB_LOAD), start: () => nbStart(true), stop: nbStop, keep: () => nbCall('keepAlive').catch(() => {}) }, sb, tr, esc, tbDialog, tbxToast, isNetErr, noTable, km: cvKm, ago: cvAgo, gps: cvPos, leaflet: cvLeaflet, PAGE, TOP, CFG, OFF, isNative, reloadAll, myName: cvMyName,
  user: () => USER, pdf: pdfLib, save: saveBytes, drive, driveConnect, pickFiles, shrinkPhoto, shareUrl,
  /* → [{ label: 'DE-10115 Berlin' (shown to everybody), addr: the whole address, p: [lat, lng] }] */
  search: async (q) => mkPlaces(await classicSearch('tomtom-fuzzy-search', { query: q, limit: 6, typeahead: true, language: 'de-DE' }), q),
  town: (q) => mkTown(q),
  /* tolls along the real route for a van up to 3.5 t: TomTom marks the toll roads, vignette roads and countries;
     km on toll roads (not vignette) × the country's rate. Vignettes (AT, CZ, SK, HU, SI, CH …) are a yearly cost, not per trip. */
  tolls: async (a, b, via) => {
    const j = await ttGet('/routing/1/calculateRoute/' + [a].concat(via || [], [b]).map((p) => p.join(',')).join(':') + '/json', { travelMode: 'car', routeType: 'fastest', sectionType: ['country', 'tollRoad', 'tollVignette'], routeRepresentation: 'polyline' });
    const r = j.routes[0], P = [].concat(...r.legs.map((g) => g.points)), n = P.length, cc = new Array(n).fill(''), toll = new Uint8Array(n), vig = new Uint8Array(n);
    (r.sections || []).forEach((x) => { for (let i = x.startPointIndex; i < x.endPointIndex && i < n; i++) { if (x.sectionType === 'COUNTRY') cc[i] = x.countryCode; else if (x.sectionType === 'TOLL_ROAD') toll[i] = 1; else if (x.sectionType === 'TOLL_VIGNETTE') vig[i] = 1; } });
    const R = { FRA: 0.13, ITA: 0.09, ESP: 0.11, PRT: 0.12, POL: 0.07, HRV: 0.09, GRC: 0.07, IRL: 0.08, NOR: 0.15, SRB: 0.06, MKD: 0.05, MNE: 0.05, TUR: 0.04, AUT: 0.2, CHE: 0, DEU: 0, NLD: 0, BEL: 0, LUX: 0, DNK: 0.1, SWE: 0.05, GBR: 0.1 };
    const by = {}; let tk = 0, eur = 0;
    for (let i = 0; i < n - 1; i++) { if (!toll[i] || vig[i]) continue; const d = cvKm([P[i].latitude, P[i].longitude], [P[i + 1].latitude, P[i + 1].longitude]), c = cc[i] || '?', rt = R[c] ?? 0.09; tk += d; eur += d * rt; by[c] = (by[c] || 0) + d; }
    const I2 = { PRT: 'PT', ESP: 'ES', FRA: 'FR', ITA: 'IT', DEU: 'DE', AUT: 'AT', POL: 'PL', CZE: 'CZ', SVK: 'SK', HUN: 'HU', SVN: 'SI', HRV: 'HR', CHE: 'CH', BEL: 'BE', NLD: 'NL', LUX: 'LU', DNK: 'DK', SWE: 'SE', NOR: 'NO', GBR: 'GB', IRL: 'IE', GRC: 'GR', ROU: 'RO', BGR: 'BG', SRB: 'RS', MKD: 'MK', MNE: 'ME', TUR: 'TR', LTU: 'LT', LVA: 'LV', EST: 'EE', FIN: 'FI', UKR: 'UA', MDA: 'MD', BIH: 'BA', ALB: 'AL' }, i2 = (c) => I2[c] || String(c).slice(0, 2);
    const vg = [...new Set(cc.filter((c, i) => c && vig[i]).map(i2))];
    return { km: Math.round(r.summary.lengthInMeters / 1000), tollKm: Math.round(tk), toll: Math.round(eur * 100) / 100, by: Object.fromEntries(Object.entries(by).map(([k, v]) => [i2(k), Math.round(v)])), vig: vg };
  },
  route: async (a, b, via) => { const j = await ttGet('/routing/1/calculateRoute/' + [a].concat(via || [], [b]).map((p) => p.join(',')).join(':') + '/json', { travelMode: 'car', routeType: 'fastest', routeRepresentation: 'summaryOnly' }); const s = j.routes[0].summary; return { km: Math.round(s.lengthInMeters / 1000), min: Math.round((s.travelTimeInSeconds || 0) / 60) }; },
  revGeo: async (p) => { const j = await ttGet('/search/2/reverseGeocode/' + p[0] + ',' + p[1] + '.json', { language: 'de-DE' }); return (j.addresses && j.addresses[0] && j.addresses[0].address) || {}; } });

/* ---------------- start ---------------- */
/* Smooth page switching: same background from the first frame, a short cross-fade between pages
   (the bottom menu stays in place), and the other pages loaded in advance. */
/* ---------------- dark theme ----------------
   The pages were drawn for light colours only. In dark mode every colour on the page (style sheets, inline
   styles, SVG) is translated: light backgrounds become dark, dark text becomes light, accents get brighter. */
const THEME_KEY = 'tb_theme';
function themePref() { try { return localStorage.getItem(THEME_KEY) || 'auto'; } catch (e) { return 'auto'; } }
const DARK = (() => {
  if (PAGE === 'status' && PUBLIC_LINK) return false; /* the logists' page keeps its own look */
  const p = themePref(); if (p === 'dark') return true; if (p === 'light') return false;
  try { return matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { return false; }
})();
const THEMES = [['auto', '📱 Як у системі'], ['dark', '🌙 Темна'], ['light', '☀️ Світла']];
/* pick the theme from a list (bottom sheet), not by tapping through */
function themeSheet() {
  if (document.querySelector('.tbx-sh-bg:not(.tbx-files)')) return;
  const bg = document.createElement('div'); bg.className = 'tbx-sh-bg';
  const sh = document.createElement('div'); sh.className = 'tbx-sh';
  sh.innerHTML = '<div class="hd"></div><div class="tt">Тема</div>' + THEMES.map((t) => '<button type="button" data-t="' + t[0] + '"' + (t[0] === themePref() ? ' class="on"' : '') + '><span>' + t[1] + '</span></button>').join('');
  bg.addEventListener('click', (e) => { if (e.target === bg) bg.remove(); });
  sh.addEventListener('click', (e) => { const b = e.target.closest('button[data-t]'); if (!b) return; bg.remove(); const t = b.getAttribute('data-t'); if (t !== themePref()) setTheme(t); });
  bg.appendChild(sh); document.body.appendChild(bg);
}
function setTheme(p) {
  try { localStorage.setItem(THEME_KEY, p); } catch (e) {}
  /* every page (frame) reloads itself when the choice changes – see the 'storage' listener below */
  location.reload();
}
window.addEventListener('storage', (e) => { if (e.key === THEME_KEY) location.reload(); });
function hsl2hex(h, s, l) {
  const f = (n) => { const k = (n + h / 30) % 12, a = s * Math.min(l, 1 - l); const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); return Math.round(c * 255); };
  return [f(0), f(8), f(4)];
}
function parseColor(t) {
  t = t.trim().toLowerCase();
  if (t === 'white') return [255, 255, 255, 1]; if (t === 'black') return [0, 0, 0, 1];
  let m = t.match(/^#([0-9a-f]{3,8})$/);
  if (m) { let h = m[1]; if (h.length <= 4) h = h.split('').map((c) => c + c).join(''); const n = (i) => parseInt(h.substr(i, 2), 16); return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1]; }
  m = t.match(/^rgba?\(([^)]+)\)$/);
  if (m) { const p = m[1].split(/[\s,\/]+/).filter(Boolean).map((x) => (x.endsWith('%') ? parseFloat(x) * 2.55 : parseFloat(x))); if (p.length < 3) return null; return [p[0], p[1], p[2], p.length > 3 ? (String(m[1]).split(/[\s,\/]+/).filter(Boolean)[3].endsWith('%') ? p[3] / 255 : p[3]) : 1]; }
  return null;
}
const DCACHE = new Map();
function darkColor(str, kind) {
  const key = kind + str; if (DCACHE.has(key)) return DCACHE.get(key);
  const c = parseColor(str); if (!c) { DCACHE.set(key, str); return str; }
  const r = c[0] / 255, g = c[1] / 255, b = c[2] / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  let h = 0, s = d === 0 ? 0 : d / (1 - Math.abs(2 * l - 1));
  if (d) { h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h * 60 + 360) % 360; }
  const neutral = d < 0.06;
  let L = l, S = s;
  if (neutral) {
    S = Math.min(s, 0.12);
    if (kind === 'bg') L = l >= 0.985 ? 0.155 : l >= 0.955 ? 0.13 : l >= 0.9 ? 0.095 : l >= 0.8 ? 0.22 : l >= 0.45 ? 1 - l : 0.9;
    else if (kind === 'text') L = l < 0.5 ? Math.min(0.93, 1.05 - l) : l >= 0.9 ? 0.12 : 0.5 - (l - 0.5) * 0.15;
    else L = l >= 0.6 ? 0.27 : Math.min(0.9, 1 - l);
  } else {
    if (kind === 'bg') { if (l >= 0.85) { L = 0.2; S = Math.min(s, 0.4); } }
    else if (kind === 'text') { if (l < 0.62) L = 0.7; }
    else if (l >= 0.8) { L = 0.3; S = Math.min(s, 0.35); }
  }
  const [R, G, B] = hsl2hex(h, S, L);
  const out = c[3] < 1 ? 'rgba(' + R + ',' + G + ',' + B + ',' + c[3] + ')' : '#' + [R, G, B].map((x) => x.toString(16).padStart(2, '0')).join('');
  DCACHE.set(key, out); return out;
}
const COLOR_RE = /#[0-9a-fA-F]{3,8}\b|rgba?\([^)]*\)|(?<![-\w])(?:white|black)(?![-\w])/g;
const mapValue = (v, kind) => v.replace(COLOR_RE, (m) => darkColor(m, kind));
function kindOf(prop) {
  if (prop.startsWith('--')) return /bg|card|back|acc/.test(prop) ? 'bg' : /line|border/.test(prop) ? 'border' : 'text';
  if (prop === 'color' || prop === 'caret-color' || prop === '-webkit-text-fill-color') return 'text';
  if (prop.startsWith('background')) return 'bg';
  if (prop === 'fill') return 'bg';
  if (prop === 'stroke' || prop.startsWith('border') && prop.endsWith('color') || prop === 'outline-color' || prop === 'text-decoration-color' || prop === 'column-rule-color') return 'border';
  return null;
}
function onAccent(st) {
  /* white text on a coloured button (green, blue…) stays white */
  const b = (st.getPropertyValue('background-color') || '') + ' ' + (st.getPropertyValue('background-image') || '');
  const m = b.match(COLOR_RE); COLOR_RE.lastIndex = 0; if (!m) return false;
  const c = parseColor(m[0]); if (!c) return false;
  const mx = Math.max(c[0], c[1], c[2]) / 255, mn = Math.min(c[0], c[1], c[2]) / 255;
  return mx - mn >= 0.06 && (mx + mn) / 2 < 0.85;
}
function darkDecl(st) {
  const acc = onAccent(st);
  for (let i = 0; i < st.length; i++) {
    const prop = st[i], kind = kindOf(prop); if (!kind) continue;
    const v = st.getPropertyValue(prop); if (!v) continue;
    if (acc && kind === 'text' && /^(#fff(fff)?|white|rgba?\(255, ?255, ?255)/i.test(v.trim())) continue;
    const nv = mapValue(v, kind);
    if (nv !== v) st.setProperty(prop, nv, st.getPropertyPriority(prop));
  }
}
function darkRules(rules) { for (const r of rules) { if (r.style) darkDecl(r.style); if (r.cssRules && !(r instanceof CSSKeyframesRule)) darkRules(r.cssRules); } }
const DONE_SHEETS = new WeakSet(), STYLE_SEEN = new WeakMap(), ATTR_SEEN = new WeakMap();
function darkSheet(sh) { if (!sh || DONE_SHEETS.has(sh)) return; DONE_SHEETS.add(sh); try { darkRules(sh.cssRules); } catch (e) {} }
function darkEl(el) {
  if (el.nodeType !== 1) return;
  if (el.tagName === 'STYLE') { darkSheet(el.sheet); return; }
  const st = el.getAttribute('style');
  if (st && STYLE_SEEN.get(el) !== st) { darkDecl(el.style); STYLE_SEEN.set(el, el.getAttribute('style')); }
  ['fill', 'stroke', 'stop-color'].forEach((a) => {
    const v = el.getAttribute(a); if (!v) return;
    let seen = ATTR_SEEN.get(el); if (seen && seen[a] === v) return; /* already ours – never map twice */
    const nv = mapValue(v, a === 'stroke' ? 'border' : 'bg');
    if (!seen) { seen = {}; ATTR_SEEN.set(el, seen); } seen[a] = nv;
    if (nv !== v) el.setAttribute(a, nv);
  });
}
function darkTree(n) { if (n.nodeType !== 1) return; darkEl(n); n.querySelectorAll('style,[style],[fill],[stroke],[stop-color]').forEach(darkEl); }
function startDark() {
  document.documentElement.classList.add('tbx-dark');
  const base = document.createElement('style');
  base.textContent = 'html{color-scheme:dark}::placeholder{color:#7c7f85!important;opacity:1}input,textarea,select{color-scheme:dark}img{filter:none}';
  (document.head || document.documentElement).appendChild(base);
  for (const sh of document.styleSheets) darkSheet(sh);
  darkTree(document.documentElement);
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'attributes') { darkEl(m.target); continue; }
      if (m.target.nodeType === 1 && m.target.tagName === 'STYLE') darkSheet(m.target.sheet);
      m.addedNodes.forEach(darkTree);
    }
  }).observe(document.documentElement, { subtree: true, childList: true, attributes: true, attributeFilter: ['style', 'fill', 'stroke'] });
}
/* colours of the strips around the page (status bar, gesture bar) – the app paints them natively */
function nativeBars() {
  if (!isNative() || (TOP && TOP.tbCur && TOP.tbCur !== PAGE)) return;
  const top = DARK ? darkColor('#f3f1ec', 'bg') : '#f3f1ec', bottom = DARK ? darkColor('#ffffff', 'bg') : '#ffffff';
  try { window.Capacitor.nativePromise('TbTheme', 'bars', { dark: DARK, top, bottom }).catch(() => {}); } catch (e) {}
}

const EARLY_CSS = `
html{background:#f3f1ec}
@view-transition{navigation:auto}
#tbnav{view-transition-name:tbnav}
.tbx-clr{position:absolute!important;transform:translateY(-50%);z-index:3;width:30px!important;height:30px!important;min-width:0!important;min-height:0!important;padding:0!important;margin:0!important;border:0!important;border-radius:50%!important;background:rgba(120,120,128,.18)!important;color:#6b6f76!important;font:600 15px/30px system-ui,sans-serif!important;text-align:center!important;box-shadow:none!important;cursor:pointer;-webkit-tap-highlight-color:transparent}
.tbx-clr:active{background:rgba(120,120,128,.32)!important}
.tbx-clr[hidden]{display:none!important}
#tbx-load{position:fixed;left:0;right:0;top:env(safe-area-inset-top,0px);height:3px;z-index:2147483000;pointer-events:none;overflow:hidden;opacity:0;transition:opacity .2s}
#tbx-load.on{opacity:1}
#tbx-load::before{content:'';position:absolute;top:0;bottom:0;width:45%;left:-45%;border-radius:3px;background:linear-gradient(90deg,rgba(42,107,242,0),#2a6bf2 30%,#6aa6ff 70%,rgba(42,107,242,0));animation:tbxbar 1.05s ease-in-out infinite}
@keyframes tbxbar{to{left:100%}}
#tbx-loadpill{position:fixed;left:50%;top:calc(env(safe-area-inset-top,0px) + 10px);transform:translate(-50%,-8px);z-index:2147483000;pointer-events:none;opacity:0;transition:opacity .2s,transform .2s;background:rgba(28,30,36,.86);color:#fff;font:600 13px/1 system-ui,sans-serif;padding:8px 13px 8px 11px;border-radius:999px;display:flex;align-items:center;gap:8px;box-shadow:0 4px 14px rgba(0,0,0,.18)}
#tbx-loadpill.on{opacity:1;transform:translate(-50%,0)}
#tbx-loadpill::before,.tbx-spin::before{content:'';display:inline-block;flex:none;width:15px;height:15px;border:2.5px solid rgba(255,255,255,.3);border-top-color:#fff;border-radius:50%;animation:tbxspin .75s linear infinite;box-sizing:border-box}
.tbx-spin::before{width:18px;height:18px;border-color:rgba(42,107,242,.22);border-top-color:#2a6bf2;margin-right:8px;vertical-align:-4px}
@keyframes tbxspin{to{transform:rotate(360deg)}}
.tbhelp{margin:10px 0 0;text-align:center}
.tbhelp>summary{list-style:none;cursor:pointer;display:inline-flex;align-items:center;gap:6px;font-size:13px;font-weight:700;color:#8a8d92;padding:6px 10px}
.tbhelp>summary::-webkit-details-marker{display:none}
.tbhelp>.hint{margin-top:4px;text-align:left}
::view-transition-old(root),::view-transition-new(root){animation-duration:.16s}
::view-transition-group(tbnav){animation-duration:0s}
/* "Як бачить логіст" as a small button, not an underlined link */
.edhead a.tbx-pill{display:inline-flex;align-items:center;gap:4px;white-space:nowrap;height:34px;padding:0 12px;border-radius:10px;background:#eef3fb;color:#1d4f9c;font-weight:800;font-size:13px;text-decoration:none;flex:none}
/* file fields: our own button instead of "Choose Files / No file chosen" */
.tbx-file{position:absolute!important;width:1px!important;height:1px!important;opacity:0!important;pointer-events:none!important}
.tbx-filebtn{display:inline-flex;align-items:center;gap:8px;height:46px;padding:0 16px;border-radius:12px;border:1px dashed #cfc9bd;background:#f7f5f1;color:#1c1d1f;font:inherit;font-weight:800;font-size:14px;cursor:pointer}
/* save button floats on its own – no light strip behind it */
.savebar{background:none!important;padding-top:8px!important;padding-bottom:8px!important;pointer-events:none}
.savebar>*{pointer-events:auto}
.savebar .btn{box-shadow:0 6px 18px rgba(28,29,31,.22)}`;
(function early() {
  const s = document.createElement('style'); s.textContent = EARLY_CSS + CAB_CSS + anaCSS + cvCSS + admCSS + SHEET_CSS + MK_CSS; (document.head || document.documentElement).appendChild(s);
  if (DARK) startDark();
  setTimeout(nativeBars, 300);
  photoChooser();
  /* visible file fields get an app-style button; the field itself stays (hidden) and does the work */
  const fileBtns = () => document.querySelectorAll('input[type=file]:not(.tbx-file)').forEach((inp) => {
    if (!inp.isConnected || inp.style.display === 'none' || inp.hidden || !inp.offsetParent) return;
    inp.classList.add('tbx-file');
    const b = document.createElement('button'); b.type = 'button'; b.className = 'tbx-filebtn';
    b.textContent = /image/i.test(inp.getAttribute('accept') || '') || !inp.getAttribute('accept') ? '📷 Додати фото' : '📎 Вибрати файл';
    b.addEventListener('click', () => inp.click());
    inp.insertAdjacentElement('beforebegin', b);
  });
  let fbT = null;
  new MutationObserver(() => { clearTimeout(fbT); fbT = setTimeout(fileBtns, 50); }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('toggle', () => setTimeout(fileBtns, 30), true);
  /* Buttons that are not ready yet (Google Maps / WhatsApp / "Додати рядок" before the fields are filled) point at "#".
     Tapping one used to jump the status page to the logist view. Only "Як бачить логіст →" may do that. */
  document.addEventListener('click', (ev) => {
    const a = ev.target && ev.target.closest ? ev.target.closest('a[href="#"]') : null;
    if (!a || a.closest('.edhead') || a.classList.contains('tbx-tab')) return;
    ev.preventDefault();
  }, true);
  if (!(PAGE === 'status' && PUBLIC_LINK)) accountButton();
  if (TOP) {
    /* a link to another tab: show that frame instead of loading the page again */
    document.addEventListener('click', (ev) => {
      const a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
      if (!a || (a.target && a.target !== '_self')) return;
      let u; try { u = new URL(a.getAttribute('href'), location.href); } catch (e) { return; }
      if (u.origin !== location.origin) return;
      const p = (u.pathname.split('/').pop() || '').replace(/\.html$/, '');
      if (PAGES.indexOf(p) < 0 || p === PAGE || u.searchParams.get('u')) return;
      if (p === 'status' && (u.hash || '').indexOf('#edit') !== 0) return;
      ev.preventDefault(); TOP.tbShow(p);
    }, true);
    /* links to other sites (Google Maps, phone…): open outside the app, never inside a frame */
    document.addEventListener('click', (ev) => {
      if (ev.defaultPrevented) return;
      const a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null; if (!a) return;
      let u; try { u = new URL(a.getAttribute('href'), location.href); } catch (e) { return; }
      if (u.origin === location.origin || u.protocol === 'javascript:' || u.protocol === 'blob:' || u.protocol === 'data:') return;
      ev.preventDefault();
      if (isNative()) TOP.location.href = u.href; else window.open(u.href, '_blank', 'noopener');
    });
    return;
  }
  window.addEventListener('load', () => setTimeout(() => {
    ['status', 'fahrtenbuch', 'ausgaben', 'planer'].forEach((p) => { if (p === PAGE) return; const l = document.createElement('link'); l.rel = 'prefetch'; l.href = p + '.html'; document.head.appendChild(l); });
  }, 1200));
})();

/* The link from the "Забув пароль" e-mail opens reset.html: set a new password right there */
async function resetFlow() {
  addCss();
  const h = new URLSearchParams((location.hash || '').replace(/^#/, '')), q = new URLSearchParams(location.search);
  const ov = document.createElement('div'); ov.className = 'tbx-ov'; document.body.appendChild(ov);
  const box = (inner) => { ov.innerHTML = '<div class="tbx-box"><h1>🚐 TB Transport</h1>' + inner + '</div>'; };
  const err = h.get('error_description') || q.get('error_description');
  let ok = false;
  try {
    if (h.get('access_token') && h.get('refresh_token')) { const r = await sb.auth.setSession({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token') }); ok = !r.error; }
    else if (q.get('code')) { const r = await sb.auth.exchangeCodeForSession(q.get('code')); ok = !r.error; }
  } catch (e) { ok = false; }
  history.replaceState(null, '', location.pathname);
  const typ = h.get('type') || q.get('type') || '';
  /* sign-up confirmation: the address is confirmed by Supabase before it sends you here */
  if (typ !== 'recovery' && !err && (ok || h.get('access_token') || q.get('code'))) {
    /* e-mail confirmed after sign-up */
    box('<p style="color:#178a4c;font-weight:800;font-size:16px">Пошту підтверджено ✓</p><p>Тепер відкрий додаток TB Transport і увійди своїм e-mail і паролем.</p>');
    return;
  }
  if (!ok) {
    if (typ !== 'recovery') { box('<p>' + (err ? 'Посилання вже не діє (' + esc(err) + ').' : 'Посилання вже не діє.') + ' Спробуй просто увійти в додатку – якщо пошта вже підтверджена, вхід спрацює.</p>'); return; }
    box('<p>' + (err ? 'Посилання вже не діє (' + esc(err) + ').' : 'Посилання вже не діє або використане.') + ' Відкрий додаток, натисни «Забув пароль» ще раз і перейди за новим листом.</p>'); return;
  }
  box('<p>Придумай новий пароль.</p><label>Новий пароль</label><input id="tbx-p1" type="password" autocomplete="new-password"><label>Повтори пароль</label><input id="tbx-p2" type="password" autocomplete="new-password"><button class="tbx-btn" id="tbx-go">Зберегти пароль</button><div class="tbx-msg" id="tbx-m"></div>');
  ov.querySelector('#tbx-go').onclick = async () => {
    const m = ov.querySelector('#tbx-m'), p1 = ov.querySelector('#tbx-p1').value, p2 = ov.querySelector('#tbx-p2').value;
    if (p1.length < 6) { m.textContent = 'Пароль – щонайменше 6 символів.'; return; }
    if (p1 !== p2) { m.textContent = 'Паролі не збігаються.'; return; }
    m.textContent = '⏳ …';
    const { error } = await sb.auth.updateUser({ password: p1 });
    if (error) { m.textContent = 'Не вдалося: ' + error.message; return; }
    box('<p style="color:#178a4c;font-weight:800">Пароль змінено ✓</p><p>Тепер відкрий додаток TB Transport і увійди з новим паролем.</p>');
  };
}

function savedUser() {
  try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i) || ''; if (/^sb-.*-auth-token$/.test(k)) { const j = JSON.parse(localStorage.getItem(k)); const u = j && (j.user || (j.currentSession && j.currentSession.user)); if (u && u.id) return u; } } } catch (e) {}
  return null;
}
async function start() {
  if (PAGE === 'reset') { readyResolve(); resetFlow(); return; }
  addCss();
  nicerSelects();
  /* back from the Google page on the website: the sign-in comes in the address (#access_token=…) */
  try { const h = new URLSearchParams(location.hash.slice(1)); if (h.get('access_token') && h.get('refresh_token')) { history.replaceState(null, '', location.pathname + location.search); await sb.auth.setSession({ access_token: h.get('access_token'), refresh_token: h.get('refresh_token') }); } } catch (e) { console.warn('google back', e); }
  if (/[?&]tbg=1/.test(location.search) && window.top === window) { location.replace(location.pathname.replace(/[^/]*$/, '')); return; }
  const { data } = await sb.auth.getSession();
  try { const rf = new URLSearchParams(location.search).get('ref'); if (rf && /^[0-9a-f]{8}$/.test(rf)) localStorage.setItem('tb_ref', rf); } catch (e) {}
  USER = data && data.session ? data.session.user : null;
  if (!USER && navigator.onLine === false) USER = savedUser(); /* offline: sign-in can't be refreshed now, it will be later */
  if (PAGE === 'status' && (PUBLIC_TOKEN || (PUBLIC_UID && (!USER || USER.id !== PUBLIC_UID)))) PUBLIC = true;
  if (!PUBLIC && !USER) USER = await loginScreen();
  if (USER && !PUBLIC) {
    try { await queueArrived(); } catch (e) {}
    const base = CFG.PUBLIC_BASE_URL || (!isNative() && /github\.io$/.test(location.hostname) ? location.origin + location.pathname.replace(/\/[^/]*$/, '') : '');
    TB_BASE = base ? base.replace(/\/$/, '') : '';
    window.TB_PUBLIC_URL = TB_BASE ? statusLink('u=' + USER.id) : '';
    try { await loadShareToken(); } catch (e) {}
    try { await loadProfile(); } catch (e) {}
    try {
      const mine = localStorage.getItem(LANG_KEY);
      if (PROFILE.lang && !mine && PROFILE.lang !== LANG) { localStorage.setItem(LANG_KEY, PROFILE.lang); reloadAll(); return; }
      if (!PROFILE.lang) saveProfile({ lang: LANG }).catch(() => {});
    } catch (e) {}
    { const p = MK.init(USER).then(() => MK.addTab()); if (PAGE === 'loads' && !MK.on()) await p;
      /* came by someone's invite link (?ref=…, kept since the landing page): tell the server once, for a new account only */
      p.then(() => { const r = localStorage.getItem('tb_ref'); if (r && !localStorage.getItem('tb_ref_done') && MK.on()) sb.rpc('tb_ref_set', { p_code: r }).then(({ error }) => { if (!error) localStorage.setItem('tb_ref_done', '1'); }); }).catch(() => {}); }
  } else window.TB_PUBLIC_URL = PUBLIC && LINK_BASE ? statusLink(PUBLIC_TOKEN ? 's=' + encodeURIComponent(PUBLIC_TOKEN) : 'u=' + encodeURIComponent(PUBLIC_UID)) : location.href.split('#')[0];
  sb.auth.onAuthStateChange((ev) => { if (ev === 'SIGNED_OUT') { MK.signedOut(); reloadAll(); } });
  if (PAGE !== 'loads') await placesReady();
  readyResolve();
  if (USER && !PUBLIC) { pushTapListen(); pushRunPending(); setTimeout(window.tbJoinRun, 600); }
  if (USER && !PUBLIC) setTimeout(flushQueue, 3000);
  if (USER && !PUBLIC) setTimeout(() => { fbWatch().catch(() => {}); }, 4000);
  if (USER && !PUBLIC) setTimeout(() => { pushSetup().catch(() => {}); }, 5000);
  if (USER && !PUBLIC) { cvLoop(); setTimeout(whatsNew, 2500); if (MK.role() !== 'logist') { setTimeout(autoBackup, 9000); document.addEventListener('visibilitychange', () => { if (!document.hidden) setTimeout(autoBackup, 4000); }); } }
  if (!PUBLIC && (PAGE === 'status' || PAGE === 'ausgaben')) vigWatch();
  if (!PUBLIC) accountButton(); else { const t = document.querySelector('.tbx-tab'); if (t) t.remove(); }
  if (PAGE === 'loads') { await I18N_READY; if (MK.on()) MK.boot(document.getElementById('mk')); else location.replace('status.html#edit-xdb74p99pkx74x'); }
  if (PAGE === 'status') await bootStatus(PUBLIC ? PUBLIC_UID : USER.id, PUBLIC ? PUBLIC_TOKEN : null);
}
/* ---------------- віньєтки: плашки «до якого числа діє» (Статус і Витрати) ---------------- */
const VIG_CSS = `
.tbx-vig{display:flex;flex-direction:column;gap:8px;margin:0 0 12px}
.tbx-vig .v{display:flex;align-items:center;gap:10px;background:#fff;border:1px solid #e6e2da;border-left:5px solid #178a4c;border-radius:14px;padding:10px 12px;font:600 14px/1.3 Manrope,system-ui,sans-serif;color:#1c1d1f}
.tbx-vig .v{-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;touch-action:pan-y;transition:transform .15s}
.tbx-vig .v.press{transform:scale(.97)}
.tbx-vig .hint2{font:600 11px/1.2 Manrope,system-ui,sans-serif;color:#9a9da2;text-align:center;margin-top:-2px}
.tbx-vig .v.warn{border-left-color:#d69a00;background:#fff8e6}
.tbx-vig .v.bad{border-left-color:#c93c3c;background:#fdeeee}
.tbx-vig .v.soon{border-left-color:#2a6bf2}
.tbx-vig .f{font-size:24px;line-height:1}
.tbx-vig .t{flex:1;min-width:0}.tbx-vig .t b{display:block;font-weight:800}.tbx-vig .t small{color:#6b6e73;font-size:12px}
.tbx-vig .d{font-weight:800;white-space:nowrap;font-size:13px;text-align:right}
.tbx-vig .v.warn .d{color:#9a6b00}.tbx-vig .v.bad .d{color:#c93c3c}.tbx-vig .v:not(.warn):not(.bad):not(.soon) .d{color:#178a4c}`;
const VIG_N = { AT: 'Австрія', CZ: 'Чехія', SK: 'Словаччина', HU: 'Угорщина', SI: 'Словенія', CH: 'Швейцарія', BG: 'Болгарія', RO: 'Румунія', MD: 'Молдова' };
const vigFlag = (c) => String(c || '').toUpperCase().replace(/[A-Z]/g, (ch) => String.fromCodePoint(127397 + ch.charCodeAt(0)));
const vigIso = (d) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const vigFmt = (iso) => String(iso || '').split('-').reverse().join('.');
function vigHTML(items) {
  const today = vigIso(new Date()), t0 = new Date(today + 'T12:00:00'), by = {};
  (items || []).forEach((x) => { if (!x.c || !x.to) return; const cur = by[x.c]; if (!cur || x.to > cur.to) by[x.c] = x; });
  const rows = Object.values(by).map((x) => Object.assign({}, x, { left: Math.round((new Date(x.to + 'T12:00:00') - t0) / 864e5) }))
    .filter((x) => x.left >= -14).sort((a, b) => a.left - b.left);
  if (!rows.length) return '';
  return '<div class="tbx-vig">' + rows.map((x) => {
    const later = x.from && x.from > today;
    const cls = x.left <= 0 ? 'bad' : x.left <= 7 ? 'warn' : later ? 'soon' : '';
    const d = x.left < 0 ? 'закінчилась' : x.left === 0 ? 'останній день' : later ? 'почне діяти<br>' + vigFmt(x.from) : 'ще ' + x.left + ' дн.';
    return '<div class="v ' + cls + '" data-vc="' + esc(x.c) + '"><span class="f">' + vigFlag(x.c) + '</span><span class="t"><b>Віньєтка · ' + esc(VIG_N[x.c] || x.c) + '</b><small>' + (x.left < 0 ? 'діяла' : 'діє') + ' до ' + vigFmt(x.to) + '</small></span><span class="d">' + d + '</span></div>';
  }).join('') + '<div class="hint2">Затисни плашку, щоб прибрати віньєтку</div></div>';
}
let VIG = null;
async function vigLoad() {
  if (!USER || PUBLIC) return;
  try {
    const cut = vigIso(new Date(Date.now() - 15 * 864e5));
    const { data, error } = await sb.from('docs').select('id,data').eq('ns', 'ausgaben').gte('data->>vigTo', cut);
    if (error) return;
    VIG = (data || []).filter((r) => r.data && r.data.vigC && r.data.vigTo).map((r) => ({ c: r.data.vigC, from: r.data.vigFrom || '', to: r.data.vigTo, id: r.id, data: r.data }));
    vigPaint(true);
  } catch (e) {}
}
function vigPaint(force) {
  const el = document.getElementById('tbvig'); if (!el || VIG === null) return;
  if (!force && el.dataset.done) return;
  el.dataset.done = '1'; el.innerHTML = vigHTML(VIG);
  el.querySelectorAll('.v[data-vc]').forEach(vigPress);
}
/* затиснути плашку ~0,6 с → питання → віньєтка зникає (сама витрата лишається) */
function vigPress(card) {
  let t = null, x0 = 0, y0 = 0;
  const stop = () => { clearTimeout(t); t = null; card.classList.remove('press'); };
  card.addEventListener('pointerdown', (e) => {
    x0 = e.clientX; y0 = e.clientY; card.classList.add('press');
    t = setTimeout(() => { stop(); try { navigator.vibrate && navigator.vibrate(30); } catch (er) {} vigDelete(card.getAttribute('data-vc')); }, 600);
  });
  card.addEventListener('pointermove', (e) => { if (t && Math.hypot(e.clientX - x0, e.clientY - y0) > 10) stop(); });
  ['pointerup', 'pointercancel', 'pointerleave'].forEach((ev) => card.addEventListener(ev, stop));
  card.addEventListener('contextmenu', (e) => e.preventDefault());
}
async function vigDelete(c) {
  const list = (VIG || []).filter((x) => x.c === c); if (!list.length) return;
  const last = list.reduce((a, b) => (b.to > a.to ? b : a));
  const ok = await tbDialog({ title: 'Прибрати віньєтку?', text: (VIG_N[c] || c) + ', діє до ' + vigFmt(last.to) + '. Плашка зникне, а сама витрата залишиться у Витратах.', ok: 'Прибрати', cancel: 'Скасувати', danger: true });
  if (!ok) return;
  let bad = 0;
  for (const x of list) {
    const d = Object.assign({}, x.data, { vigC: '', vigT: '', vigFrom: '', vigTo: '' });
    const { error } = await sb.from('docs').update({ data: d, updated_at: new Date().toISOString() }).eq('ns', 'ausgaben').eq('id', x.id).eq('user_id', USER.id);
    if (error) bad++;
  }
  try { localStorage.setItem('tb_vig', String(Date.now())); } catch (e) {}
  await vigLoad();
  tbxToast(bad ? 'Не вдалося прибрати – перевір інтернет' : 'Віньєтку прибрано ✓', 2500);
}
function vigWatch() {
  if (!document.getElementById('tbx-vig-css')) { const st = document.createElement('style'); st.id = 'tbx-vig-css'; st.textContent = VIG_CSS; document.head.appendChild(st); }
  window.tbVigReload = vigLoad;
  new MutationObserver(() => vigPaint(false)).observe(document.body, { childList: true, subtree: true });
  window.addEventListener('storage', (e) => { if (e.key === 'tb_vig') vigLoad(); });
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') vigLoad(); });
  setInterval(() => vigPaint(true), 30 * 60e3); /* о півночі лічильник днів оновиться сам */
  vigLoad();
}
/* Pages changed on the website? Reload once to get them (the phone may keep old copies for a few minutes) */
const MY_VER = (() => { try { return new URL(document.currentScript.src).searchParams.get('v') || ''; } catch (e) { return ''; } })();
async function pagesCheck() {
  if (!MY_VER) return;
  try {
    const r = await fetch('version.txt?t=' + Date.now(), { cache: 'no-store' }); if (!r.ok) return;
    const v = (await r.text()).trim();
    if (v && v !== MY_VER && sessionStorage.getItem('tbx-reloaded') !== v) { sessionStorage.setItem('tbx-reloaded', v); reloadAll(); }
  } catch (e) {}
}
pagesCheck();
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') pagesCheck(); });
/* New APK published? Check once a day and offer it (pages themselves update from the website) */
async function apkCheck() {
  try {
    if (TOP && TOP.tbCur !== PAGE) return;
    /* щоразу при відкритті додатка (і коли повертаєшся в нього через 15+ хв), один раз на всі вкладки */
    const host = TOP || window, now = Date.now();
    /* at most once per 2 minutes, and the pause starts only after a successful check –
       before, one check that failed (or ran just before a release) hid the bar for 15 minutes */
    if (host.tbxApkLast && now - host.tbxApkLast < 2 * 60e3) return;
    const { App } = await import('@capacitor/app'); const info = await App.getInfo();
    const r = await fetch('https://api.github.com/repos/TarasBek/tbtransport/releases/latest?t=' + now, { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
    if (!r.ok) return; const rel = await r.json(); host.tbxApkLast = now;
    const latest = parseInt(String(rel.tag_name || '').replace(/^v1\./, ''), 10), mine = parseInt(info.build, 10);
    if (!latest || !mine || latest <= mine) return;
    if (document.getElementById('tbx-apk-bar')) return;
    const bar = document.createElement('div'); bar.id = 'tbx-apk-bar';
    bar.style.cssText = 'position:fixed;left:10px;right:10px;top:calc(10px + env(safe-area-inset-top));z-index:9500;background:#1c1d1f;color:#fff;border-radius:14px;padding:12px 14px;display:flex;align-items:center;gap:10px;font:700 14px/1.3 Manrope,system-ui,sans-serif;box-shadow:0 6px 20px rgba(0,0,0,.25)';
    bar.innerHTML = '<span style="flex:1">Є нова версія додатка (1.' + latest + ')</span><button data-u style="border:0;border-radius:10px;background:#178a4c;color:#fff;font:inherit;padding:9px 12px">Оновити</button><button data-x style="border:0;background:none;color:#aaa;font-size:18px;padding:4px">✕</button>';
    bar.querySelector('[data-u]').onclick = () => { window.open('https://github.com/TarasBek/tbtransport/releases/latest/download/TB-Transport.apk', '_system'); bar.remove(); };
    bar.querySelector('[data-x]').onclick = () => bar.remove();
    document.body.appendChild(bar);
  } catch (e) {}
}
if (isNative()) {
  setTimeout(apkCheck, 2500);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') setTimeout(apkCheck, 1500); });
}
/* Кабінет → «Перевірити оновлення»: одразу, без 12-годинної паузи */
const APK_URL = 'https://github.com/TarasBek/tbtransport/releases/latest/download/TB-Transport.apk';
window.tbUpdateNow = () => updateCheckNow();
async function updateCheckNow() {
  tbxToast('⏳ Перевіряю…', 0);
  let latest = 0, mine = 0;
  try {
    const { App } = await import('@capacitor/app'); const info = await App.getInfo(); mine = parseInt(info.build, 10) || 0;
    const r = await fetch('https://api.github.com/repos/TarasBek/tbtransport/releases/latest?t=' + Date.now(), { headers: { Accept: 'application/vnd.github+json' }, cache: 'no-store' });
    if (!r.ok) throw new Error('GitHub ' + r.status);
    const rel = await r.json(); latest = parseInt(String(rel.tag_name || '').replace(/^v1\./, ''), 10) || 0;
  } catch (e) {
    tbxToast('', 1);
    const go = await tbDialog({ title: 'Не вдалося перевірити', text: 'Немає зв\'язку з GitHub. Можна просто завантажити останню версію.', ok: 'Завантажити', cancel: 'Закрити' });
    if (go) window.open(APK_URL, '_system');
    return;
  }
  tbxToast('', 1);
  if (latest && mine && latest <= mine) {
    await tbDialog({ title: 'Остання версія ✓', text: 'У тебе версія 1.' + mine + ', це найновіша.', ok: 'Добре' });
    return;
  }
  const go = await tbDialog({ title: 'Є нова версія 1.' + latest, text: 'Зараз у тебе 1.' + (mine || '?') + '. Завантаж файл і встанови поверх – дані залишаться, вони в хмарі.', ok: 'Встановити', cancel: 'Пізніше' });
  if (go) window.open(APK_URL, '_system');
}
joinListen();
/* Android back button: go back a page, exit on the first one */
if (isNative()) import('@capacitor/app').then(({ App }) => App.addListener('backButton', ({ canGoBack }) => {
  if (TOP) {
    if (TOP.tbCur !== PAGE) return; /* every frame hears it – only the visible one answers */
    if (PAGE === 'status' && location.hash.indexOf('#edit') !== 0) { history.back(); return; } /* leave the logist preview */
    if (document.querySelector('.tbx-sh-bg')) { document.querySelector('.tbx-sh-bg').remove(); return; }
    if (document.querySelector('.tbx-cab')) { window.tbHidden(); return; }
    if (window.tbMkBack && window.tbMkBack()) return;
    if (!TOP.tbBack()) App.exitApp(); return;
  }
  if (canGoBack) history.back(); else App.exitApp();
})).catch(() => {});
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
