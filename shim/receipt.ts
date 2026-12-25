/* Reads a fuel / toll / hotel receipt from its recognised text (ML Kit lines with their place on the photo).
   Finds: total (brutto), date, litres, VAT %, vendor, category and how it was paid. Everything it is not sure about stays empty –
   the person checks the form before saving. Works for German, Austrian, Polish, Czech, Portuguese, Spanish, Italian, French receipts. */

/** one recognised line of text and where it is on the photo (ML Kit) */
export interface OcrLine { t: string; x?: number; y?: number; w?: number; h?: number }
/** what the expense form gets; every field is optional – unsure means empty */
export interface Receipt { amount?: string; date?: string; liters?: string; vat?: string; vendor?: string; cat?: string; pay?: string; cur?: string }

const NUM = /(\d{1,3}(?:[ .]\d{3})*|\d+)[.,](\d{2})(?!\d)/g; // 1.234,56 · 1234.56 · 54,30
const money = (s: string): number[] => { const r: number[] = []; let m: RegExpExecArray | null; NUM.lastIndex = 0; while ((m = NUM.exec(s))) r.push(parseFloat(m[1].replace(/[ .]/g, '') + '.' + m[2])); return r; };
const TOTAL = /\b(summe|gesamt(betrag|summe)?|zu zahlen|endbetrag|total(e)?|betrag|suma|razem|do zap[łl]aty|celkem|k [uú]hrad[eě]|spolu|total a pagar|a pagar|importe|totale|da pagare|montant|net [àa] payer|ttc)\b/i; // not «bar»: the cash given can be more than the total
const NOT_TOTAL = /\b(netto|zwischensumme|ust|mwst|vat|ptu|dph|iva|tva|steuer|r[üu]ckgeld|wechselgeld|gegeben|change|rabatt|discount|punkte|bonus)\b/i;
const BRANDS: [string, string][] = [['OMV', 'Diesel'], ['Shell', 'Diesel'], ['BP', 'Diesel'], ['Aral', 'Diesel'], ['Eni', 'Diesel'], ['Agip', 'Diesel'], ['JET', 'Diesel'], ['Avia', 'Diesel'], ['Turmöl', 'Diesel'], ['Orlen', 'Diesel'], ['Lotos', 'Diesel'], ['Circle K', 'Diesel'],
  ['Esso', 'Diesel'], ['TotalEnergies', 'Diesel'], ['Total', 'Diesel'], ['Galp', 'Diesel'], ['Repsol', 'Diesel'], ['Cepsa', 'Diesel'], ['Moeve', 'Diesel'], ['MOL', 'Diesel'], ['Slovnaft', 'Diesel'], ['Benzina', 'Diesel'], ['Lukoil', 'Diesel'], ['Q8', 'Diesel'],
  ['Tamoil', 'Diesel'], ['Petrol', 'Diesel'], ['INA', 'Diesel'], ['Socar', 'Diesel'], ['Rompetrol', 'Diesel'], ['Gulf', 'Diesel'], ['Star', 'Diesel'], ['Westfalen', 'Diesel'], ['Hem', 'Diesel'], ['Intermarché', 'Diesel'], ['Prio', 'Diesel'], ['Doil', 'Diesel'],
  ['ASFINAG', 'Maut/Vignette'], ['Via Verde', 'Maut/Vignette'], ['Autostrade', 'Maut/Vignette'], ['Brisa', 'Maut/Vignette'], ['Sanef', 'Maut/Vignette'], ['Vinci', 'Maut/Vignette'], ['APRR', 'Maut/Vignette'], ['Abertis', 'Maut/Vignette'],
  ['Ibis', 'Unterkunft'], ['B&B Hotel', 'Unterkunft'], ['Motel One', 'Unterkunft'], ['Hotel', 'Unterkunft']];
const CAT_WORDS: [RegExp, string][] = [[/\b(diesel|dk|on\b|gas[oó]leo|gasolio|gazole|nafta|adblue)\b/i, 'Diesel'], [/\b(maut|vignette|peaje|portagem|p[ée]age|autostrada|myto|d[áa]lni[čc]n[íi])\b/i, 'Maut/Vignette'],
  [/\b(hotel|pension|[üu]bernachtung|zimmer|alojamento|hostel|motel|nocleg)\b/i, 'Unterkunft'], [/\b(parken|parkhaus|parking|estacionamento|parkoviště)\b/i, 'Parken'],
  [/\b(w[äa]sche|waschanlage|car ?wash|lavagem|myjnia)\b/i, 'Waschen'], [/\b(restaurant|caf[eé]|imbiss|men[üu]|speisen|getr[äa]nke)\b/i, 'Spesen/Essen']];
const iso = (y: string | number, m: number, d: number): string => { y = +y < 100 ? 2000 + +y : +y; if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2015 || y > 2100) return ''; return y + '-' + String(m).padStart(2, '0') + '-' + String(d).padStart(2, '0'); };

/* rows: lines whose vertical middles are close are one row on the paper (ML Kit often splits «SUMME ..... 54,30» into two lines) */
function rows(lines: OcrLine[] | null | undefined): string[] {
  const L = (lines || []).filter((l) => l && l.t).map((l) => ({ t: l.t, y: (l.y || 0) + (l.h || 0) / 2, h: l.h || 20, x: l.x || 0 })).sort((a, b) => a.y - b.y);
  const R: { y: number; h: number; p: { t: string; y: number; h: number; x: number }[] }[] = [];
  L.forEach((l) => { const r = R.find((q) => Math.abs(q.y - l.y) < Math.max(q.h, l.h) * 0.6); if (r) { r.p.push(l); } else R.push({ y: l.y, h: l.h, p: [l] }); });
  return R.map((r) => r.p.sort((a, b) => a.x - b.x).map((p) => p.t).join(' '));
}

