/* Dialogs of the loads screens: profile, history, reviews, e-CMR, fleet, «I'm free», the dispatcher's company check. */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { open, stop, type App, type OpenOptions } from './harness.ts';
import { make } from './data.ts';
after(stop);

test('driver: history, reviews and e-CMR dialogs show their data; a QR is drawn for the receiver', async () => {
  const d = make('driver'), L = d.mine[1];
  d.rpc.tb_load_history = [{ kind: 'posted', data: { price: 350 }, at: '2026-12-23T10:00:00Z' }, { kind: 'bid', data: { name: 'Taras', price: 340 }, at: '2026-12-23T10:05:00Z', me: true }, { kind: 'ecmr', data: { role: 'sender', name: 'Max' }, at: '2026-12-24T09:10:00Z' }];
  d.rpc.tb_reviews = { stars: { avg: 4.5, n: 2 }, trust: { verified: true, done: 7 }, list: [{ stars: 5, at: '2026-12-01', txt: 'Платить вчасно' }] };
  d.rpc.tb_ecmr_list = { sender: { signed: '2026-12-24T09:10:00Z', name: 'Max Muster', geo: { lat: 41.69, lng: -8.83 }, same_device: false } };
  d.rpc.tb_ecmr_new = 'abcdefabcdefabcdefabcdef1234';
  const app = await open({ role: 'driver', rpc: d.rpc });
  try {
    await app.click('[data-v=mine]'); await app.wait(400); await app.expandAll(); await app.wait(300);
    await app.click(`[data-m=hist][data-id="${L.id}"]`); await app.wait(500);
    const h = await app.lastDialog(); assert.match(h, /Вантаж викладено · 350 €/); assert.match(h, /Ставка · Taras · 340 €/); assert.match(h, /\(ти\)/); assert.match(h, /Відправник підписав e-CMR · Max/);
    await app.dialogOk(); await app.wait(300);
    await app.click(`[data-m=revs][data-id="${L.id}"]`); await app.wait(500);
    const r = await app.lastDialog(); assert.match(r, /4\.5 · 2/); assert.match(r, /Платить вчасно/); assert.match(r, /фірму перевірено/);
    await app.dialogOk(); await app.wait(300);
    await app.click(`[data-m=ecmr][data-id="${L.id}"]`); await app.wait(500);
    const e = await app.lastDialog(); assert.match(e, /Max Muster/); assert.match(e, /на місці/); assert.match(e, /ще не підписано/);
    await app.click('[data-ec="qr:receiver"]'); await app.wait(800);
    assert.ok(await app.pg.$('.tbx-dlg svg'), 'QR drawn'); assert.match(await app.lastDialog(), /sign\.html\?t=abcdef/);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('driver: «I am free» switch and the fleet dialog with a crew', async () => {
  const d = make('driver'); d.rpc.tb_free_me = { place: 'Linz', until: new Date(Date.now() + 3 * 36e5).toISOString() };
  d.rpc.tb_fleet_list = { code: 'AB12CD34', crew: [{ id: 'c1', name: 'Ivan', vehicle: 'Ducato', load: { from: 'Linz', to: 'Graz' } }] };
  const app = await open({ role: 'driver', rpc: d.rpc });
  try {
    assert.equal(await app.pg.$eval('.mk-sw', (e) => (e as HTMLInputElement).getAttribute('aria-checked')), 'true');
    assert.match(await app.text('.mk-f'), /Linz/);
    await app.pg.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-m', 'fleet'); document.querySelector('.mk')!.appendChild(b); b.click(); }); await app.wait(800);
    const f = await app.lastDialog(); assert.match(f, /Ivan/); assert.match(f, /Linz → Graz/); assert.match(f, /AB12CD34/);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('dispatcher without a checked company sees the check form; «pending» shows the waiting box', async () => {
  const d = make('logist'); Object.assign(d.me, { vat_status: 'no', vat_note: 'invalid', vat: 'ATU1' });
  const app = await open({ role: 'logist', rpc: d.rpc });
  try {
    assert.match(await app.text('.mk'), /Підтвердь фірму/); assert.match(await app.text('.mk'), /не дійсний у базі ЄС/);
    assert.equal(await app.pg.$eval('#mk-vat', (e) => (e as HTMLInputElement).value), 'ATU1');
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
  const d2 = make('logist'); Object.assign(d2.me, { vat_status: 'pending' });
  const app2 = await open({ role: 'logist', rpc: d2.rpc });
  try { assert.match(await app2.text('.mk'), /Перевіряємо UID/); assert.deepEqual(app2.errs, []); } finally { await app2.close(); }
});
