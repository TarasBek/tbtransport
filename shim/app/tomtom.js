/* tomtom – cut out of shim/index.js; shared names come in through the imports below */
import { CapacitorHttp } from '@capacitor/core';
import { CFG, tomtomSdk } from './core.js';
import { tbxToast } from './dialogs.js';
import { isNative } from './files.js';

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

export { anorm, cc2, classicSearch, classicSearchRaw, mcp, sameCity, tbAddrParse, ttGet };
