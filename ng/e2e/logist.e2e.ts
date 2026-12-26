/* The dispatcher's main path: overview, a load with drivers' offers (counter, choose), drivers, invoices. */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { eventually, open, stop } from './bench.ts';

const SHOTS = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../docs/new');
const LG = { store: { tb_role: 'logist' } };
after(stop);

test('logist: the overview shows what needs attention, trips on the road and statistics', async () => {
  const { page, errors, close } = await open('/loads', LG);
  await page.getByText('Вибери водія · 2').waitFor();
  await page.getByText(/Рейси в дорозі · 1/).waitFor();
  await page.getByText('Оборот за 12 місяців').waitFor();
  await page.screenshot({
    path: path.join(SHOTS, 'loads-logist-home-uk-light.png'),
    fullPage: true,
  });
  assert.deepEqual(errors, []);
  await close();
});

test('logist: counter an offer, then choose the driver', async () => {
  const { page, errors, close } = await open('/loads', LG);
  await page.getByRole('radio', { name: /Мої вантажі/ }).click();
  const card = page.locator('tb-lg-card').first();
  await card.getByRole('button', { name: /Детальніше/ }).click();
  await card
    .getByRole('button', { name: /Своя ціна/ })
    .last()
    .click();
  await page.getByRole('dialog').locator('input').fill('320');
  await page.getByRole('dialog').getByRole('button', { name: 'Запропонувати' }).click();
  await card.getByText(/ти запропонував 320/).waitFor();
  await card.getByRole('button', { name: 'Вибрати' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Вибрати' }).click();
  await card.getByText('Водія знайдено').first().waitFor();
  assert.deepEqual(errors, []);
  await close();
});

test('logist: drivers and invoices', async () => {
  const { page, errors, close } = await open('/loads', LG);
  await page.getByRole('radio', { name: 'Водії' }).click();
  await page.getByText(/Мої водії · 1/).waitFor();
  await page.getByText(/Вільні водії · 1/).waitFor();
  await page.getByRole('radio', { name: 'Рахунки' }).click();
  await page.getByText(/2026-014/).waitFor();
  await eventually(async () =>
    assert.match(await page.locator('tb-lg-invoices').innerText(), /280/),
  );
  assert.deepEqual(errors, []);
  await close();
});

test('logist: a new load – address search, checks, km, post', async () => {
  const { page, errors, close } = await open('/loads', LG);
  await page.getByRole('radio', { name: /Мої вантажі/ }).click();
  await page.getByRole('button', { name: /Новий вантаж/ }).click();
  await page.locator('[data-f=from]').fill('laaer');
  await page.getByRole('option', { name: /Laaer-Berg-Straße 47/ }).click();
  await page.locator('[data-f=to]').fill('hafen');
  await page.getByRole('option', { name: /Hafenstraße 3/ }).click();
  await page.getByText(/🛣 \d+ km/).waitFor();
  await page.getByRole('button', { name: 'Викласти' }).click();
  await page.getByText('Перевір дату завантаження.').first().waitFor();
  const day = new Date(Date.now() + 864e5).toISOString().slice(0, 10);
  await page.fill('[data-f=ld]', day);
  await page.fill('[data-f=l1]', '08:00');
  await page.fill('[data-f=ud]', day);
  await page.fill('[data-f=u1]', '15:00');
  await page.fill('[data-f=cargo]', 'Papier');
  await page.fill('[data-f=weight]', '800');
  await page.fill('[data-f=price]', '350');
  await page.screenshot({ path: path.join(SHOTS, 'loads-form-uk-light.png'), fullPage: true });
  await page.getByRole('button', { name: 'Викласти' }).click();
  await page.getByRole('radio', { name: 'Огляд' }).waitFor();
  assert.deepEqual(errors, []);
  await close();
});

test('logist: a driver delivers – seen at once, marked, also outside the «active» list', async () => {
  const { page, errors, close } = await open('/loads', LG);
  await page.getByText('Вибери водія · 2').waitFor();
  await page.evaluate(() => {
    const l2 = { status: 'delivered', pod: [{ url: 'https://example.com/cmr' }] };
    localStorage.setItem('tb_demo_lg', JSON.stringify({ l2 }));
    window.dispatchEvent(new Event('tb-demo-ping'));
  });
  await page.getByRole('button', { name: /Зміни у вантажах: 1/ }).click();
  const card = page.locator('tb-lg-card', { hasText: 'Змінено: Статус, CMR' });
  await card.waitFor();
  await page.screenshot({ path: path.join(SHOTS, 'loads-logist-changed-uk-light.png') });
  await card.getByRole('button', { name: /Детальніше/ }).click();
  await card.getByRole('button', { name: /Згорнути|Менше/ }).click();
  await eventually(async () => assert.equal(await page.getByText(/Змінено:/).count(), 0));
  assert.deepEqual(errors, []);
  await close();
});
