/* Pages for people outside the app: the customer's live tracking and the e-CMR signature page. */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { open, stop, type App, type OpenOptions } from './harness.ts';
after(stop);

const TRACK = { status: 'loaded', from: 'Porto, PT', to: 'Wien, AT', from_lat: 41.15, from_lng: -8.61, to_lat: 48.21, to_lng: 16.37, load_date: '2026-12-25', load_time: '13:00–14:00', unload_date: '2026-12-28', unload_time: '10:00–11:00', stops: [], company: 'Gamma Transport', at_from: '2026-12-25T12:58:00Z' };

test('tracking: van on the map, arrival time with traffic, live badge, one map after refresh', async () => {
  let n = 0;
  const app = await open({ page: 'track.html', query: '?t=abcdefabcdefabcdefabcdef', signedIn: false, context: { locale: 'uk-UA' }, wait: 2500,
    rpc: { tb_track: () => ({ ...TRACK, pos: { lat: 47.95, lng: 16.0 + 0.05 * n++, at: new Date().toISOString() } }) },
    tomtom: (u) => (u.includes('calculateRoute') ? { routes: [{ summary: { travelTimeInSeconds: 2700, lengthInMeters: 45000 }, legs: [{ points: [{ latitude: 47.95, longitude: 16 }, { latitude: 48.2, longitude: 16.37 }] }] }] } : null) });
  try {
    const eta = await app.text('.eta');
    assert.match(eta, /через\s+45 хв/); assert.match(eta, /заторів/);
    assert.equal(await app.pg.$eval('#lv', (e) => (e as HTMLElement).hidden), false);
    assert.ok(app.tomtom.some((u) => /calculateRoute.*routeType=fastest.*traffic=true/.test(u)));
    await app.pg.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await app.wait(2000);
    assert.equal(await app.pg.$$eval('.leaflet-container', (m) => m.length), 1);
    assert.equal(await app.pg.$$eval('.van', (m) => m.length), 1);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('tracking: an unknown link says so', async () => {
  const app = await open({ page: 'track.html', query: '?t=x', signedIn: false, context: { locale: 'en-GB' }, wait: 1500, rpc: { tb_track: null } });
  try { assert.match(await app.text('main'), /not valid/); assert.deepEqual(app.errs, []); } finally { await app.close(); }
});

test('e-CMR: receiver signs with name, contact and strokes; the language switch keeps what is typed', async () => {
  const INFO = { role: 'receiver', signed: null, from: 'Wien, AT', to: 'München, DE', date: '2026-12-24', udate: '2026-12-25', cargo: 'Möbel', weight: 800, pallets: '2', carrier: 'Taras Bek Transport', driver: 'Taras', shipper: 'Logist GmbH', vehicle: 'Fiat Doblo' };
  const app = await open({ page: 'sign.html', query: '?t=abcdefabcdefabcdefabcdefabcdef12', signedIn: false, wait: 1500, context: { locale: 'de-DE', geolocation: { latitude: 48.137, longitude: 11.575 }, permissions: ['geolocation'] }, rpc: { tb_ecmr_info: INFO, tb_ecmr_sign: null } });
  try {
    const pg = app.pg;
    await pg.click('#go'); assert.ok((await pg.innerText('#msg')).length > 0, 'empty form is refused');
    await pg.fill('#nm', 'Hans Huber'); await pg.fill('#ct', '+49 170 1234567');
    const bb = (await pg.locator('#pad').boundingBox())!;
    await pg.mouse.move(bb.x + 20, bb.y + 60); await pg.mouse.down(); for (let i = 0; i < 30; i++) await pg.mouse.move(bb.x + 20 + i * 9, bb.y + 60 + (i % 6) * 8); await pg.mouse.up();
    await pg.check('#ok'); await pg.click('[data-l=pl]'); await app.wait(300);
    assert.equal(await pg.inputValue('#nm'), 'Hans Huber');
    await pg.click('#go'); await app.wait(1000);
    const s = app.called('tb_ecmr_sign').pop();
    assert.ok(s, 'sent'); assert.equal(s.body.p.name, 'Hans Huber'); assert.ok(s.body.p.strokes.length >= 1);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});
