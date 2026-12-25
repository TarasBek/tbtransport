/* The dispatcher's side: what needs attention, his company, no invoice button for him, the customer link. */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { open, stop } from './harness.mjs';
import { make } from './data.mjs';
after(stop);

const lg = (d, o = {}) => open(Object.assign({ role: 'logist', rpc: d.rpc }, o));

test('unread chat and new offers: number on the tab, dots on the filters, those loads first', async () => {
  const d = make('logist'); d.rpc.tb_msg_unread = [{ load: d.mine[2].id, driver: 'd1', n: 2 }];
  const app = await lg(d);
  try {
    assert.equal(await app.text('#tbnav [data-n=loads] .mk-nb'), '3', '1 offer + 2 messages');
    await app.click('#tbnav [data-n=loads]'); await app.wait(1200);
    const cards = await app.pg.$$eval('.mk-list [data-card]', (c) => c.map((x) => [x.classList.contains('mk-att'), x.innerText]));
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
    await app.pg.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-m', 'firm'); document.querySelector('.mk').appendChild(b); b.click(); }); await app.wait(1200);
    assert.equal(await app.pg.$eval('[data-ff=company]', (e) => e.readOnly), false);
    assert.equal(await app.pg.$eval('[data-ff=vat]', (e) => e.readOnly), false, 'a firm checked without UID may add it');
    await app.pg.fill('[data-ff=company]', 'Bek Logistik GmbH'); await app.dialogOk(); await app.wait(600);
    assert.match(await app.lastDialog(), /Змінити назву фірми\?/);
    await app.dialogOk(); await app.wait(1000);
    const set = app.called('tb_firm_set').pop();
    assert.equal(set.body.p.company, 'Bek Logistik GmbH');
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

test('checked company with a UID: the UID field stays locked', async () => {
  const d = make('logist'), app = await lg(d);
  try {
    await app.pg.evaluate(() => { const b = document.createElement('button'); b.setAttribute('data-m', 'firm'); document.querySelector('.mk').appendChild(b); b.click(); }); await app.wait(1200);
    assert.equal(await app.pg.$eval('[data-ff=vat]', (e) => e.readOnly), true);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});
