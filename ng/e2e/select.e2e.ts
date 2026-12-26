/* Dropdowns open in the app's own panel (shared/select), by touch and in both themes. */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { eventually, open, stop } from './bench.ts';

const SHOTS = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../docs/new');
after(stop);

for (const theme of ['light', 'dark']) {
  test(`dropdown: the app's panel, a choice, a tap outside (${theme})`, async () => {
    const { page, errors, close } = await open('/expenses', { theme });
    const month = page.locator('select[data-f=month]');
    await month.click();
    const panel = page.locator('tb-select-host [role=dialog]');
    await panel.waitFor();
    await page.screenshot({ path: path.join(SHOTS, `select-uk-${theme}.png`) });
    await panel.getByRole('option', { name: /листопад/i }).click();
    await eventually(async () => assert.equal(await month.inputValue(), '2026-11'));
    await eventually(async () => assert.equal(await panel.count(), 0));

    await month.click();
    await panel.waitFor();
    await page.mouse.click(200, 20);
    await eventually(async () => assert.equal(await panel.count(), 0));
    assert.equal(await month.inputValue(), '2026-11');
    assert.deepEqual(errors, []);
    await close();
  });
}

test('dropdown: the words are asked for with the version of the app', async () => {
  const { page, close } = await open('/cabinet');
  const asked = await page.evaluate(() =>
    performance.getEntriesByType('resource').map((r) => r.name),
  );
  assert.ok(asked.some((u) => /lang\/uk\.json\?v=\w+$/.test(u)));
  await close();
});
