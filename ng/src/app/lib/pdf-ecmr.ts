/* 📄 The electronic CMR as PDF: parties, goods, and the signatures sender and receiver drew on their own phone,
   with who, when and where. Same output as the old app's shim/pdf.js. */
import { type jsPDF } from 'jspdf';
import { type EcmrDoc, type Signature } from './docs.model';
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
  LINE,
  party,
  Pen,
  placeLines,
  W,
  type PdfFonts,
} from './pdf';

const BOX_W = 80,
  BOX_H = 28;
const LEGAL =
  'Für die Beförderung gilt das CMR-Übereinkommen. Die Unterschriften wurden auf dem Gerät der unterzeichnenden Person geleistet; Zeit, GPS-Position und IP-Adresse werden gespeichert. Ein elektronischer Frachtbrief ist rechtlich nur zwischen Staaten des e-CMR-Protokolls gleichwertig – sonst gilt er zusammen mit dem Papier-CMR als Nachweis. / The carriage is subject to the CMR Convention. Signatures were made on the signer\u2019s device; time, GPS position and IP address are stored. An electronic consignment note is legally equal only between states of the e-CMR protocol – otherwise it serves as evidence together with the paper CMR.';

function strokes(d: jsPDF, s: Signature, bx: number, by: number): void {
  d.setDrawColor(LINE[0], LINE[1], LINE[2]);
  d.setLineWidth(0.2);
  d.rect(bx, by, BOX_W, BOX_H);
  d.setDrawColor(INK[0], INK[1], INK[2]);
  d.setLineWidth(0.45);
  const px = (p: [number, number]): [number, number] => [
    bx + 2 + (p[0] / 1000) * (BOX_W - 4),
    by + 2 + (p[1] / 400) * (BOX_H - 4),
  ];
  for (const st of s.strokes ?? [])
    for (let i = 1; i < st.length; i++) {
      const a = px(st[i - 1]),
        b = px(st[i]);
      d.line(a[0], a[1], b[0], b[1]);
    }
}

function sigLines(s: Signature): string[] {
  const geo = s.geo
    ? 'GPS ' +
      Number(s.geo.lat).toFixed(4) +
      ', ' +
      Number(s.geo.lng).toFixed(4) +
      (s.dist != null
        ? ' (' +
          s.dist +
          ' km ' +
          (s.dist < 3 ? 'vom Ort / from the place' : 'vom Ort entfernt / away from the place') +
          ')'
        : '')
    : 'GPS: nicht freigegeben / not shared';
  return [
    s.contact,
    new Date(String(s.signed)).toLocaleString('de-AT', { dateStyle: 'short', timeStyle: 'short' }) +
      ' · TB Transport',
    geo,
    s.same_device
      ? 'Auf dem Telefon des Fahrers unterschrieben / signed on the driver\u2019s phone'
      : 'Auf eigenem Gerät unterschrieben / signed on own device',
    s.remarks ? 'Vorbehalte / Reservations: ' + s.remarks : '',
  ].filter((t): t is string => !!t);
}

function sig(d: jsPDF, P: Pen, x: number, s: Signature | undefined, title: string): number {
  const y0 = P.y;
  P.size(7.5, true).color(GREY);
  d.text(title.toUpperCase(), x, y0);
  if (!s || !s.signed) {
    P.size(9.5).color(GREY);
    d.text('– noch nicht unterschrieben / not signed yet –', x, y0 + 8);
    return y0 + 14;
  }
  const by = y0 + 3;
  strokes(d, s, x, by);
  let yy = by + BOX_H + 4.5;
  P.size(9.5, true).color(INK);
  d.text(fix(s.name + (s.company ? ', ' + s.company : '')), x, yy);
  yy += 4.4;
  P.size(8).color(GREY);
  for (const t of sigLines(s))
    for (const q of d.splitTextToSize(fix(t), 82) as string[]) {
      d.text(q, x, yy);
      yy += 3.8;
    }
  return yy;
}

export function ecmrPdf(o: EcmrDoc, f: PdfFonts): Uint8Array {
  const d = doc(f),
    P = new Pen(d);
  head(
    d,
    P,
    'Frachtbrief (e-CMR)',
    'Consignment note · Lettre de voiture · List przewozowy',
    'Nr. ' + o.no,
    dmy(o.date),
  );
  P.two(
    ['1 Absender / Sender', party(o.logist)],
    [
      '16 Frachtführer / Carrier',
      party(o.driver).concat(
        o.vehicle ? ['Fahrzeug / Vehicle: ' + o.vehicle] : [],
        o.drv ? ['Fahrer / Driver: ' + o.drv] : [],
      ),
    ],
  );
  P.line();
  P.two(
    ['3 Übernahme / Place of taking over', placeLines(o.from, false)],
    ['4 Ablieferung / Place of delivery', placeLines(o.to, false)],
  );
  P.line();
  P.y = P.block(L, W, '6–12 Güter / Goods', o.cargo.length ? o.cargo : ['–']) + 1;
  if (o.note) P.y = P.block(L, W, '5 Anweisungen / Instructions', [o.note], true) + 1;
  P.line();
  P.need(70);
  const y0 = P.y,
    y1 = sig(d, P, L, o.sigs.sender, '22 Absender – Übernahme / Sender – goods taken over');
  P.y = y0;
  const y2 = sig(
    d,
    P,
    L + 92,
    o.sigs.receiver,
    '24 Empfänger – Gut erhalten / Consignee – goods received',
  );
  P.y = Math.max(y1, y2) + 3;
  P.line();
  P.para(LEGAL, 7.8, GREY);
  foot(d, 'Erstellt mit TB Transport · e-CMR ' + o.no);
  return bytes(d);
}
