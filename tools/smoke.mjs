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
const pages = ['index', 'status', 'terms', 'privacy', 'delete-account', 'about', 'track', 'sign', 'join', 'drive', 'reset'];
const AT_ONCE = 4, READY_MS = 10000, LATE_MS = 500;
let bad = 0;
/* ready = loaded, no requests for half a second, something to read on the screen; then a moment for late errors */
async function check(lang, p) {
  const ctx = await browser.newContext();
  await ctx.addInitScript((l) => { try { localStorage.setItem('tb_lang', l); } catch (e) {} }, lang);
  await ctx.route(/supabase\.co|tomtom\.com|googleapis\.com|gstatic\.com|cdnjs/, (r) => r.fulfill({ status: 200, contentType: 'application/json', body: r.request().url().includes('/auth/') ? '{}' : '[]' }));
  const pg = await ctx.newPage(), errs = [];
  pg.on('pageerror', (e) => errs.push(String(e && e.message || e)));
  try {
    await pg.goto(base + p + '.html', { waitUntil: 'load' });
    await pg.waitForLoadState('networkidle', { timeout: READY_MS });
    await pg.waitForFunction(() => document.body && document.body.innerText.trim().length > 0, null, { timeout: READY_MS });
  } catch (e) { errs.push('not ready: ' + e.message.split('\n')[0]); }
  await pg.waitForTimeout(LATE_MS);
  console.log((errs.length ? '✗ ' : '✓ ') + lang + ' ' + p + (errs.length ? '\n    ' + errs.join('\n    ') : ''));
  bad += errs.length; await ctx.close();
}
const queue = ['en', 'uk'].flatMap((lang) => pages.map((p) => [lang, p]));
await Promise.all(Array.from({ length: AT_ONCE }, async () => { for (let next; (next = queue.shift());) await check(...next); }));
await browser.close(); srv.close();
if (bad) { console.error(bad + ' problem(s)'); process.exit(1); }
