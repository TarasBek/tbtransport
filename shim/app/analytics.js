/* analytics – cut out of shim/index.js; shared names come in through the imports below */
import { LANG, LOCALE, sb, tr } from './core.js';
import { OFF, withPending } from './data.js';
import { reportSave } from './export.js';
import { esc } from './ui.js';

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

export { anaCSS, anaIso, anaNum, anaPreview, anaRange, anaRows, anaVr, analyticsView };
