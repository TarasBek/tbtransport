import { MK_CSS, makeMarket } from './market.js';
import { CFG, I18N_READY, LANG, LANG_KEY, PAGE, PAGES, PUBLIC, PUBLIC_LINK, PUBLIC_TOKEN, PUBLIC_UID, READY, TOP, USER, pdfLib, placesReady, readyResolve, reloadAll, sb, setPublic, setUser, tr } from './app/core.js';
import { admCSS } from './app/admin.js';
import { anaCSS } from './app/analytics.js';
import { autoBackup, whatsNew } from './app/backup.js';
import { CAB_CSS } from './app/cabinet.js';
import { NB_LOAD, cvAgo, cvCSS, cvKm, cvLeaflet, cvLoop, cvMyName, cvPos, joinListen, nbCall, nbCap, nbRuns, nbStart, nbStop } from './app/convoy.js';
import { OFF, flushQueue, isNetErr, makeDb, queueArrived } from './app/data.js';
import { SHEET_CSS, nicerSelects, shrinkPhoto, tbDialog, tbxToast } from './app/dialogs.js';
import { LINK_BASE, TB_BASE, artifact, bootStatus, loadShareToken, saveBytes, setTbBase, statusLink } from './app/export.js';
import { assets, downloads, drive, driveConnect, isNative, pickFiles } from './app/files.js';
import { PROFILE, loadProfile, saveProfile } from './app/loader.js';
import { accountButton, noTable } from './app/parts.js';
import { photoChooser } from './app/picker.js';
import { pageNav } from './app/pagenav.js';
import { shareUrl } from './app/profile.js';
import { fbWatch, pushRunPending, pushSetup, pushTapListen } from './app/push.js';
import { anorm, cc2, classicSearch, classicSearchRaw, mcp, sameCity, tbAddrParse, ttGet } from './app/tomtom.js';
import { addCss, esc, loginScreen } from './app/ui.js';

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
  pageNav(PAGE); /* the bottom menu of the classic pages */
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
  setUser(data && data.session ? data.session.user : null);
  if (!USER && navigator.onLine === false) setUser(savedUser()); /* offline: sign-in can't be refreshed now, it will be later */
  if (PAGE === 'status' && (PUBLIC_TOKEN || (PUBLIC_UID && (!USER || USER.id !== PUBLIC_UID)))) setPublic(true);
  if (!PUBLIC && !USER) setUser(await loginScreen());
  if (USER && !PUBLIC) {
    try { await queueArrived(); } catch (e) {}
    const base = CFG.PUBLIC_BASE_URL || (!isNative() && /github\.io$/.test(location.hostname) ? location.origin + location.pathname.replace(/\/[^/]*$/, '') : '');
    setTbBase(base ? base.replace(/\/$/, '') : '');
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

export { APK_URL, MK, MY_VER, setTheme, themePref, updateCheckNow };
