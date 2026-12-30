/* 📄 The invoice made from journal trips, as PDF: a plain German business letter (address window, grey table,
   seller and bank at the foot). Measures are millimetres on A4. */
import { type jsPDF } from 'jspdf';
import { buyerLines, cutText, eurDe, footRows, senderLine, serviceText } from './bill';
import { type InvoiceDoc } from './docs.model';
import { bytes, dmy, doc, fix, INK, type PdfFonts, type Rgb } from './pdf';

const PALE: Rgb = [150, 150, 150],
  SMALL: Rgb = [70, 70, 70],
  FILL: Rgb = [224, 224, 224];
const LEFT = 14.2,
  RIGHT = 195.8,
  MID = 105,
  PAD = 2.8;
/** the lines between the columns: text | quantity | unit | price | amount */
const COLS = [117.6, 134.1, 150.9, 172];
const FOOT_Y = 268.7,
  LAST_Y = 255,
  TOP_Y = 25,
  HEAD_H = 7.5;

class Sheet {
  y = 0;
  constructor(readonly d: jsPDF) {}
  font(size: number, bold = false, c: Rgb = INK): this {
    this.d.setFontSize(size).setFont('tb', bold ? 'bold' : 'normal');
    this.d.setTextColor(c[0], c[1], c[2]);
    return this;
  }
  text(s: string, x: number, right = false): this {
    this.d.text(fix(s), x, this.y, right ? { align: 'right' } : undefined);
    return this;
  }
  fill(x: number, y: number, w: number, h: number): void {
    this.d.setFillColor(FILL[0], FILL[1], FILL[2]).rect(x, y, w, h, 'F');
  }
  /** a new page when the next h millimetres do not fit; → true when it was turned */
  need(h: number): boolean {
    if (this.y + h <= LAST_Y) return false;
    this.d.addPage();
    this.y = TOP_Y;
    return true;
  }
}

function address(p: Sheet, o: InvoiceDoc): void {
  const s = o.seller,
    x = 21;
  p.y = 58.4;
  p.font(7, true, PALE).text(s.company || s.name, x);
  const w = p.d.getTextWidth(fix(s.company || s.name) + ' ');
  p.font(7, false, PALE).text(senderLine(s), x + w);
  p.y = 65.5;
  buyerLines(o.buyer).forEach((t, i) => {
    p.font(9.5, i === 0);
    (p.d.splitTextToSize(fix(t), 95) as string[]).forEach((part) => {
      p.text(part, x);
      p.y += 4.9;
    });
  });
}

function facts(p: Sheet, o: InvoiceDoc): void {
  const x = 108.7,
    r = 193;
  p.y = Math.max(p.y + 3, 92.7);
  p.font(9.5, true).text('Rechnung', x);
  p.y += 5.6;
  p.d.setDrawColor(FILL[0], FILL[1], FILL[2]).setLineWidth(0.25);
  p.d.line(106, p.y, RIGHT, p.y);
  p.y += 5.8;
  const rows: [string, string, boolean?][] = [
    ['Rechnungsnummer', o.no],
    ['Rechnungsdatum', dmy(o.date)],
    serviceText(o),
    ['Fälligkeitsdatum', dmy(o.due), true],
  ];
  for (const [a, b, bold] of rows) {
    p.font(9.5, bold).text(a, x).text(b, r, true);
    p.y += 7.4;
  }
}

function tableHead(p: Sheet): void {
  p.fill(LEFT, p.y, RIGHT - LEFT, HEAD_H);
  p.y += 5;
  p.font(10)
    .text('Beschreibung', LEFT + PAD)
    .text('Menge', COLS[1] - PAD, true)
    .text('Einheit', COLS[1] + PAD)
    .text('Preis', COLS[3] - PAD, true)
    .text('Betrag', RIGHT - PAD, true);
  p.y += HEAD_H - 5;
}

function table(p: Sheet, o: InvoiceDoc): void {
  p.y += 6;
  tableHead(p);
  for (const x of o.lines) {
    p.font(9.5);
    const t = p.d.splitTextToSize(fix(x.text), COLS[0] - LEFT - 2 * PAD) as string[],
      h = t.length * 4.4 + 2.6;
    if (p.need(h)) tableHead(p);
    const top = p.y;
    p.font(9.5);
    p.y = top + 4.5;
    p.text('1', COLS[1] - PAD, true)
      .text('Stück', COLS[1] + PAD)
      .text(eurDe(x.net), COLS[3] - PAD, true)
      .text(eurDe(x.net), RIGHT - PAD, true);
    t.forEach((s, i) => {
      p.y = top + 4.5 + i * 4.4;
      p.text(s, LEFT + PAD);
    });
    p.d.setDrawColor(FILL[0], FILL[1], FILL[2]).setLineWidth(0.25);
    p.d.rect(LEFT, top, RIGHT - LEFT, h);
    COLS.forEach((c) => p.d.line(c, top, c, top + h));
    p.y = top + h;
  }
}

function sums(p: Sheet, o: InvoiceDoc): void {
  const x = 117,
    r = 190.3;
  p.need(58);
  p.y += 15;
  p.font(9.5);
  if (o.cut) {
    p.text('Summe', x).text(eurDe(o.cut.gross), r, true);
    p.y += 6.5;
    p.text(cutText(o.cut), x).text(eurDe(-o.cut.sum), r, true);
    p.y += 6.5;
  }
  p.text('Zwischensumme ohne USt.', x).text(eurDe(o.net), r, true);
  if (o.vat) {
    p.y += 6.5;
    p.text('USt. ' + o.rate + ' %', x).text(eurDe(o.vat), r, true);
  }
  p.y += 4;
  p.fill(114.3, p.y, 193 - 114.3, 8.6);
  p.y += 5.4;
  p.font(9.5, true).text('Gesamt EUR', x).text(eurDe(o.total), r, true);
  p.y += 13;
  if (!o.note) return;
  p.font(9.5);
  p.d.text(p.d.splitTextToSize(fix(o.note), RIGHT - LEFT) as string[], LEFT, p.y);
}

/** «bold label value   bold label value», centred */
function centred(p: Sheet, row: [string, string][]): void {
  const parts = row.flatMap(([a, b], i) => [
    { t: (i ? '    ' : '') + a + ' ', bold: true },
    { t: b, bold: false },
  ]);
  /* measured and drawn part by part: every part has its own font */
  const w = parts.map((q) => p.font(7.5, q.bold, SMALL).d.getTextWidth(q.t));
  let x = MID - w.reduce((a, b) => a + b, 0) / 2;
  parts.forEach((q, i) => {
    p.font(7.5, q.bold, SMALL).d.text(q.t, x, p.y);
    x += w[i];
  });
}

function feet(p: Sheet, o: InvoiceDoc): void {
  const n = p.d.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    p.d.setPage(i);
    p.d.setDrawColor(FILL[0], FILL[1], FILL[2]).setLineWidth(0.25).line(0, FOOT_Y, 210, FOOT_Y);
    p.y = FOOT_Y + 6.5;
    for (const row of footRows(o)) {
      centred(p, row);
      p.y += 4.8;
    }
    p.font(7.5, false, SMALL);
    p.d.text('Seite ' + i + ' von ' + n, MID, p.y, { align: 'center' });
  }
}

export function billPdf(o: InvoiceDoc, f: PdfFonts): Uint8Array {
  const p = new Sheet(doc(f));
  address(p, o);
  facts(p, o);
  table(p, o);
  sums(p, o);
  feet(p, o);
  return bytes(p.d);
}
