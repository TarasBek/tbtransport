/* Smoke test: every page opens without a JavaScript error, signed out, with Supabase and map services answered by stubs.
   CI: npx playwright install chromium; locally: CHROME=/usr/bin/google-chrome node tools/smoke.mjs */
import { chromium } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../www');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ttf': 'font/ttf', '.txt': 'text/plain', '.ico': 'image/x-icon' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }).listen(0);
const base = 'http://127.0.0.1:' + srv.address().port + '/';
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
const pages = ['index', 'status', 'fahrtenbuch', 'ausgaben', 'planer', 'loads', 'terms', 'privacy', 'delete-account', 'about', 'track', 'sign'];
let bad = 0;
for (const lang of ['en', 'uk']) for (const p of pages) {
  const ctx = await browser.newContext();
  await ctx.addInitScript((l) => { try { localStorage.setItem('tb_lang', l); } catch (e) {} }, lang);
  await ctx.route(/supabase\.co|tomtom\.com|googleapis\.com|gstatic\.com|cdnjs/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: r.request().url().includes('/auth/') ? '{}' : '[]' }));
  const pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', (e) => errs.push(String(e && e.message || e)));
  await pg.goto(base + p + '.html', { waitUntil: 'load' }).catch((e) => errs.push('load: ' + e.message));
  await pg.waitForTimeout(2500);
  console.log((errs.length ? '✗ ' : '✓ ') + lang + ' ' + p + (errs.length ? '\n    ' + errs.join('\n    ') : ''));
  bad += errs.length; await ctx.close();
}
/* PDF documents build */
{
  const ctx = await browser.newContext(), pg = await ctx.newPage(), errs = []; pg.on('pageerror', (e) => errs.push(String(e.message)));
  await pg.goto(base + 'terms.html');
  const n = await pg.evaluate(async () => {
    await new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'pdf.js'; s.onload = res; s.onerror = rej; document.head.appendChild(s); });
    const p = { company: 'Łódź Spółka z o.o.', addr: 'Hauptstraße 1', zip: '1100', city: 'Wien', country: 'AT', vat: 'ATU12345678', name: 'Тарас', phone: '436601234567' };
    const a = await window.TBPDF.order({ no: 'TB-261224-ABCD', date: '2026-12-24', logist: p, driver: p, from: { label: 'Linz, AT', addr: 'Linz, AT', date: '2026-12-24', time: '08:00' }, to: { label: 'München, DE', addr: 'München', date: '2026-12-24', time: '15:00' }, cargo: ['2 × Euro pallets', '600 kg'], km: 236, price: 420, pay: 30, note: '', priv: '', ok: { logist: '2026-12-24', driver: null } });
    const b = await window.TBPDF.invoice({ no: '2026-001', date: '2026-12-24', due: '2027-01-23', service: '2026-12-24', seller: p, buyer: p, lines: [{ text: 'Transport Linz → München', net: 420 }], rate: 0, note: 'Reverse charge', net: 420, vat: 0, total: 420, bank: { iban: 'AT611904300234573201' } });
    return [a.length, b.length];
  });
  console.log((n[0] > 2000 && n[1] > 2000 && !errs.length ? '✓ ' : '✗ ') + 'pdf ' + n.join(' / ') + ' bytes'); if (!(n[0] > 2000 && n[1] > 2000) || errs.length) bad++;
  await ctx.close();
}
await browser.close(); srv.close();
if (bad) { console.error(bad + ' problem(s)'); process.exit(1); }
