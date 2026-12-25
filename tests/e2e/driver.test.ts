/* The driver's side of the exchange: board, own loads, invoice only for him, tolls from TomTom with valid route parameters. */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { open, stop, type App, type OpenOptions } from './harness.ts';
import { make, ROUTE } from './data.ts';
after(stop);

test('board shows the open load with price per km', async () => {
  const d = make('driver'), app = await open({ role: 'driver', rpc: d.rpc });
  try {
    const t = await app.text('.mk-list');
    assert.match(t, /Porto, PT/); assert.match(t, /Madrid, ES/); assert.match(t, /480/);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('«Мої»: active loads first, delivered load offers the invoice', async () => {
  const d = make('driver'), app = await open({ role: 'driver', rpc: d.rpc });
  try {
    await app.click('[data-v=mine]'); await app.wait(500); await app.expandAll(); await app.wait(300);
    const inv = await app.pg.$$eval('[data-m=inv]', (b) => b.map((x) => x.textContent));
    assert.equal(inv.length, 1, 'one «invoice» button: the delivered load');
    assert.match(inv[0], /Виставити рахунок/);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('tolls are asked from TomTom with a route type it knows («fastest», not «fast»)', async () => {
  const d = make('driver'), app = await open({ role: 'driver', rpc: d.rpc, tomtom: (u) => (u.includes('calculateRoute') ? ROUTE : null) });
  try {
    await app.expandAll(); await app.wait(2500);
    const r = app.tomtom.filter((u) => u.includes('calculateRoute'));
    assert.ok(r.length >= 1, 'a route was asked');
    for (const u of r) { assert.doesNotMatch(u, /routeType=fast(&|$)/); assert.match(u, /routeType=fastest/); }
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('order opens in the document viewer with the order number and both parties', async () => {
  const d = make('driver'), app = await open({ role: 'driver', rpc: d.rpc });
  try {
    await app.click('[data-v=mine]'); await app.wait(400); await app.expandAll(); await app.wait(300);
    await app.click('[data-m=order]'); await app.wait(2500);
    const t = await app.text('.mk-dv');
    assert.ok(t, 'viewer is open');
    assert.match(t, /TB-\d{6}/); assert.match(t, /Gamma Transport/); assert.match(t, /Taras Bek Transport/);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});
