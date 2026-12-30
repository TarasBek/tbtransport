/* The driver's main path on the loads exchange: board, filters, take a personal offer, own price, next step. */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { eventually, open, stop } from './bench.ts';

const SHOTS = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../docs/new');
after(stop);

test('loads: the board lists open loads, personal offer first; search narrows', async () => {
  const { page, errors, close } = await open('/loads');
  await page.getByText('Знайдено: 3').waitFor();
  assert.match(await page.locator('tb-board-card').first().innerText(), /Особисто тобі/);
  await page.fill('[data-f=q]', 'praha');
  await page.getByText('Знайдено: 1').waitFor();
  await page.fill('[data-f=q]', '');
  await page
    .locator('tb-board-card')
    .nth(1)
    .getByRole('button', { name: /Детальніше/ })
    .click();
  await page.getByText(/фірму перевірено/).waitFor();
  await page
    .getByRole('button', { name: /Поскаржитися/ })
    .first()
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'Скасувати' }).click();
  await page
    .getByRole('button', { name: /Заблокувати/ })
    .first()
    .click();
  await page.getByText('Заблокувати Spedition XY?').waitFor();
  await page.getByRole('dialog').getByRole('button', { name: 'Заблокувати' }).click();
  await page.getByText('🚫 Заблоковано').waitFor();
  await page.screenshot({ path: path.join(SHOTS, 'loads-board-uk-light.png'), fullPage: true });
  assert.deepEqual(errors, []);
  await close();
});

test('loads: own price, then take a personal offer and drive it', async () => {
  const { page, errors, close } = await open('/loads');
  const card = page.locator('tb-board-card', { hasText: 'Praha' });
  await card.getByRole('button', { name: 'Своя ціна' }).click();
  await page.getByRole('dialog').locator('input').fill('520');
  await page.getByRole('dialog').getByRole('button', { name: 'Запропонувати' }).click();
  await card.getByText(/Ти запропонував 520/).waitFor();
  await page
    .locator('tb-board-card', { hasText: 'Graz' })
    .getByRole('button', { name: 'Беру' })
    .click();
  await page.getByRole('dialog').getByRole('button', { name: 'Беру' }).click();
  await eventually(async () => assert.equal(await page.locator('tb-mine-card').count(), 2));
  const graz = page.locator('tb-mine-card', { hasText: 'Graz' });
  await graz.getByRole('button', { name: /Підтвердити заявку/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Підтверджую' }).click();
  await graz.getByRole('button', { name: 'Їду на завантаження' }).click();
  await graz.getByText('Їде на завантаження').waitFor();
  assert.deepEqual(errors, []);
  await close();
});

test('loads: the transport order opens as a document, the history in a sheet', async () => {
  const { page, errors, close } = await open('/loads');
  await page.getByRole('radio', { name: /Мої/ }).click();
  const card = page.locator('tb-mine-card', { hasText: 'Budapest' });
  await card.getByRole('button', { name: /Детальніше/ }).click();
  await card.getByRole('button', { name: /Заявка/ }).click();
  await page
    .getByRole('dialog', { name: /Transportauftrag/ })
    .getByText('Auftraggeber / Client')
    .waitFor();
  await page.screenshot({ path: path.join(SHOTS, 'loads-order-uk-light.png'), fullPage: true });
  await page.getByRole('button', { name: 'Закрити' }).click();
  await card.getByRole('button', { name: /Історія/ }).click();
  await page.getByText('Водія вибрано').waitFor();
  assert.deepEqual(errors, []);
  await close();
});

test('loads: chat with the dispatcher – a quick answer and a typed message', async () => {
  const { page, errors, close } = await open('/loads');
  await page.getByRole('radio', { name: /Мої/ }).click();
  const card = page.locator('tb-mine-card', { hasText: 'Budapest' });
  await card.getByRole('button', { name: /Детальніше/ }).click();
  await card.getByRole('button', { name: /Чат/ }).click();
  const chat = page.getByRole('dialog', { name: /Spedition XY/ });
  await chat.getByText('Hallo! Wann bist du da?').waitFor();
  await chat.getByRole('button', { name: 'Я на місці' }).click();
  await chat.locator('[data-f=msg]').fill('Bin in 10 Minuten da');
  await chat.locator('[data-f=msg]').press('Enter');
  await chat.getByText('Bin in 10 Minuten da').waitFor();
  await eventually(async () => assert.equal(await chat.locator('.m.me').count(), 2));
  assert.deepEqual(errors, []);
  await close();
});

test('loads: e-CMR – the sender signed, a QR for the receiver, the document', async () => {
  const { page, errors, close } = await open('/loads');
  await page.getByRole('radio', { name: /Мої/ }).click();
  const card = page.locator('tb-mine-card', { hasText: 'Budapest' });
  await card.getByRole('button', { name: /Детальніше/ }).click();
  await card.getByRole('button', { name: /e-CMR/ }).click();
  const sheet = page.getByRole('dialog', { name: 'e-CMR' });
  await sheet.getByText(/Hans Lager, Lager AG/).waitFor();
  await sheet.getByText(/на місці/).waitFor();
  await sheet.getByRole('button', { name: /Показати QR/ }).click();
  await sheet.getByRole('img', { name: 'QR' }).waitFor();
  await page.mouse.click(10, 10); /* a tap outside closes the sheet */
  await card.getByRole('button', { name: /e-CMR/ }).click();
  await page
    .getByRole('dialog', { name: 'e-CMR' })
    .getByRole('button', { name: /Відкрити e-CMR/ })
    .click();
  await page
    .getByRole('dialog', { name: /e-CMR TB-/ })
    .getByText('Absender – Übernahme / Sender')
    .waitFor();
  assert.deepEqual(errors, []);
  await close();
});

test('loads: my fleet – a new code; a load handed to a fleet driver', async () => {
  const { page, errors, close } = await open('/loads');
  await page.getByRole('radio', { name: /Мої/ }).click();
  await page.getByRole('button', { name: /Мій флот/ }).click();
  await page.getByText('AB12CD34').waitFor();
  await page.getByRole('button', { name: 'Новий код' }).click();
  await page.getByText('NEW12345').waitFor();
  await page.mouse.click(10, 10);
  const card = page.locator('tb-mine-card', { hasText: 'Budapest' });
  await card.getByRole('button', { name: /Детальніше/ }).click();
  await card.locator('select').selectOption('c1');
  await page.getByText('✓ Водієві надіслано рейс').waitFor();
  assert.deepEqual(errors, []);
  await close();
});

test('loads: the board as a map – a price tag per loading place, tap shows its cards', async () => {
  const { page, errors, close } = await open('/loads');
  await page.locator('[data-a="fmap"]').click();
  await eventually(async () => assert.ok((await page.locator('.pm-tag').count()) > 0));
  assert.equal(await page.locator('tb-board-card').count(), 0);
  await page.locator('.pm-tag').first().click();
  await eventually(async () => assert.ok((await page.locator('tb-board-card').count()) > 0));
  await page.locator('[data-a="fmap"]').click();
  await eventually(async () => assert.equal(await page.locator('.pm-tag').count(), 0));
  assert.deepEqual(errors, []);
  await close();
});
