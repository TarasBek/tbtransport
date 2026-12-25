/* Browser test bench for the new app: serves the demo build (dist-demo, sample data, nothing sent anywhere)
   and opens it at phone size. Locally: CHROME=/usr/bin/google-chrome npm run build:demo && npm run e2e */
import { chromium, type Browser, type Page } from 'playwright-core';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import type { AddressInfo } from 'node:net';

const DIST = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../dist-demo/browser');
const TYPES: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.ico': 'image/x-icon',
};
let server: http.Server | null = null;
let browser: Browser | null = null;
let base = '';

async function start(): Promise<void> {
  if (browser) return;
  server = http
    .createServer((q, r) => {
      const f = path.join(
        DIST,
        decodeURIComponent((q.url ?? '/').split('?')[0]).replace(/\/$/, '/index.html'),
      );
      if (!f.startsWith(DIST) || !fs.existsSync(f)) return r.writeHead(404).end();
      r.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] ?? 'application/octet-stream' });
      fs.createReadStream(f).pipe(r);
    })
    .listen(0);
  base = 'http://127.0.0.1:' + (server.address() as AddressInfo).port + '/';
  browser = await chromium.launch(
    process.env['CHROME'] ? { executablePath: process.env['CHROME'], args: ['--no-sandbox'] } : {},
  );
}

export interface Opened {
  page: Page;
  errors: string[];
  close: () => Promise<void>;
}

/** opens a screen (#/expenses …) with a language and theme, at 412 px like the reference screenshots */
export async function open(
  route: string,
  o: { lang?: string; theme?: string; store?: Record<string, string> } = {},
): Promise<Opened> {
  await start();
  const ctx = await (browser as Browser).newContext({ viewport: { width: 412, height: 915 } });
  const errors: string[] = [];
  await ctx.addInitScript(
    ([lang, theme, more]) => {
      localStorage.setItem('tb_lang', lang as string);
      localStorage.setItem('tb_theme', theme as string);
      for (const [k, v] of Object.entries(more as Record<string, string>))
        localStorage.setItem(k, v);
    },
    [o.lang ?? 'uk', o.theme ?? 'light', o.store ?? {}] as const,
  );
  /* no outside requests in tests (fonts, TomTom) */
  await ctx.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  await page.goto(base + 'index.html#' + route);
  await page.waitForSelector('tb-root main > :not(router-outlet)');
  return { page, errors, close: () => ctx.close() };
}

export async function stop(): Promise<void> {
  await browser?.close();
  server?.close();
  browser = null;
  server = null;
}

const POLL_MS = 50;
const WAIT_MS = 3000;
/** repeats a check until it passes: the screen redraws a moment after a click, not during it */
export async function eventually(check: () => Promise<void>): Promise<void> {
  const until = Date.now() + WAIT_MS;
  for (;;) {
    try {
      return await check();
    } catch (e) {
      if (Date.now() > until) throw e;
      await new Promise((r) => setTimeout(r, POLL_MS));
    }
  }
}
