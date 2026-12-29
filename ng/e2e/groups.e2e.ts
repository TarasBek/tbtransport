/* The main path of «Friends on the road» in a real browser: the map, the list, a picked friend, rename, hide. */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { eventually, open, stop } from './bench.ts';

const SHOTS = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../docs/new');
after(stop);

test('groups: friends on the map and in the list, me first', async () => {
  const { page, errors, close } = await open('/groups');
  await eventually(async () => assert.equal(await page.locator('tb-member-list .row').count(), 3));
  assert.match(await page.locator('tb-member-list .row').first().innerText(), /Demo Driver \(я\)/);
  await eventually(async () => assert.equal(await page.locator('.cv-pin').count(), 3));
  await page.locator('tb-member-list .who', { hasText: 'Misha' }).click();
  await page
    .locator('tb-member-card')
    .getByText(/В дорозі, ~79 км\/год/)
    .waitFor();
  await page
    .locator('tb-member-card')
    .getByRole('button', { name: /Поскаржитися/ })
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'Спам або фейк' }).click();
  await page.getByText('Скаргу надіслано').waitFor();
  await page.screenshot({ path: path.join(SHOTS, 'groups-uk-light.png'), fullPage: true });
  assert.deepEqual(errors, []);
  await close();
});

test('groups: rename myself, then hide and show again', async () => {
  const { page, errors, close } = await open('/groups');
  await page.getByRole('button', { name: /Моє ім'я/ }).click();
  await page.getByRole('dialog').locator('input').fill('Taras');
  await page
    .getByRole('dialog')
    .getByRole('button', { name: /Зберегти/ })
    .click();
  await page.getByRole('button', { name: /Моє ім'я: Taras/ }).waitFor();
  await page.getByRole('button', { name: /Сховатися/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'На 1 годину' }).click();
  await page.getByText('Тебе не видно іншим, і ти не бачиш їх.').waitFor();
  await eventually(async () => assert.equal(await page.locator('.cv-pin').count(), 1));
  await page
    .getByRole('button', { name: /Показувати мене/ })
    .first()
    .click();
  await eventually(async () => assert.equal(await page.locator('.cv-pin').count(), 3));
  assert.deepEqual(errors, []);
  await close();
});

test('groups: leaving the last group shows the start screen', async () => {
  const { page, close } = await open('/groups');
  await page.getByRole('button', { name: /Вийти з групи/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Вийти' }).click();
  await page.getByRole('button', { name: /Створити групу/ }).waitFor();
  await close();
});
