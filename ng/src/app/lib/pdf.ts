/* 📄 PDF documents of a load, built on the phone with jsPDF: transport order, invoice, e-CMR.
   The fonts (a small Roboto subset, SIL OFL: umlauts, Polish, Czech, Cyrillic) come in as binary strings,
   so this file only draws. Output is the same as the old app's shim/pdf.js. */
import { jsPDF } from 'jspdf';
import { type OrderDoc, type Party } from './docs.model';

export interface PdfFonts {
  regular: string;
  bold: string;
}
export type Rgb = [number, number, number];
type Line = string | null | undefined | false;

export const L = 18,
  R = 192,
  W = R - L;
export const INK: Rgb = [28, 29, 31],
  GREY: Rgb = [107, 110, 115],
  LINE: Rgb = [220, 216, 208];
const BLUE: Rgb = [0, 80, 157];
/* the font has no arrows or emoji: what people typed is printed with plain signs */
export const fix = (s: unknown): string =>
  String(s)
    .replace(/→/g, '–')
    // eslint-disable-next-line no-misleading-character-class -- the same set as the old app: emoji and their variation sign
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}\uFE0F]/gu, '')
    .replace(/[ \t]+/g, ' ');
export const money = (n: unknown): string =>
  Number(n || 0).toLocaleString('de-AT', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) +
  ' €';
export const dmy = (s: string | null | undefined): string =>
  s ? String(s).slice(0, 10).split('-').reverse().join('.') : '';

export function doc(f: PdfFonts): jsPDF {
  const d = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  d.addFileToVFS('tb.ttf', f.regular);
  d.addFont('tb.ttf', 'tb', 'normal');
  d.addFileToVFS('tbb.ttf', f.bold);
  d.addFont('tbb.ttf', 'tb', 'bold');
  d.setFont('tb', 'normal');
  return d;
}

/** a pen that remembers where it is on the page */
export class Pen {
  y = 18;
  constructor(private readonly d: jsPDF) {}
  color(c: Rgb): this {
    this.d.setTextColor(c[0], c[1], c[2]);
    return this;
  }
  text(t: string, x: number, opt?: { align?: 'right' | 'center'; maxWidth?: number }): this {
    this.d.text(String(t), x, this.y, opt);
    return this;
  }
  size(n: number, bold?: boolean): this {
    this.d.setFontSize(n);
    this.d.setFont('tb', bold ? 'bold' : 'normal');
    return this;
  }
  need(h: number): this {
    if (this.y + h > 280) {
      this.d.addPage();
      this.y = 18;
    }
    return this;
  }
  line(gap?: number): this {
    this.y += gap || 0;
    this.d.setDrawColor(LINE[0], LINE[1], LINE[2]);
    this.d.setLineWidth(0.3);
    this.d.line(L, this.y, R, this.y);
    this.y += 5;
    return this;
  }
  /** label above, text below, wrapped to the width; → the y below it */
  block(x: number, w: number, label: string, lines: Line[], plain?: boolean): number {
    const y0 = this.y;
    this.size(7.5, true).color(GREY);
    this.d.text(label.toUpperCase(), x, y0);
    let yy = y0 + 4.6;
    this.size(9.5).color(INK);
    lines
      .filter((s) => s != null && String(s).trim())
      .forEach((s, i) => {
        this.d.setFont('tb', i === 0 && !plain ? 'bold' : 'normal');
        (this.d.splitTextToSize(fix(s), w) as string[]).forEach((t) => {
          this.d.text(t, x, yy);
          yy += 4.4;
        });
      });
    return yy;
  }
  para(t: string, size?: number, color?: Rgb): this {
    this.size(size || 9).color(color || INK);
    (this.d.splitTextToSize(fix(t), W) as string[]).forEach((s) => {
      this.need(5);
      this.d.text(s, L, this.y);
      this.y += (size || 9) * 0.47;
    });
    return this;
  }
  two(a: [string, Line[]], b: [string, Line[]]): void {
    const y0 = this.y,
      y1 = this.block(L, 82, a[0], a[1]);
    this.y = y0;
    const y2 = this.block(L + 92, 82, b[0], b[1]);
    this.y = Math.max(y1, y2) + 2;
  }
}

