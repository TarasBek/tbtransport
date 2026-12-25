/* core – cut out of shim/index.js; shared names come in through the imports below */
import { createClient } from '@supabase/supabase-js';

/* TB Transport – runs the Claude-artifact pages outside Claude.
   Replaces window.claude.use(...) with: Supabase (accounts, cloud data, files)
   and the TomTom Maps SDK (same GeoJSON answers the TomTom connector gives). */

const CFG = window.TB_CONFIG || {};
const PAGE = (location.pathname.split('/').pop() || 'index.html').replace(/\.html$/, '') || 'index';
const QS = new URLSearchParams(location.search);
const PUBLIC_UID = QS.get('u');
const PUBLIC_TOKEN = QS.get('s');   /* new-style logist link: a code that can be replaced (old links then stop) */
const PUBLIC_LINK = !!(PUBLIC_UID || PUBLIC_TOKEN);
const HOOKS = {}; /* functions the base gets from later parts (so the base itself depends on nothing) */
/* ---------------- 🌐 languages: the pages are written in Ukrainian; for other languages every visible
   text is swapped from a dictionary (www/i18n/<lang>.json) as it appears. Default: English. ---------------- */
const LANGS = [['en', 'English'], ['de', 'Deutsch'], ['fr', 'Français'], ['pl', 'Polski'], ['es', 'Español'], ['cs', 'Čeština'], ['sk', 'Slovenčina'], ['uk', 'Українська']];
const LANG_KEY = 'tb_lang';
const I18N_VER = 'bdcc172d'; /* hash of www/i18n/*.json – the phone refetches the dictionary when it changes */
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
  try { if (typeof USER !== 'undefined' && USER && HOOKS.saveProfile) HOOKS.saveProfile({ lang: l }).catch(() => {}); } catch (e) {}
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
const setUser = (u) => { USER = u; }, setPublic = (v) => { PUBLIC = v; }; /* other modules change them only through these */
let readyResolve;
const READY = new Promise((r) => (readyResolve = r));

export { CFG, HOOKS, I18N_READY, LANG, LANG_KEY, LOCALE, PAGE, PAGES, PUBLIC, PUBLIC_LINK, PUBLIC_TOKEN, PUBLIC_UID, READY, TOP, USER, langSelect, pdfLib, placesReady, readyResolve, reloadAll, sb, setLang, setPublic, setUser, tomtomSdk, tr };
