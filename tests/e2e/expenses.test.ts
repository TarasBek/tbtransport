/* Expenses: a scanned receipt fills the form; the photo goes along after saving. Document scanner in the photo chooser. */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { open, stop, type App, type OpenOptions } from './harness.ts';
after(stop);

test('scanned receipt fills sum, date, litres, VAT, vendor, category and payment; photo attached after saving', async () => {
  const app = await open({ page: 'ausgaben.html', wait: 4000,
    init: "window.TB_OCR=async()=>({amount:'86,78',date:'2026-12-24',liters:'52,31',vat:'20',vendor:'OMV',cat:'Diesel',pay:'Karte',blob:new Blob(['x'],{type:'image/jpeg'})}); window.TB_ATTACH=async(id,b,row)=>{window.__att=[id,row.amount,row.liters,row.cat]; return true;};" });
  try {
    await app.click('#fscan'); await app.wait(800);
    const v = await app.pg.evaluate(() => Object.fromEntries([...document.querySelectorAll<HTMLInputElement>('[data-f]')].map((e) => [e.getAttribute('data-f'), e.value])));
    assert.equal(v.date, '2026-12-24'); assert.equal(v.amount, '86,78'); assert.equal(v.liters, '52,31'); assert.equal(v.vendor, 'OMV');
    assert.equal(await app.pg.$eval('[data-cat].on', (e) => (e as HTMLInputElement).getAttribute('data-cat')), 'Diesel');
    await app.click('#fadd'); await app.wait(2500);
    const att = await app.pg.evaluate(() => window.__att);
    assert.ok(att, 'photo handed over'); assert.equal(att[1], 86.78); assert.equal(att[3], 'Diesel');
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});

/* a fake phone: the app's own bridge object gets a document scanner that returns two pages, or says why it can't */
const fakePhone = (mode: string): string => `(()=>{const px='data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';
  Object.assign(window.Capacitor,{isNativePlatform:()=>true,isPluginAvailable:(n)=>n==='TbDocScan',getPlatform:()=>'android',
  nativePromise:async(pl,m,a)=>{window.__calls=(window.__calls||[]).concat([pl+'.'+m+' '+JSON.stringify(a)]); if('${mode}'==='unsup') throw Object.assign(new Error('unsupported: x'),{code:'unsupported'}); if('${mode}'==='cancel') return {pages:[]}; return {pages:[px,px]};}});})()`;
const pickVia = async (app: App, mode: string) => {
  await app.pg.evaluate(fakePhone(mode));
  await app.pg.evaluate(() => { window.__got = null; const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*,application/pdf'; i.multiple = true; i.style.display = 'none'; i.onchange = () => { window.__got = [...(i.files || [])].map((f) => f.type); }; document.body.appendChild(i); i.click(); });
  await app.wait(400);
  const opts = await app.pg.$$eval('.tbx-sh button[data-k]', (b) => b.map((x) => x.getAttribute('data-k') || ''));
  await app.click('.tbx-sh button[data-k=doc]'); await app.wait(700);
  return { opts, got: await app.pg.evaluate(() => window.__got) };
};

test('document scanner: first in the chooser, pages arrive as JPEG files; cancel and «unsupported» are handled', async () => {
  const app = await open({ page: 'fahrtenbuch.html', wait: 3500 });
  try {
    const ok = await pickVia(app, 'ok');
    assert.equal(ok.opts[0], 'doc'); assert.deepEqual(ok.got, ['image/jpeg', 'image/jpeg']);
    const cx = await pickVia(app, 'cancel'); assert.equal(cx.got, null);
    const un = await pickVia(app, 'unsup'); assert.equal(un.got, null);
    assert.match(await app.text('#tbx-toast'), /недоступний/);
    assert.deepEqual(await app.pg.evaluate(() => (window.__calls || []).filter((c) => c.startsWith('TbDocScan')).length), 3);
    assert.deepEqual(app.errs, []);
  } finally { await app.close(); }
});
