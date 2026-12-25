/* Reference screenshots of the current app (step 0 of the Angular move): every screen at 412 px,
   light and dark theme, as a driver and as a logist. The new screens are compared with these.
   Run: CHROME=/usr/bin/google-chrome node tools/reference-shots.ts  →  docs/reference/<role>-<theme>-<page>.png */
import path from 'node:path';
import fs from 'node:fs';
import { open, stop } from '../tests/e2e/harness.ts';
import { make } from '../tests/e2e/data.ts';

const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../docs/reference');
/* the newest «what's new» entry counts as seen, so its window does not cover the screen */
const NEWS = /NEWS_ALL = \[\s*\{ id: '([^']+)'/.exec(fs.readFileSync(path.resolve(OUT, '../../shim/app/backup.js'), 'utf8'))![1];
/* a few expenses, so the list and the sums are not empty */
const EXPENSES = [
  { ns: 'ausgaben', id: 'e1', data: { date: '2026-12-20', cat: 'Diesel', vendor: 'OMV Wien', amount: 84.5, vat: 20, liters: 52.3, pay: 'Karte', odo: 123456, note: '', vr: true, created: '2026-12-20T10:00:00Z' } },
  { ns: 'ausgaben', id: 'e2', data: { date: '2026-12-18', cat: 'Parken', vendor: 'Garage', amount: 12, vat: 20, pay: 'Bar', vr: true, created: '2026-12-18T10:00:00Z' } },
  { ns: 'ausgaben', id: 'e3', data: { date: '2026-11-30', cat: 'Spesen/Essen', vendor: '', amount: 18.9, vat: 10, pay: 'Karte', vr: false, created: '2026-11-30T10:00:00Z' } },
];
const PAGES = ['index', 'status', 'fahrtenbuch', 'ausgaben', 'planer', 'loads'];
const ROLES = ['driver', 'logist'] as const;
const THEMES = ['light', 'dark'];

for (const role of ROLES) for (const theme of THEMES) for (const page of PAGES) {
  const d = make(role);
  const app = await open({ page: page + '.html', role, rpc: d.rpc, docs: EXPENSES, ls: { tb_theme: theme, tb_news_seen: NEWS }, context: { viewport: { width: 412, height: 915 } }, wait: 2500 });
  /* the whole page in one picture: the window grows to the page height, so the bottom menu stays at the bottom */
  const h = page === 'index' ? 915 : await app.pg.evaluate(() => document.documentElement.scrollHeight);
  await app.pg.setViewportSize({ width: 412, height: Math.min(Math.max(h, 915), 6000) });
  await app.wait(600);
  await app.pg.screenshot({ path: path.join(OUT, `${role}-${theme}-${page}.png`) });
  await app.close();
}
await stop();
