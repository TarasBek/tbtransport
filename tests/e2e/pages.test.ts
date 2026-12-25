/* The classic pages (Статус, Поїздки, Витрати, Планер): one shared bottom menu, a trip is saved, expenses add up. */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { open, stop, type Json } from './harness.ts';
after(stop);

const ON = { 'status.html#edit-x': 'Статус', 'fahrtenbuch.html': 'Поїздки', 'ausgaben.html': 'Витрати', 'planer.html': 'Планер' };
for (const [page, here] of Object.entries(ON)) {
  test(`${page.split('#')[0]}: opens without errors; the shared bottom menu marks «${here}»`, async () => {
    const [p, h] = page.split('#');
    const app = await open({ page: p, query: h ? '#' + h : '', wait: 4500 });
    try {
      const links = await app.pg.$$eval('#tbnav a', (a) => a.map((x) => [x.textContent.trim(), x.classList.contains('on')]));
      assert.ok(links.length >= 4, 'menu: ' + JSON.stringify(links));
      assert.deepEqual(links.filter((x) => x[1]).map((x) => x[0]), [here]);
      assert.equal(await app.pg.$$eval('style#tbnav-css', (s) => s.length), 1, 'menu style once');
      assert.deepEqual(app.errs, []);
    } finally { await app.close(); }
  });
}

test('trips: a new trip is saved with date, places, km and price', async () => {
  const app = await open({ page: 'fahrtenbuch.html', wait: 4500, docs: [] });
  try {
    const pg = app.pg, set = (k: string, v: string) => pg.$eval(`[data-j="${k}"]`, (e, val) => { (e as HTMLInputElement).value = val; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, v);
    await set('from', 'Linz, AT'); await set('to', 'München, DE'); await set('km', '236'); await set('price', '420'); await set('client', 'Gamma Transport');
    await app.wait(300); await app.click('#jadd'); await app.wait(1500);
    const saved = app.calls.filter((c) => c.fn === 'docs.POST').map((c) => ([] as Json[]).concat(c.body)[0]).find((r) => r && r.data && r.data.from === 'Linz, AT');
    assert.ok(saved, 'saved: ' + (await app.text('#jmsg')));
    assert.equal(saved.data.km, 236); assert.equal(saved.data.price, 420); assert.equal(saved.data.to, 'München, DE'); assert.equal(saved.data.client, 'Gamma Transport');
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('expenses: the list sums gross and net per month', async () => {
  const month = new Date().toISOString().slice(0, 7);
  const docs = [
    { ns: 'ausgaben', id: 'a1', data: { date: month + '-02', cat: 'Diesel', amount: 120, vat: 20, liters: 70, vendor: 'OMV' } },
    { ns: 'ausgaben', id: 'a2', data: { date: month + '-03', cat: 'Maut/Vignette', amount: 60, vat: 20, vendor: 'ASFINAG' } },
  ];
  const app = await open({ page: 'ausgaben.html', wait: 4500, docs });
  try {
    const t = await app.text('body');
    assert.match(t, /OMV/); assert.match(t, /ASFINAG/);
    assert.match(t, /записів: 2/);
    assert.match(t, /180\s€\s*Brutto/, 'gross 120 + 60');
    assert.match(t, /150\s€\s*Netto/, 'net 100 + 50');
    assert.match(t, /30\s€\s*Vorsteuer/, 'VAT back 20 + 10');
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});
