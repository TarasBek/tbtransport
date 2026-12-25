/* documents shown inside the app before the PDF: order, invoice, e-CMR, delivery proof – pure functions of their data */
import { esc } from '../app/ui.js';
import type { Person, Party, Firm, OrderDoc, InvoiceDoc, EcmrDoc, Signature, Load } from '../types';

type Line = string | null | undefined | false;

const phoneOf = (s: string): string | null => { const n = String(s).replace(/\(0\)/g, '').replace(/[^\d+]/g, '').replace(/^00/, '+'); return /^\+[1-9]\d{7,14}$/.test(n) ? n.slice(1) : null; };
const firmOf = (p: Person | null | undefined): Firm => (p && p.firm) || {};
const ccOf = (p: Person | null | undefined): string => { const v = String((p && p.vat) || '').slice(0, 2).toUpperCase(); return /^[A-Z]{2}$/.test(v) ? v : (firmOf(p).country || ''); };
const firmReady = (p: Person | null | undefined): boolean => !!(p && (p.company || p.name) && firmOf(p).addr && firmOf(p).city && firmOf(p).country);
const orderNo = (l: Pick<Load, 'id' | 'created_at'>): string => 'TB-' + String(l.created_at || '').slice(2, 10).replace(/-/g, '') + '-' + String(l.id).slice(0, 4).toUpperCase();
const iso = (d: Date): string => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
const dmy = (s: string | null | undefined): string => (s ? String(s).slice(0, 10).split('-').reverse().join('.') : '');
const fname = (s: string): string => String(s).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim();
const partyOf = (p: Person): Party => { const f = firmOf(p); return { company: p.company || '', name: p.name || '', phone: p.phone || '', vat: p.vat || '', email: f.email || '', addr: f.addr || '', zip: f.zip || '', city: f.city || '', country: f.country || '', vies: f.vies || p.vat_address || '', gisa: f.gisa || '' }; };
const money = (n: number | string | null | undefined): string => Number(n || 0).toLocaleString('de-AT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const pty = (p: Partial<Party>): Line[] => [p.company || p.name, p.addr, [p.zip, p.city].filter(Boolean).join(' ') + (p.country ? (p.zip || p.city ? ', ' : '') + p.country : ''), p.vies && !p.addr ? p.vies : '', p.vat ? 'UID / VAT: ' + p.vat : '', p.gisa ? 'GISA: ' + p.gisa : '', [p.name && p.company ? p.name : '', p.phone ? '+' + String(p.phone).replace(/^\+/, '') : ''].filter(Boolean).join(' · '), p.email].filter((x) => x && String(x).trim());
const blk = (label: string, lines: Line[], plain?: boolean): string => `<div class="bl"><div class="lb">${esc(label)}</div>${lines.filter((x) => x && String(x).trim()).map((x, i) => (i === 0 && !plain ? '<b>' + esc(x) + '</b>' : esc(x).replace(/\n/g, '<br>'))).join('<br>')}</div>`;
const sigSvg = (st: Signature['strokes']): string => `<svg viewBox="0 0 1000 400" style="width:100%;max-width:300px;height:auto;border:1px solid #dcd8d0;border-radius:8px;background:#fff"><path d="${(st || []).map((q) => q.map((pt, i) => (i ? 'L' : 'M') + pt[0] + ' ' + pt[1]).join('')).join('')}" fill="none" stroke="#1c1d1f" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function docHTML(kind: 'order', o: OrderDoc): string;
function docHTML(kind: 'invoice', o: InvoiceDoc): string;
function docHTML(kind: 'ecmr', o: EcmrDoc): string;
function docHTML(kind: string, o: OrderDoc | InvoiceDoc | EcmrDoc): string;
function docHTML(kind: string, oo: OrderDoc | InvoiceDoc | EcmrDoc): string {
  if (kind === 'ecmr') {
    const o = oo as EcmrDoc;
    const sg = (s: Signature | undefined, t: string) => blk(t, !s || !s.signed ? ['– noch nicht unterschrieben / not signed yet –'] : [s.name + (s.company ? ', ' + s.company : ''), s.contact, new Date(s.signed).toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' }),
      s.geo ? 'GPS ' + Number(s.geo.lat).toFixed(4) + ', ' + Number(s.geo.lng).toFixed(4) + (s.dist != null ? ' · ' + s.dist + ' km' : '') : 'GPS: –', s.same_device ? '⚠️ Auf dem Telefon des Fahrers / on the driver’s phone' : 'Eigenes Gerät / own device', s.remarks ? 'Vorbehalte / Reservations: ' + s.remarks : ''].filter(Boolean)) + (s && s.signed ? sigSvg(s.strokes) : '');
    return `<div class="mk-pg"><div class="hd"><div><h1>Frachtbrief (e-CMR)</h1><div class="sub">Consignment note</div></div><div class="r"><b>Nr. ${esc(o.no)}</b><div class="sub">${dmy(o.date)}</div></div></div>
      <div class="two">${blk('Absender / Sender', pty(o.logist))}${blk('Frachtführer / Carrier', pty(o.driver).concat(o.vehicle ? ['Fahrzeug: ' + o.vehicle] : [], o.drv ? ['Fahrer: ' + o.drv] : []))}</div>
      <div class="two">${blk('Übernahme / Taking over', [o.from.label, o.from.addr !== o.from.label ? o.from.addr : '', dmy(o.from.date)])}${blk('Ablieferung / Delivery', [o.to.label, o.to.addr !== o.to.label ? o.to.addr : '', dmy(o.to.date)])}</div>
      ${blk('Güter / Goods', o.cargo.length ? o.cargo : ['–'])}${o.note ? blk('Anweisungen / Instructions', [o.note], true) : ''}
      <div class="two" style="margin-top:12px">${'<div>' + sg(o.sigs.sender, 'Absender – Übernahme / Sender') + '</div><div>' + sg(o.sigs.receiver, 'Empfänger – erhalten / Consignee') + '</div>'}</div>
      <div class="ft">Erstellt mit TB Transport · e-CMR</div></div>`;
  }
  if (kind === 'order') {
    const o = oo as OrderDoc;
    const st = (o.stops || []).map((x) => (x.type === 'l' ? 'Beladung / Loading: ' : 'Entladung / Unloading: ') + [x.label, x.addr && x.addr !== x.label ? x.addr : '', dmy(x.date) + (x.time ? ', ' + x.time : '')].filter(Boolean).join(' · '));
    return `<div class="mk-pg"><div class="hd"><div><h1>Transportauftrag</h1><div class="sub">Transport order</div></div><div class="r"><b>Nr. ${esc(o.no)}</b><div class="sub">${dmy(o.date)}</div></div></div>
      <div class="two">${blk('Auftraggeber / Client', pty(o.logist))}${blk('Auftragnehmer / Carrier', pty(o.driver))}</div>
      <div class="two">${blk('Beladung / Loading', [o.from.label, o.from.addr !== o.from.label ? o.from.addr : '', dmy(o.from.date) + (o.from.time ? ', ' + o.from.time : '')])}${blk('Entladung / Unloading', [o.to.label, o.to.addr !== o.to.label ? o.to.addr : '', dmy(o.to.date) + (o.to.time ? ', ' + o.to.time : '')])}</div>
      ${st.length ? `<div style="border-bottom:1px solid #dcd8d0;padding-bottom:10px;margin-bottom:12px">${blk('Zwischenstopps / Stops', st, true)}</div>` : ''}
      <div class="two">${blk('Ladung / Cargo', o.cargo.length ? o.cargo : ['–'])}${blk('Strecke / Distance', [o.km ? '~' + o.km + ' km' : '–'])}</div>
      ${o.note ? blk('Hinweise / Notes', [o.note], true) : ''}${o.priv ? blk('Referenz, Kontakt / Reference, contact', [o.priv], true) : ''}
      <div style="border-top:1px solid #dcd8d0;margin-top:10px;padding-top:10px"><div class="lb">Vereinbarter Preis / Agreed price</div><div class="price">${money(o.price)} netto</div><div class="sub">zzgl. USt., falls anwendbar / plus VAT if applicable</div>
      <div style="margin-top:8px">Zahlungsziel / Payment term: ${+o.pay ? o.pay + ' Tage / days' : 'sofort / immediately'} nach Erhalt von Rechnung und unterschriebenem CMR / after receipt of invoice and signed CMR</div></div>
      <div style="border-top:1px solid #dcd8d0;margin-top:10px;padding-top:10px"><div class="lb">Bedingungen / Terms</div><ul><li>Für die Beförderung gilt das CMR-Übereinkommen. / The carriage is subject to the CMR Convention.</li><li>Umladen, Beiladen oder Weitergabe an Dritte nur mit Zustimmung des Auftraggebers. / No reloading, groupage or subcontracting without the client’s consent.</li><li>Änderungen und Wartezeiten werden über die App oder schriftlich vereinbart. / Changes and waiting times are agreed in the app or in writing.</li><li>Der Frachtführer bestätigt eine gültige CMR-Versicherung. / The carrier confirms valid CMR insurance.</li></ul></div>
      <div class="two" style="border:0;margin-top:12px">${blk('Erteilt / Issued', [o.logist.company || o.logist.name, 'in TB Transport · ' + dmy(o.ok.logist)])}${blk('Bestätigt / Confirmed', o.ok.driver ? [o.driver.company || o.driver.name, 'in TB Transport · ' + dmy(o.ok.driver)] : ['–', 'noch nicht bestätigt / not confirmed yet'])}</div>
      <div class="ft">Erstellt mit TB Transport · Created with TB Transport</div></div>`;
  }
  const o = oo as InvoiceDoc;
  return `<div class="mk-pg"><div class="hd"><div><h1>Rechnung</h1><div class="sub">Invoice</div></div><div class="r"><b>Nr. ${esc(o.no)}</b><div class="sub">${dmy(o.date)}</div></div></div>
    <div class="two">${blk('Rechnungssteller / Seller', pty(o.seller))}${blk('Rechnungsempfänger / Bill to', pty(o.buyer))}</div>
    <div class="sub">Leistungsdatum / Date of service: ${dmy(o.service)}${o.ref ? ' · ' + esc(o.ref) : ''}</div>
    <table><tr><td class="lb">Leistung / Service</td><td class="lb n">Netto / Net</td></tr>${o.lines.map((x) => `<tr><td style="white-space:pre-line">${esc(x.text)}</td><td class="n">${money(x.net)}</td></tr>`).join('')}</table>
    <table><tr><td>Summe netto / Net</td><td class="n">${money(o.net)}</td></tr><tr><td>USt. ${esc(o.rate)} % / VAT</td><td class="n">${money(o.vat)}</td></tr><tr class="tot"><td>Gesamt / Total</td><td class="n">${money(o.total)}</td></tr></table>
    ${o.note ? `<div style="margin:8px 0">${esc(o.note)}</div>` : ''}<div style="border-top:1px solid #dcd8d0;padding-top:10px;margin-top:10px">Zahlbar bis / Payable by: <b>${dmy(o.due)}</b> ohne Abzug / without deduction</div>
    ${o.bank && o.bank.iban ? `<div style="margin-top:10px">${blk('Bankverbindung / Bank details', [o.bank.name || o.seller.company, 'IBAN: ' + o.bank.iban + (o.bank.bic ? '   BIC: ' + o.bank.bic : ''), 'Verwendungszweck / Reference: ' + o.no])}</div>` : ''}
    <div class="ft">${esc([o.seller.company, o.seller.vat ? 'UID ' + o.seller.vat : '', 'Erstellt mit TB Transport'].filter(Boolean).join(' · '))}</div></div>`;
}

export { firmOf, ccOf, firmReady, orderNo, iso, dmy, fname, partyOf, money, pty, blk, sigSvg, phoneOf, docHTML };
