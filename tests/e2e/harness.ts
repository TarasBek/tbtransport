/* Shared test bench for the browser tests: serves www/, starts one Chrome, and answers Supabase, TomTom and the map library
   with stubs, so every test runs offline and the same way on a laptop and in GitHub Actions.
   Locally: CHROME=/usr/bin/google-chrome npm test · CI: npx playwright-core install chromium && npm test */
import { chromium, type Browser, type BrowserContext, type BrowserContextOptions, type Page, type Route } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const HERE = path.dirname(new URL(import.meta.url).pathname);
export const ROOT = path.resolve(HERE, '../../www');
const LEAF = path.resolve(HERE, '../../node_modules/leaflet/dist');
export const REF = 'uftcnjfqkazlertwsrfx';
export const UID = '11111111-2222-3333-4444-555555555555';

const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.ttf': 'font/ttf', '.ico': 'image/x-icon' };
let srv: http.Server | null = null, browser: Browser | null = null, base = '';

export async function start() {
  if (browser) return;
  srv = http.createServer((q, r) => {
    const f = path.join(ROOT, decodeURIComponent((q.url || '/').split('?')[0]));
    if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r);
  }).listen(0);
  base = 'http://127.0.0.1:' + (srv.address() as import('node:net').AddressInfo).port + '/';
  browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME, args: ['--no-sandbox'] } : {});
}
export async function stop() { if (browser) await browser.close(); if (srv) srv.close(); browser = null; srv = null; }

/* a signed-in session the page accepts (the stubs never check the signature) */
const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url');
const exp = Math.floor(Date.now() / 1000) + 86400;
export const SESSION = { access_token: b64({ alg: 'HS256', typ: 'JWT' }) + '.' + b64({ sub: UID, exp, role: 'authenticated', aud: 'authenticated' }) + '.sig', token_type: 'bearer', expires_in: 86400, expires_at: exp, refresh_token: 'r', user: { id: UID, email: 't@t.at', aud: 'authenticated', role: 'authenticated' } };

export type Json = any; // eslint-disable-line -- answers of stubbed services are free-form JSON on purpose
export interface Call { fn: string; body: Json }
export interface OpenOptions {
  page?: string; query?: string; lang?: string; role?: 'driver' | 'logist'; signedIn?: boolean; wait?: number; closeDialogs?: boolean;
  rpc?: Record<string, Json | ((body: Json) => Json)>; docs?: Json[]; tomtom?: (url: string) => Json | null; init?: string; ls?: Record<string, string>; context?: BrowserContextOptions;
}
export interface App {
  ctx: BrowserContext; pg: Page; calls: Call[]; tomtom: string[]; errs: string[]; downloads: string[]; offline: Set<string>;
  close: () => Promise<void>; called: (fn: string) => Call[]; wait: (ms: number) => Promise<void>;
  click: (sel: string) => Promise<void>; text: (sel: string) => Promise<string>; expandAll: () => Promise<void>;
  lastDialog: () => Promise<string>; dialogOk: () => Promise<void>;
}
/**
 * Opens a page of the app.
 * o.page     'loads.html' …        o.lang 'uk' | 'en' …     o.role 'driver' | 'logist'    o.signedIn (default true)
 * o.rpc      { name: value | (body) => value }  – answers of Supabase functions; everything else answers null
 * o.docs     rows of the "docs" table
 * o.tomtom   (url) => json | null   – TomTom answers (calls are recorded in app.tomtom)
 * o.init     extra script before the page (string)
 * o.ls       extra localStorage entries
 */
