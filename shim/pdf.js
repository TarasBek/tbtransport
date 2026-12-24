/* PDF documents of a load: the transport order (Transportauftrag) and the driver's invoice (Rechnung).
   Built on the phone with jsPDF; a small Roboto subset (www/fonts, SIL OFL) gives umlauts, Polish, Czech and Cyrillic letters.
   Loaded only when a document is made (www/pdf.js, window.TBPDF). Texts are German / English: that is what dispatchers and accountants read. */
import { jsPDF } from 'jspdf';

let fonts = null;
async function font(url) { const b = new Uint8Array(await (await fetch(url)).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return s; }
async function doc() {
  if (!fonts) fonts = Promise.all([font('fonts/tb-sans.ttf'), font('fonts/tb-sans-bold.ttf')]).catch((e) => { fonts = null; throw e; });
  const [r, b] = await fonts, d = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  d.addFileToVFS('tb.ttf', r); d.addFont('tb.ttf', 'tb', 'normal'); d.addFileToVFS('tbb.ttf', b); d.addFont('tbb.ttf', 'tb', 'bold'); d.setFont('tb', 'normal');
  return d;
}
const L = 18, R = 192, W = R - L, INK = [28, 29, 31], GREY = [107, 110, 115], LINE = [220, 216, 208], BLUE = [0, 80, 157];
/* the font has no arrows or emoji: what people typed is printed with plain signs */
const fix = (s) => String(s).replace(/→/g, '–').replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\uFE0F]/gu, '').replace(/[ \t]+/g, ' ');
const money = (n) => Number(n || 0).toLocaleString('de-AT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' €';
const dmy = (s) => (s ? String(s).slice(0, 10).split('-').reverse().join('.') : '');
function pen(d) {
  let y = 18;
  const P = {
    get y() { return y; }, set y(v) { y = v; },
    color(c) { d.setTextColor(c[0], c[1], c[2]); return P; },
    text(t, x, opt) { d.text(String(t), x, y, opt); return P; },
    size(n, bold) { d.setFontSize(n); d.setFont('tb', bold ? 'bold' : 'normal'); return P; },
    need(h) { if (y + h > 280) { d.addPage(); y = 18; } return P; },
    line(gap) { y += gap || 0; d.setDrawColor(LINE[0], LINE[1], LINE[2]); d.setLineWidth(0.3); d.line(L, y, R, y); y += 5; return P; },
    /* label above, text below, wrapped to the width */
    block(x, w, label, lines, plain) {
      const y0 = y; P.size(7.5, true).color(GREY); d.text(label.toUpperCase(), x, y0); let yy = y0 + 4.6; P.size(9.5).color(INK);
      lines.filter((s) => s != null && String(s).trim()).forEach((s, i) => { d.setFont('tb', i === 0 && !plain ? 'bold' : 'normal'); d.splitTextToSize(fix(s), w).forEach((t) => { d.text(t, x, yy); yy += 4.4; }); });
      return yy;
    },
    para(t, size, color) { P.size(size || 9).color(color || INK); d.splitTextToSize(fix(t), W).forEach((s) => { P.need(5); d.text(s, L, y); y += (size || 9) * 0.47; }); return P; },
  };
  return P;
}
function head(d, P, title, sub, no, date) {
  d.setFillColor(BLUE[0], BLUE[1], BLUE[2]); d.rect(0, 0, 210, 4, 'F');
  P.y = 20; P.size(19, true).color(INK).text(title, L); P.y = 26.5; P.size(10).color(GREY).text(sub, L);
  P.y = 20; P.size(10, true).color(INK).text(no, R, { align: 'right' }); P.y = 26.5; P.size(10).color(GREY).text(date, R, { align: 'right' });
  P.y = 33; P.line();
}
function foot(d, txt) {
  const n = d.getNumberOfPages();
  for (let i = 1; i <= n; i++) { d.setPage(i); d.setFontSize(7.5); d.setFont('tb', 'normal'); d.setTextColor(GREY[0], GREY[1], GREY[2]); d.text(txt + (n > 1 ? '   ·   ' + i + '/' + n : ''), 105, 290, { align: 'center' }); }
}
const party = (p) => [p.company || p.name, p.addr, [p.zip, p.city].filter(Boolean).join(' ') + (p.country ? (p.zip || p.city ? ', ' : '') + p.country : ''), p.vies && !p.addr ? p.vies : '', p.vat ? 'UID / VAT: ' + p.vat : '', p.gisa ? 'GISA: ' + p.gisa : '', [p.name && p.company ? p.name : '', p.phone ? '+' + String(p.phone).replace(/^\+/, '') : ''].filter(Boolean).join(' · '), p.email];
const two = (P, a, b) => { const y0 = P.y, y1 = P.block(L, 82, a[0], a[1]); P.y = y0; const y2 = P.block(L + 92, 82, b[0], b[1]); P.y = Math.max(y1, y2) + 2; };

/* o: { no, date, logist, driver, from:{label, addr, date, time}, to:{…}, cargo:[lines], km, price, pay, note, priv, ok:{logist, driver} } */
export async function order(o) {
  const d = await doc(), P = pen(d);
  head(d, P, 'Transportauftrag', 'Transport order', 'Nr. ' + o.no, dmy(o.date));
  two(P, ['Auftraggeber / Client', party(o.logist)], ['Auftragnehmer / Carrier', party(o.driver)]);
  P.line();
  two(P, ['Beladung / Loading', [o.from.label, o.from.addr !== o.from.label ? o.from.addr : '', dmy(o.from.date) + (o.from.time ? ', ' + o.from.time : '')]],
    ['Entladung / Unloading', [o.to.label, o.to.addr !== o.to.label ? o.to.addr : '', dmy(o.to.date) + (o.to.time ? ', ' + o.to.time : '')]]);
  if ((o.stops || []).length) { P.line(); P.y = P.block(L, W, 'Zwischenstopps / Stops', o.stops.map((x) => (x.type === 'l' ? 'Beladung / Loading: ' : 'Entladung / Unloading: ') + [x.label, x.addr && x.addr !== x.label ? x.addr : '', dmy(x.date) + (x.time ? ', ' + x.time : '')].filter(Boolean).join(' · ')), true) + 1; }
  P.line();
  const y0 = P.y, y1 = P.block(L, 110, 'Ladung / Cargo', o.cargo.length ? o.cargo : ['–']);
  P.y = y0; P.block(L + 120, 54, 'Strecke / Distance', [o.km ? '~' + o.km + ' km' : '–']); P.y = Math.max(y1, P.y + 10) + 2;
  if (o.note) P.y = P.block(L, W, 'Hinweise / Notes', [o.note], true) + 1;
  if (o.priv) P.y = P.block(L, W, 'Referenz, Kontakt / Reference, contact', [o.priv], true) + 1;
  P.line();
  P.size(7.5, true).color(GREY).text('VEREINBARTER PREIS / AGREED PRICE', L); P.y += 7; P.size(16, true).color(INK).text(money(o.price) + '  netto', L);
  P.size(9).color(GREY); d.text('zzgl. USt., falls anwendbar / plus VAT if applicable', L, P.y + 5); P.y += 12;
  P.size(9.5).color(INK); d.text('Zahlungsziel / Payment term: ' + (+o.pay ? o.pay + ' Tage / days' : 'sofort / immediately') + ' nach Erhalt von Rechnung und unterschriebenem CMR / after receipt of invoice and signed CMR', L, P.y, { maxWidth: W }); P.y += 11;
  P.line();
  P.size(7.5, true).color(GREY).text('BEDINGUNGEN / TERMS', L); P.y += 5;
  ['Für die Beförderung gilt das CMR-Übereinkommen. / The carriage is subject to the CMR Convention.',
    'Umladen, Beiladen oder Weitergabe an Dritte nur mit Zustimmung des Auftraggebers. / No reloading, groupage or subcontracting without the client\u2019s consent.',
    'Änderungen und Wartezeiten werden über die App oder schriftlich vereinbart. / Changes and waiting times are agreed in the app or in writing.',
    'Der Frachtführer bestätigt eine gültige CMR-Versicherung. / The carrier confirms valid CMR insurance.'].forEach((t) => P.para('• ' + t, 8.5));
  P.y += 3; P.line();
  two(P, ['Erteilt / Issued', [o.logist.company || o.logist.name, 'in TB Transport · ' + dmy(o.ok.logist)]], ['Bestätigt / Confirmed', o.ok.driver ? [o.driver.company || o.driver.name, 'in TB Transport · ' + dmy(o.ok.driver)] : ['–', 'noch nicht bestätigt / not confirmed yet']]);
  foot(d, 'Erstellt mit TB Transport · Created with TB Transport · Auftrag ' + o.no);
  return new Uint8Array(d.output('arraybuffer'));
}

/* o: { no, date, due, seller, buyer, lines:[{text, net}], rate, note, net, vat, total, ref, bank:{iban, bic, name} } */
export async function invoice(o) {
  const d = await doc(), P = pen(d);
  head(d, P, 'Rechnung', 'Invoice', 'Nr. ' + o.no, dmy(o.date));
  two(P, ['Rechnungssteller / Seller', party(o.seller)], ['Rechnungsempfänger / Bill to', party(o.buyer)]);
  P.size(9).color(GREY); d.text('Leistungsdatum / Date of service: ' + dmy(o.service) + (o.ref ? '   ·   ' + o.ref : ''), L, P.y); P.y += 4; P.line();
  P.size(7.5, true).color(GREY).text('LEISTUNG / SERVICE', L).text('NETTO / NET', R, { align: 'right' }); P.y += 6;
  o.lines.forEach((x) => { const t = d.splitTextToSize(fix(x.text), W - 40); P.need(t.length * 4.6 + 4); P.size(10).color(INK); t.forEach((s, i) => { d.text(s, L, P.y + i * 4.6); }); d.text(money(x.net), R, P.y, { align: 'right' }); P.y += t.length * 4.6 + 3; });
  P.line(-1);
  const row = (a, b, bold) => { P.size(bold ? 12 : 10, bold).color(INK); d.text(a, 120, P.y); d.text(b, R, P.y, { align: 'right' }); P.y += bold ? 7 : 5.5; };
  row('Summe netto / Net', money(o.net)); row('USt. ' + o.rate + ' % / VAT', money(o.vat)); P.y += 1; row('Gesamt / Total', money(o.total), true);
  if (o.note) { P.y += 2; P.para(o.note, 9, INK); }
  P.y += 4; P.line();
  P.size(9.5).color(INK); d.text('Zahlbar bis / Payable by: ' + dmy(o.due) + ' ohne Abzug / without deduction', L, P.y); P.y += 7;
  if (o.bank && o.bank.iban) { P.y = P.block(L, W, 'Bankverbindung / Bank details', [o.bank.name || o.seller.company, 'IBAN: ' + o.bank.iban + (o.bank.bic ? '   BIC: ' + o.bank.bic : ''), 'Verwendungszweck / Reference: ' + o.no]); }
  foot(d, [o.seller.company, o.seller.vat ? 'UID ' + o.seller.vat : '', 'Erstellt mit TB Transport'].filter(Boolean).join(' · '));
  return new Uint8Array(d.output('arraybuffer'));
}
/* electronic CMR (simple): the parties, the goods, and the signatures that sender and receiver drew on their own phone,
   with who, when and where (GPS of their phone, distance to the address). o.sigs.sender / o.sigs.receiver: { name, company, contact, signed, strokes, geo, dist, ip, same_device, remarks } */
export async function ecmr(o) {
  const d = await doc(), P = pen(d);
  head(d, P, 'Frachtbrief (e-CMR)', 'Consignment note · Lettre de voiture · List przewozowy', 'Nr. ' + o.no, dmy(o.date));
  two(P, ['1 Absender / Sender', party(o.logist)], ['16 Frachtführer / Carrier', party(o.driver).concat(o.vehicle ? ['Fahrzeug / Vehicle: ' + o.vehicle] : [], o.drv ? ['Fahrer / Driver: ' + o.drv] : [])]);
  P.line();
  two(P, ['3 Übernahme / Place of taking over', [o.from.label, o.from.addr !== o.from.label ? o.from.addr : '', dmy(o.from.date)]], ['4 Ablieferung / Place of delivery', [o.to.label, o.to.addr !== o.to.label ? o.to.addr : '', dmy(o.to.date)]]);
  P.line();
  P.y = P.block(L, W, '6–12 Güter / Goods', o.cargo.length ? o.cargo : ['–']) + 1;
  if (o.note) P.y = P.block(L, W, '5 Anweisungen / Instructions', [o.note], true) + 1;
  P.line();
  const sig = (x, s, title) => {
    const y0 = P.y; P.size(7.5, true).color(GREY); d.text(title.toUpperCase(), x, y0);
    if (!s || !s.signed) { P.size(9.5).color(GREY); d.text('– noch nicht unterschrieben / not signed yet –', x, y0 + 8); return y0 + 14; }
    const bx = x, by = y0 + 3, bw = 80, bh = 28; d.setDrawColor(LINE[0], LINE[1], LINE[2]); d.setLineWidth(0.2); d.rect(bx, by, bw, bh);
    d.setDrawColor(INK[0], INK[1], INK[2]); d.setLineWidth(0.45);
    (s.strokes || []).forEach((st) => { for (let i = 1; i < st.length; i++) d.line(bx + 2 + st[i - 1][0] / 1000 * (bw - 4), by + 2 + st[i - 1][1] / 400 * (bh - 4), bx + 2 + st[i][0] / 1000 * (bw - 4), by + 2 + st[i][1] / 400 * (bh - 4)); });
    let yy = by + bh + 4.5; P.size(9.5, true).color(INK); d.text(fix(s.name + (s.company ? ', ' + s.company : '')), x, yy); yy += 4.4; P.size(8).color(GREY);
    [s.contact, new Date(s.signed).toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' }) + ' · TB Transport',
      s.geo ? 'GPS ' + Number(s.geo.lat).toFixed(4) + ', ' + Number(s.geo.lng).toFixed(4) + (s.dist != null ? ' (' + s.dist + ' km ' + (s.dist < 3 ? 'vom Ort / from the place' : 'vom Ort entfernt / away from the place') + ')' : '') : 'GPS: nicht freigegeben / not shared',
      s.same_device ? 'Auf dem Telefon des Fahrers unterschrieben / signed on the driver\u2019s phone' : 'Auf eigenem Gerät unterschrieben / signed on own device',
      s.remarks ? 'Vorbehalte / Reservations: ' + s.remarks : ''].filter(Boolean).forEach((t) => { d.splitTextToSize(fix(t), 82).forEach((q) => { d.text(q, x, yy); yy += 3.8; }); });
    return yy;
  };
  P.need(70); const y0 = P.y, y1 = sig(L, o.sigs.sender, '22 Absender – Übernahme / Sender – goods taken over'); P.y = y0; const y2 = sig(L + 92, o.sigs.receiver, '24 Empfänger – Gut erhalten / Consignee – goods received'); P.y = Math.max(y1, y2) + 3;
  P.line();
  P.para('Für die Beförderung gilt das CMR-Übereinkommen. Die Unterschriften wurden auf dem Gerät der unterzeichnenden Person geleistet; Zeit, GPS-Position und IP-Adresse werden gespeichert. Ein elektronischer Frachtbrief ist rechtlich nur zwischen Staaten des e-CMR-Protokolls gleichwertig – sonst gilt er zusammen mit dem Papier-CMR als Nachweis. / The carriage is subject to the CMR Convention. Signatures were made on the signer\u2019s device; time, GPS position and IP address are stored. An electronic consignment note is legally equal only between states of the e-CMR protocol – otherwise it serves as evidence together with the paper CMR.', 7.8, GREY);
  foot(d, 'Erstellt mit TB Transport · e-CMR ' + o.no);
  return new Uint8Array(d.output('arraybuffer'));
}
window.TBPDF = { order, invoice, ecmr };
