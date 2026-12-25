/* PDF documents of a load: the transport order (Transportauftrag), the driver's invoice (Rechnung), the e-CMR.
   The drawing lives in ng/src/app/lib/pdf*.ts (shared with the new app); this file only loads the fonts
   (www/fonts, SIL OFL) and is built to www/pdf.js (window.TBPDF), loaded only when a document is made. */
import { orderPdf } from '../ng/src/app/lib/pdf';
import { invoicePdf } from '../ng/src/app/lib/pdf-invoice';
import { ecmrPdf } from '../ng/src/app/lib/pdf-ecmr';

let fonts = null;
async function font(url) { const b = new Uint8Array(await (await fetch(url)).arrayBuffer()); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode.apply(null, b.subarray(i, i + 8192)); return s; }
async function load() {
  if (!fonts) fonts = Promise.all([font('fonts/tb-sans.ttf'), font('fonts/tb-sans-bold.ttf')]).then(([regular, bold]) => ({ regular, bold })).catch((e) => { fonts = null; throw e; });
  return fonts;
}
export async function order(o) { return orderPdf(o, await load()); }
export async function invoice(o) { return invoicePdf(o, await load()); }
export async function ecmr(o) { return ecmrPdf(o, await load()); }
window.TBPDF = { order, invoice, ecmr };
