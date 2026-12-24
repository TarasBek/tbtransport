/* Excel report for the accountant: trips + expenses of one period, straight from Supabase.
   Headings are German on purpose: the file goes to an Austrian accounting office. */
import { buildXlsx, excelDate, colName, S } from './xlsx.js';
const r2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
const eur = (v) => ({ v: r2(v), s: S.eur }), bold = (v) => ({ v, s: S.bold });
const fmtD = (s) => s.split('-').reverse().join('.');
/* trips / exps: [{id, data}] as stored; urls: Map(file id -> link); num, vatBack: same rules as the analytics page */
export function reportSheets({ a, b, trips, exps, urls, num, vatBack }) {
  const inP = (r) => r.id !== 'settings' && r.id !== 'logists' && r.data && /^\d{4}-\d\d-\d\d/.test(r.data.date || '') && r.data.date.slice(0, 10) >= a && r.data.date.slice(0, 10) <= b;
  const byDate = (x, y) => x.data.date.localeCompare(y.data.date) || String(x.id).localeCompare(String(y.id));
  const T = trips.filter(inP).sort(byDate), E = exps.filter(inP).sort(byDate);
  const fl = (r, k) => (Array.isArray(r.data[k]) ? r.data[k] : []);
  const maxF = (L, k, on) => Math.max(L.some((r) => r.data[on] && !fl(r, k).length) ? 1 : 0, ...L.map((r) => fl(r, k).length));
  const fcells = (r, k, on, label) => { const L = fl(r, k); if (!L.length) return r.data[on] ? ['im Google Drive'] : []; return L.map((f, i) => { const u = urls && urls.get(f.id); return u ? { v: label + ' ' + (i + 1), s: S.link, link: u } : label + ' ' + (i + 1) + ' (in der App)'; }); };
  const sum = (col, n, v, s) => ({ v: r2(v), f: `SUM(${colName(col)}2:${colName(col)}${n + 1})`, s });
  const heads = (L, label, n) => L.concat(Array.from({ length: n }, (_, i) => label + ' ' + (i + 1))).map((v) => ({ v, s: S.head }));
  /* trips */
  const nc = maxF(T, 'cmr', 'cmrOn'); let km = 0, inc = 0, open = 0;
  const tr = [heads(['Datum', 'Von', 'Nach', 'Zwischenstopps', 'km', 'Preis netto EUR', 'Kunde', 'Bezahlt', 'Rechnung', 'Notiz'], 'CMR', nc)];
  const place = (c, s) => [s, c].map((x) => String(x || '').trim()).filter(Boolean).join(', ');
  T.forEach((r) => { const d = r.data, k = Math.round(num(d.km)), p = r2(num(d.price)); km += k; inc += p; if (!d.paid) open += p;
    tr.push([{ v: excelDate(d.date), s: S.date }, place(d.from, d.fromA), place(d.to, d.toA), (Array.isArray(d.via) ? d.via : []).map((v) => place(v && v.c, v && v.a)).filter(Boolean).join(' → '), { v: k, s: S.int }, eur(p), d.client || '', d.paid ? 'ja' : 'nein', d.inv || '', d.note || '', ...fcells(r, 'cmr', 'cmrOn', 'CMR')]); });
  if (T.length) tr.push([bold('Summe'), null, null, null, sum(4, T.length, km, S.intB), sum(5, T.length, inc, S.eurB)]);
  /* expenses */
  const nf = maxF(E, 'files', 'fileOn'); let br = 0, ne = 0, us = 0, vo = 0; const cats = {};
  const ex = [heads(['Datum', 'Kategorie', 'Lieferant', 'Brutto EUR', 'USt %', 'Netto EUR', 'USt EUR', 'Vorsteuer EUR', 'Zahlung', 'Liter', 'km-Stand', 'Notiz'], 'Beleg', nf)];
  E.forEach((r) => { const d = r.data, cat = d.cat || 'Sonstiges', vat = d.vat == null ? 20 : num(d.vat), g = r2(num(d.amount)), n = r2(g / (1 + vat / 100)), u = r2(g - n);
    const back = (d.vr == null ? vatBack(cat, vat) : !!d.vr && vat > 0) ? u : 0; br += g; ne += n; us += u; vo += back;
    const c = (cats[cat] = cats[cat] || [0, 0, 0]); c[0] += g; c[1] += n; c[2] += back;
    ex.push([{ v: excelDate(d.date), s: S.date }, cat, d.vendor || '', eur(g), vat, eur(n), eur(u), eur(back), d.pay || '', num(d.liters) ? eur(num(d.liters)) : '', num(d.odo) ? { v: num(d.odo), s: S.int } : '', d.note || '', ...fcells(r, 'files', 'fileOn', 'Beleg')]); });
  if (E.length) ex.push([bold('Summe'), null, null, sum(3, E.length, br, S.eurB), null, sum(5, E.length, ne, S.eurB), sum(6, E.length, us, S.eurB), sum(7, E.length, vo, S.eurB)]);
  /* summary */
  const su = [[bold('TB Transport – Bericht')], ['Zeitraum', fmtD(a) + ' – ' + fmtD(b)], [],
    ['Fahrten', { v: T.length, s: S.int }], ['Kilometer', { v: km, s: S.int }], ['Einnahmen netto EUR', eur(inc)], ['davon offen EUR', eur(open)], [],
    ['Ausgaben brutto EUR', eur(br)], ['Vorsteuer EUR', eur(vo)], ['Ausgaben ohne Vorsteuer EUR', eur(br - vo)], [bold('Ergebnis EUR'), { v: r2(inc - br + vo), s: S.eurB }], [],
    ['Kategorie', 'Brutto EUR', 'Netto EUR', 'Vorsteuer EUR'].map((v) => ({ v, s: S.head })), ...Object.entries(cats).sort((x, y) => y[1][0] - x[1][0]).map(([c, v]) => [c, eur(v[0]), eur(v[1]), eur(v[2])])];
  return { trips: T.length, exps: E.length, sheets: [
    { name: 'Übersicht', widths: [32, 24, 14, 14], rows: su },
    { name: 'Fahrten', freeze: true, widths: [12, 34, 34, 30, 9, 16, 24, 9, 14, 28].concat(Array(nc).fill(16)), rows: tr },
    { name: 'Ausgaben', freeze: true, widths: [12, 18, 28, 12, 8, 12, 11, 14, 14, 9, 11, 28].concat(Array(nf).fill(16)), rows: ex }] };
}
export const reportFile = (o) => { const r = reportSheets(o); return { trips: r.trips, exps: r.exps, bytes: buildXlsx(r.sheets) }; };
