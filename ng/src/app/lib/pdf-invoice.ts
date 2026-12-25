/* 📄 The driver's invoice (Rechnung) as PDF. Same output as the old app's shim/pdf.js. */
import { type jsPDF } from 'jspdf';
import { type InvoiceDoc } from './docs.model';
import {
  bytes,
  dmy,
  doc,
  fix,
  foot,
  GREY,
  head,
  INK,
  L,
  money,
  party,
  Pen,
  R,
  W,
  type PdfFonts,
} from './pdf';

export function invoicePdf(o: InvoiceDoc, f: PdfFonts): Uint8Array {
  const d = doc(f),
    P = new Pen(d);
  head(d, P, 'Rechnung', 'Invoice', 'Nr. ' + o.no, dmy(o.date));
  P.two(
    ['Rechnungssteller / Seller', party(o.seller)],
    ['Rechnungsempfänger / Bill to', party(o.buyer)],
  );
  P.size(9).color(GREY);
  d.text(
    'Leistungsdatum / Date of service: ' + dmy(o.service) + (o.ref ? '   ·   ' + o.ref : ''),
    L,
    P.y,
  );
  P.y += 4;
  P.line();
  P.size(7.5, true)
    .color(GREY)
    .text('LEISTUNG / SERVICE', L)
    .text('NETTO / NET', R, { align: 'right' });
  P.y += 6;
  o.lines.forEach((x) => {
    const t = d.splitTextToSize(fix(x.text), W - 40) as string[];
    P.need(t.length * 4.6 + 4);
    P.size(10).color(INK);
    t.forEach((s, i) => d.text(s, L, P.y + i * 4.6));
    d.text(money(x.net), R, P.y, { align: 'right' });
    P.y += t.length * 4.6 + 3;
  });
  P.line(-1);
  const row = (a: string, b: string, bold?: boolean): void => {
    P.size(bold ? 12 : 10, bold).color(INK);
    d.text(a, 120, P.y);
    d.text(b, R, P.y, { align: 'right' });
    P.y += bold ? 7 : 5.5;
  };
  row('Summe netto / Net', money(o.net));
  row('USt. ' + o.rate + ' % / VAT', money(o.vat));
  P.y += 1;
  row('Gesamt / Total', money(o.total), true);
  invoiceEnd(d, P, o);
  return bytes(d);
}

function invoiceEnd(d: jsPDF, P: Pen, o: InvoiceDoc): void {
  if (o.note) {
    P.y += 2;
    P.para(o.note, 9, INK);
  }
  P.y += 4;
  P.line();
  P.size(9.5).color(INK);
  d.text('Zahlbar bis / Payable by: ' + dmy(o.due) + ' ohne Abzug / without deduction', L, P.y);
  P.y += 7;
  if (o.bank && o.bank.iban)
    P.y = P.block(L, W, 'Bankverbindung / Bank details', [
      o.bank.name || o.seller.company,
      'IBAN: ' + o.bank.iban + (o.bank.bic ? '   BIC: ' + o.bank.bic : ''),
      'Verwendungszweck / Reference: ' + o.no,
    ]);
  foot(
    d,
    [o.seller.company, o.seller.vat ? 'UID ' + o.seller.vat : '', 'Erstellt mit TB Transport']
      .filter(Boolean)
      .join(' · '),
  );
}
