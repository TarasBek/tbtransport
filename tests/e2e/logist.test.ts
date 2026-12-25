/* The dispatcher's side: what needs attention, his company, no invoice button for him, the customer link. */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { open, stop, type App, type OpenOptions } from './harness.ts';
import { make } from './data.ts';
after(stop);

const lg = (d: ReturnType<typeof make>, o: OpenOptions = {}) => open(Object.assign({ role: 'logist', rpc: d.rpc }, o));

test('unread chat and new offers: number on the tab, dots on the filters, those loads first', async () => {
  const d = make('logist'); d.rpc.tb_msg_unread = [{ load: d.mine[2].id, driver: 'd1', n: 2 }];
  const app = await lg(d);
  try {
    assert.equal(await app.text('#tbnav [data-n=loads] .mk-nb'), '3', '1 offer + 2 messages');
    await app.click('#tbnav [data-n=loads]'); await app.wait(1200);
    const cards = await app.pg.$$eval('.mk-list [data-card]', (c) => c.map((x): [boolean, string] => [x.classList.contains('mk-att'), (x as HTMLElement).innerText]));
    assert.equal(cards[0][0], true); assert.match(cards[0][1], /🙋 1/);
    assert.equal(cards[1][0], true); assert.match(cards[1][1], /💬 2/);
    assert.equal(cards.slice(2).some((c) => c[0]), false, 'the rest is not marked');
    const dots = await app.pg.$$eval('[data-lst]', (b) => b.map((x) => !!x.querySelector('.mk-badge')));
    assert.deepEqual(dots, [true, true, false, true]);
    await app.click('.mk-att [data-m=exp]'); await app.wait(500);
    assert.equal(await app.text('#tbnav [data-n=loads] .mk-nb'), '2', 'opening the offer marks it seen');
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('a dispatcher never gets the «issue invoice» button', async () => {
  const d = make('logist'), app = await lg(d);
  try {
    await app.click('#tbnav [data-n=loads]'); await app.wait(800); await app.click('[data-lst=all]'); await app.wait(300); await app.expandAll(); await app.wait(300);
    assert.equal(await app.pg.$$eval('[data-m=inv]', (b) => b.length), 0);
    assert.ok((await app.pg.$$eval('[data-m=share]', (b) => b.length)) >= 2, 'customer link on taken/loaded/delivered loads');
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('checked company: the name can change after a confirmation (then checked again)', async () => {
  const d = make('logist'); Object.assign(d.me, { vat: null, vat_note: 'owner', company: 'Test gmbh' });
  const app = await lg(d);
  try {
    await app.pg.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-m', 'firm'); document.querySelector('.mk')!.appendChild(b); b.click(); }); await app.wait(1200);
    assert.equal(await app.pg.$eval('[data-ff=company]', (e) => (e as HTMLInputElement).readOnly), false);
    assert.equal(await app.pg.$eval('[data-ff=vat]', (e) => (e as HTMLInputElement).readOnly), false, 'a firm checked without UID may add it');
    await app.pg.fill('[data-ff=company]', 'Bek Logistik GmbH'); await app.dialogOk(); await app.wait(600);
    assert.match(await app.lastDialog(), /Змінити назву фірми\?/);
    await app.dialogOk(); await app.wait(1000);
    const set = app.called('tb_firm_set').pop();
    assert.equal(set?.body.p.company, 'Bek Logistik GmbH');
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('checked company with a UID: the UID field stays locked', async () => {
  const d = make('logist'), app = await lg(d);
  try {
    await app.pg.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-m', 'firm'); document.querySelector('.mk')!.appendChild(b); b.click(); }); await app.wait(1200);
    assert.equal(await app.pg.$eval('[data-ff=vat]', (e) => (e as HTMLInputElement).readOnly), true);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('chat: messages shown, a quick reply is sent; without internet it waits on the phone and goes out when back online', async () => {
  const d = make('logist'); const L = d.mine[2];
  d.rpc.tb_msgs_get = [{ id: 1, me: false, txt: 'Я на місці', at: '2026-12-25T10:00:00Z' }, { id: 2, me: true, txt: 'Добре,\nчекаю', at: '2026-12-25T10:01:00Z' }];
  const app = await lg(d);
  try {
    await app.click('#tbnav [data-n=loads]'); await app.wait(800); await app.expandAll(); await app.wait(300);
    await app.click(`[data-m=chat][data-id="${L.id}"]`); await app.wait(900);
    const msgs = await app.pg.$$eval('.mk-chat .mk-m', (m) => m.map((x) => [x.classList.contains('me'), (x as HTMLElement).innerText.split('\n')[0]]));
    assert.deepEqual(msgs, [[false, 'Я на місці'], [true, 'Добре,']]);
    await app.click('.mk-chq button'); await app.wait(600);
    assert.equal(app.called('tb_msg_send').pop()?.body.p_text, 'Коли будеш на завантаженні?');
    app.offline.add('tb_msg_send');
    await app.pg.fill('.mk-chf input', 'Без звʼязку'); await app.pg.press('.mk-chf input', 'Enter'); await app.wait(700);
    assert.match(await app.text('.mk-chl'), /надішлеться, коли буде інтернет/);
    assert.equal(JSON.parse((await app.pg.evaluate(() => localStorage.getItem('tb_chat_q'))) || '[]').length, 1, 'kept on the phone');
    app.offline.delete('tb_msg_send');
    await app.pg.evaluate(() => window.dispatchEvent(new Event('online'))); await app.wait(2500);
    assert.equal(app.called('tb_msg_send').pop()?.body.p_text, 'Без звʼязку');
    assert.equal(await app.pg.evaluate(() => localStorage.getItem('tb_chat_q')), null, 'the waiting list is empty again');
    await app.click('.mk-chh button'); await app.wait(400);
    assert.equal(await app.pg.$$eval('.mk-chat', (c) => c.length), 0, 'closed');
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

const place = (name: string, cc: string, lat: number, lon: number) => ({ results: [{ type: 'Geography', entityType: 'Municipality', position: { lat, lon }, address: { freeformAddress: name, municipality: name, country: cc, countryCode: cc, countryCodeISO3: cc === 'AT' ? 'AUT' : 'DEU' } }] });
test('new load: addresses from suggestions, kilometres, a stop, reefer temperature, price per km, posting', async () => {
  const d = make('logist');
  const app = await lg(d, { tomtom: (u) => (u.includes('/search/2/search/Linz') ? place('Linz', 'AT', 48.31, 14.29) : u.includes('/search/2/search/M') ? place('München', 'DE', 48.14, 11.58) : u.includes('calculateRoute') ? { routes: [{ summary: { lengthInMeters: 236000, travelTimeInSeconds: 9000 }, legs: [{ points: [] }] }] } : null) });
  try {
    const pg = app.pg;
    await app.click('#tbnav [data-n=loads]'); await app.wait(600); await app.click('[data-m=new]'); await app.wait(600);
    assert.match(await app.text('h1'), /Новий вантаж/);
    await pg.fill('#mk-from', 'Linz'); await app.wait(1200); await app.click('.mk-ac [data-pick="0"]'); await app.wait(400);
    await pg.fill('#mk-to', 'München'); await app.wait(1200); await app.click('.mk-ac [data-pick="0"]'); await app.wait(1500);
    assert.match(await app.text('.mk-km'), /236 km/);
    assert.ok(app.tomtom.some((u) => /calculateRoute.*routeType=fastest/.test(u)));
    await app.click('[data-m=stopadd]'); await app.wait(300);
    assert.equal(await pg.$$eval('.mk-stop', (s) => s.length), 1);
    await pg.selectOption('#mk-body', 'reefer'); await app.wait(300);
    assert.equal(await pg.$eval('.mk-tw', (e) => (e as HTMLInputElement).style.display), '', 'temperature appears for a reefer');
    await app.click('[data-m=stopdel]'); await app.wait(200);
    const dt = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
    await pg.fill('#mk-ld', dt); await pg.fill('#mk-l1', '08:00'); await pg.fill('#mk-ud', dt); await pg.fill('#mk-u1', '15:00'); await pg.fill('#mk-cargo', 'Möbel'); await pg.fill('#mk-weight', '600'); await pg.fill('#mk-price', '420'); await app.wait(300);
    assert.match(await app.text('.mk-ek'), /1\.78 €\/km/);
    await app.click('[data-m=post]'); await app.wait(1500);
    const post = app.called('tb_load_post').pop();
    assert.ok(post, 'posted: ' + (await app.text('.mk-err')));
    assert.equal(post.body.p.km, 236); assert.equal(Number(post.body.p.price), 420); assert.match(post.body.p.from, /Linz/); assert.equal(post.body.p.info.body, 'reefer');
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});