export function head(d: jsPDF, P: Pen, title: string, sub: string, no: string, date: string): void {
  d.setFillColor(BLUE[0], BLUE[1], BLUE[2]);
  d.rect(0, 0, 210, 4, 'F');
  P.y = 20;
  P.size(19, true).color(INK).text(title, L);
  P.y = 26.5;
  P.size(10).color(GREY).text(sub, L);
  P.y = 20;
  P.size(10, true).color(INK).text(no, R, { align: 'right' });
  P.y = 26.5;
  P.size(10).color(GREY).text(date, R, { align: 'right' });
  P.y = 33;
  P.line();
}
export function foot(d: jsPDF, txt: string): void {
  const n = d.getNumberOfPages();
  for (let i = 1; i <= n; i++) {
    d.setPage(i);
    d.setFontSize(7.5);
    d.setFont('tb', 'normal');
    d.setTextColor(GREY[0], GREY[1], GREY[2]);
    d.text(txt + (n > 1 ? '   ·   ' + i + '/' + n : ''), 105, 290, { align: 'center' });
  }
}
export const party = (p: Partial<Party>): Line[] => [
  p.company || p.name,
  p.addr,
  [p.zip, p.city].filter(Boolean).join(' ') +
    (p.country ? (p.zip || p.city ? ', ' : '') + p.country : ''),
  p.vies && !p.addr ? p.vies : '',
  p.vat ? 'UID / VAT: ' + p.vat : '',
  p.gisa ? 'GISA: ' + p.gisa : '',
  [p.name && p.company ? p.name : '', p.phone ? '+' + String(p.phone).replace(/^\+/, '') : '']
    .filter(Boolean)
    .join(' · '),
  p.email,
];
export const placeLines = (
  x: { label: string; addr: string; date?: string | null; time?: string | null },
  time = true,
): Line[] => [
  x.label,
  x.addr !== x.label ? x.addr : '',
  dmy(x.date) + (time && x.time ? ', ' + x.time : ''),
];
export const bytes = (d: jsPDF): Uint8Array => new Uint8Array(d.output('arraybuffer'));

const TERMS = [
  'Für die Beförderung gilt das CMR-Übereinkommen. / The carriage is subject to the CMR Convention.',
  'Umladen, Beiladen oder Weitergabe an Dritte nur mit Zustimmung des Auftraggebers. / No reloading, groupage or subcontracting without the client\u2019s consent.',
  'Änderungen und Wartezeiten werden über die App oder schriftlich vereinbart. / Changes and waiting times are agreed in the app or in writing.',
  'Der Frachtführer bestätigt eine gültige CMR-Versicherung. / The carrier confirms valid CMR insurance.',
];

function orderRoute(P: Pen, o: OrderDoc): void {
  P.two(['Beladung / Loading', placeLines(o.from)], ['Entladung / Unloading', placeLines(o.to)]);
  if ((o.stops || []).length) {
    P.line();
    const st = (o.stops ?? []).map(
      (x) =>
        (x.type === 'l' ? 'Beladung / Loading: ' : 'Entladung / Unloading: ') +
        [
          x.label,
          x.addr && x.addr !== x.label ? x.addr : '',
          dmy(x.date) + (x.time ? ', ' + x.time : ''),
        ]
          .filter(Boolean)
          .join(' · '),
    );
    P.y = P.block(L, W, 'Zwischenstopps / Stops', st, true) + 1;
  }
  P.line();
  const y0 = P.y,
    y1 = P.block(L, 110, 'Ladung / Cargo', o.cargo.length ? o.cargo : ['–']);
  P.y = y0;
  P.block(L + 120, 54, 'Strecke / Distance', [o.km ? '~' + o.km + ' km' : '–']);
  P.y = Math.max(y1, P.y + 10) + 2;
  if (o.note) P.y = P.block(L, W, 'Hinweise / Notes', [o.note], true) + 1;
  if (o.priv) P.y = P.block(L, W, 'Referenz, Kontakt / Reference, contact', [o.priv], true) + 1;
}

function orderMoney(d: jsPDF, P: Pen, o: OrderDoc): void {
  P.size(7.5, true).color(GREY).text('VEREINBARTER PREIS / AGREED PRICE', L);
  P.y += 7;
  P.size(16, true)
    .color(INK)
    .text(money(o.price) + '  netto', L);
  P.size(9).color(GREY);
  d.text('zzgl. USt., falls anwendbar / plus VAT if applicable', L, P.y + 5);
  P.y += 12;
  P.size(9.5).color(INK);
  d.text(
    'Zahlungsziel / Payment term: ' +
      (+o.pay ? o.pay + ' Tage / days' : 'sofort / immediately') +
      ' nach Erhalt von Rechnung und unterschriebenem CMR / after receipt of invoice and signed CMR',
    L,
    P.y,
    { maxWidth: W },
  );
  P.y += 11;
}

export function orderPdf(o: OrderDoc, f: PdfFonts): Uint8Array {
  const d = doc(f),
    P = new Pen(d);
  head(d, P, 'Transportauftrag', 'Transport order', 'Nr. ' + o.no, dmy(o.date));
  P.two(['Auftraggeber / Client', party(o.logist)], ['Auftragnehmer / Carrier', party(o.driver)]);
  P.line();
  orderRoute(P, o);
  P.line();
  orderMoney(d, P, o);
  P.line();
  P.size(7.5, true).color(GREY).text('BEDINGUNGEN / TERMS', L);
  P.y += 5;
  TERMS.forEach((t) => P.para('• ' + t, 8.5));
  P.y += 3;
  P.line();
  P.two(
    [
      'Erteilt / Issued',
      [o.logist.company || o.logist.name, 'in TB Transport · ' + dmy(o.ok.logist)],
    ],
    [
      'Bestätigt / Confirmed',
      o.ok.driver
        ? [o.driver.company || o.driver.name, 'in TB Transport · ' + dmy(o.ok.driver)]
        : ['–', 'noch nicht bestätigt / not confirmed yet'],
    ],
  );
  foot(d, 'Erstellt mit TB Transport · Created with TB Transport · Auftrag ' + o.no);
  return bytes(d);
}