export function parseReceipt(text: string | null | undefined, lines: OcrLine[] | null | undefined, today?: string): Receipt {
  const R = lines && lines.length ? rows(lines) : String(text || '').split(/\n+/), all = R.join('\n'), out: Receipt = {};
  /* total: a row with a total word and an amount; the last such row wins (receipts end with the total); else the biggest amount */
  let tot: number | null = null;
  R.some((r) => { if (TOTAL.test(r) && !NOT_TOTAL.test(r)) { const m = money(r); if (m.length) { tot = Math.max(...m); return true; } } return false; }); /* the first total row: below it come cash given and change */
  if (tot == null) { const m = money(all.replace(/\b\d{1,2}[.,]\d{1,2}[.,]\d{2,4}\b/g, '')).filter((v) => v < 5000); if (m.length) tot = Math.max(...m); }
  if (tot != null && tot > 0 && tot < 20000) out.amount = tot.toFixed(2).replace('.', ',');
  /* date: dd.mm.yyyy, dd/mm/yy, dd-mm-yyyy or yyyy-mm-dd; not in the future */
  let m: RegExpMatchArray | null = all.match(/\b(\d{1,2})[./-](\d{1,2})[./-](\d{2,4})\b/), dt = '';
  if (m) dt = iso(m[3], +m[2], +m[1]);
  if (!dt && (m = all.match(/\b(20\d{2})[./-](\d{1,2})[./-](\d{1,2})\b/))) dt = iso(m[1], +m[2], +m[3]);
  if (dt && (!today || dt <= today)) out.date = dt;
  /* litres: «52,31 l», «52.31 L», «Liter 52,31», «52,31 Ltr» */
  m = all.match(/(\d{1,3}[.,]\d{2,3})\s*(l|ltr|liter|litr[oy]?|lt)\b/i) || all.match(/\b(?:liter|litros?|litri|ltr)\b[^\d\n]{0,12}(\d{1,3}[.,]\d{2,3})/i);
  if (m) { const v = parseFloat(m[1].replace(',', '.')); if (v > 1 && v < 400) out.liters = v.toFixed(2).replace('.', ','); }
  /* VAT %: the rate that appears with % and a tax word, or the commonest % */
  const P: { v: number; tax: boolean }[] = []; R.forEach((r) => { const re = /(\d{1,2}(?:[.,]\d)?)\s*%/g; let q: RegExpExecArray | null; while ((q = re.exec(r))) { const v = parseFloat(q[1].replace(',', '.')); if (v >= 0 && v <= 27) P.push({ v, tax: /ust|mwst|vat|ptu|dph|iva|tva|steuer|tax/i.test(r) }); } });
  const pv = (P.find((p) => p.tax) || P[0]); if (pv) out.vat = String(pv.v).replace('.', ',');
  /* vendor and category: a known brand in the first rows, else words of the receipt */
  const hit = (r: string, x: [string, string]): boolean => new RegExp('(^|[^A-Za-zÀ-ž])' + x[0].replace(/[.*+?^${}()|[\]\\&]/g, '\\$&') + '([^A-Za-zÀ-ž]|$)', 'i').test(r) && !(x[0] === 'Total' && (TOTAL.test(r) && /\d|pagar|payer|betrag/i.test(r)));
  let b: [string, string] | null | undefined = null; R.slice(0, 8).some((r) => (b = BRANDS.find((x) => hit(r, x))) != null); /* the brand in the topmost row wins (the name is printed first) */
  if (!b) b = BRANDS.find((x) => x[0].length > 4 && x[0] !== 'Total' && all.toLowerCase().includes(x[0].toLowerCase()));
  if (b) { out.vendor = b[0]; out.cat = b[1]; }
  else { const first = R.find((r) => /[A-Za-zÀ-ž]{3,}/.test(r) && !/\d{3,}/.test(r)); if (first) out.vendor = first.trim().slice(0, 40); }
  const cw = CAT_WORDS.find((c) => c[0].test(all)); if (cw && (!out.cat || (out.cat === 'Diesel' && cw[1] === 'Waschen'))) out.cat = cw[1];
  if (out.liters && !out.cat) out.cat = 'Diesel';
  /* not euros: the person has to convert (the app keeps expenses in EUR) */
  const C = ([[/\b(pln|z[łl])\b/i, 'PLN'], [/\b(czk|k[čc])\b/i, 'CZK'], [/\b(huf|ft)\b/i, 'HUF'], [/\bchf\b/i, 'CHF'], [/\b(ron|lei)\b/i, 'RON'], [/\b(sek|dkk|nok)\b/i, 'SEK/DKK/NOK'], [/(gbp|£)/i, 'GBP'], [/\b(bgn|лв)\b/i, 'BGN']] as [RegExp, string][]).find((c) => c[0].test(all));
  if (C && !/\beur\b|€/i.test(all)) out.cur = C[1];
  /* how it was paid */
  if (/\buta\b/i.test(all)) out.pay = 'UTA'; else if (/\b(bar(geld)?|cash|got[óo]wka|hotovost|numer[áa]rio|efectivo|contanti|esp[èe]ces)\b/i.test(all) && !/\b(bankomat|karte|card|visa|master)/i.test(all)) out.pay = 'Bar';
  else if (/\b(karte|card|visa|master(card)?|maestro|debit|ec[- ]?karte|girocard|kart[aą]|cart[aã]o|tarjeta|carte|bankomat|contactless|kontaktlos)\b/i.test(all)) out.pay = 'Karte';
  return out;
}