export async function open(o: OpenOptions = {}): Promise<App> {
  await start();
  const ctx = await browser!.newContext(Object.assign({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, acceptDownloads: true }, o.context || {}));
  const app = { calls: [] as Call[], tomtom: [] as string[], errs: [] as string[], downloads: [] as string[], ctx, offline: new Set<string>() /* Supabase functions that fail like without internet */ } as App;
  const ls: Record<string, string> = Object.assign({ tb_lang: o.lang || 'uk', tb_news_seen: '2099', tb_mk: '1', tb_role: o.role || 'driver', tb_lastpos: JSON.stringify({ lat: 41.15, lon: -8.6, t: Date.now() }) }, o.ls || {});
  if (o.signedIn !== false) ls['sb-' + REF + '-auth-token'] = JSON.stringify(SESSION);
  await ctx.addInitScript((L: Record<string, string>) => { if (sessionStorage.getItem('tb_t')) return; sessionStorage.setItem('tb_t', '1'); for (const k in L) localStorage.setItem(k, L[k]); }, ls);
  if (o.init) await ctx.addInitScript(o.init);
  const rpc: Record<string, Json> = Object.assign({ is_app_admin: false, tb_market_on: true, tb_msg_unread: [], tb_free_me: null, tb_bids_lost: [], tb_free_drivers: [] }, o.rpc || {});
  await ctx.route(new RegExp(REF + '\\.supabase\\.co'), async (route: Route) => {
    const req = route.request(), url = req.url(), body = req.postData() || '';
    const m = /\/rpc\/([a-z0-9_]+)/.exec(url);
    if (m) {
      if (app.offline.has(m[1])) return route.abort('internetdisconnected');
      app.calls.push({ fn: m[1], body: body ? safeJson(body) : null });
      const v = rpc[m[1]];
      return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(typeof v === 'function' ? await v(safeJson(body)) : v === undefined ? null : v) });
    }
    if (url.includes('/rest/v1/docs')) {
      if (req.method() === 'GET') {
        if (url.includes('id=eq.')) return route.fulfill({ status: 200, contentType: 'application/json', body: req.headers().accept && req.headers().accept.includes('vnd.pgrst.object') ? 'null' : '[]' });
        return route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(o.docs || []) });
      }
      app.calls.push({ fn: 'docs.' + req.method(), body: safeJson(body) }); return route.fulfill({ status: 201, contentType: 'application/json', body: '[]' });
    }
    if (url.includes('/rest/v1/feedback') && (req.method() === 'HEAD' || (req.headers().prefer || '').includes('count'))) return route.fulfill({ status: 200, body: '', headers: { 'content-range': '0-0/0' } });
    if (url.includes('/auth/')) return route.fulfill({ status: 200, contentType: 'application/json', body: '{}' });
    return route.fulfill({ status: 200, contentType: 'application/json', body: req.method() === 'GET' ? '[]' : 'null' });
  });
  await ctx.route(/api\.tomtom\.com/, (route: Route) => { const u = route.request().url(); app.tomtom.push(u); const j = o.tomtom ? o.tomtom(u) : null; return route.fulfill(j ? { status: 200, contentType: 'application/json', body: JSON.stringify(j) } : { status: 200, body: '' }); });
  await ctx.route(/cdnjs\.cloudflare\.com\/ajax\/libs\/leaflet/, (r: Route) => r.fulfill({ path: path.join(LEAF, r.request().url().endsWith('.js') ? 'leaflet.js' : 'leaflet.css') }));
  await ctx.route(/fonts\.(googleapis|gstatic)\.com|accounts\.google\.com|gstatic\.com/, (r: Route) => r.fulfill({ status: 200, body: '' }));
  const pg: Page = await ctx.newPage(); app.pg = pg;
  pg.on('pageerror', (e) => app.errs.push(String((e && e.message) || e)));
  pg.on('download', (d) => app.downloads.push(d.suggestedFilename()));
  await pg.goto(base + (o.page || 'loads.html') + (o.query || ''));
  await pg.waitForTimeout(o.wait == null ? 3500 : o.wait);
  if (o.closeDialogs !== false) await pg.evaluate(() => document.querySelectorAll<HTMLElement>('.tbx-dlg button[data-r]').forEach((b) => b.click())).catch(() => {});
  app.close = () => ctx.close();
  app.called = (fn) => app.calls.filter((c) => c.fn === fn);
  app.wait = (ms) => pg.waitForTimeout(ms);
  app.click = (sel) => pg.evaluate((s) => { const e = document.querySelector<HTMLElement>(s); if (!e) throw new Error('not found: ' + s); e.click(); }, sel);
  app.text = (sel) => pg.evaluate((s) => { const e = document.querySelector<HTMLElement>(s); return e ? e.innerText : ''; }, sel);
  app.expandAll = () => pg.evaluate(() => { for (let i = 0; i < 20; i++) { const b = document.querySelector<HTMLElement>('.mk-short [data-m=exp]'); if (!b) break; b.click(); } });
  app.lastDialog = () => pg.evaluate(() => { const d = [...document.querySelectorAll<HTMLElement>('.tbx-dlg')].pop(); return d ? d.innerText : ''; });
  app.dialogOk = () => pg.evaluate(() => [...document.querySelectorAll('.tbx-dlg')].pop()!.querySelector<HTMLElement>('button[data-r="1"]')!.click());
  return app;
}
function safeJson(s: string): Json { try { return JSON.parse(s); } catch (e) { return s; } }
