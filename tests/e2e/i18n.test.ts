/* In another language no Ukrainian is left on the main screens (keys of the dictionaries are Ukrainian, so a missed one shows). */
import { test, after } from 'node:test';
import assert from 'node:assert/strict';
import { open, stop, type App, type OpenOptions } from './harness.ts';
import { make } from './data.ts';
after(stop);

const cyr = (s: string): string[] => (String(s).match(/[^\n]*[А-Яа-яЇїІіЄєҐґ][^\n]*/g) || []).filter((l) => !/Taras|Тарас|Mateusz/.test(l));

for (const lang of ['en', 'de']) {
  test(`driver screens in ${lang}: no Ukrainian left`, async () => {
    const d = make('driver'), app = await open({ role: 'driver', lang, rpc: d.rpc, wait: 4500 });
    try {
      const board = await app.text('body');
      await app.click('[data-v=mine]'); await app.wait(500); await app.expandAll(); await app.wait(400);
      const mine = await app.text('body');
      assert.deepEqual(cyr(board), []); assert.deepEqual(cyr(mine), []);
      assert.deepEqual(app.errs, []);
    } finally { await app.close(); }
  });
  test(`dispatcher screens in ${lang}: no Ukrainian left`, async () => {
    const d = make('logist'), app = await open({ role: 'logist', lang, rpc: d.rpc, wait: 4500 });
    try {
      const home = await app.text('body');
      await app.click('#tbnav [data-n=loads]'); await app.wait(800); await app.expandAll(); await app.wait(400);
      const loads = await app.text('body');
      assert.deepEqual(cyr(home), []); assert.deepEqual(cyr(loads), []);
      assert.deepEqual(app.errs, []);
    } finally { await app.close(); }
  });
}
