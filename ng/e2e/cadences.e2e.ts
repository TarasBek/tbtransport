/* Cadences in a real browser: start, the screens follow it, finish, its analytics, an old one, wrong dates. */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { eventually, open, stop } from './bench.ts';

after(stop);

test('cadence: start → trips and expenses show only it → finish → analytics', async () => {
  const { page, errors, close } = await open('/cabinet');
  await page.getByRole('button', { name: 'Почати каденцію' }).click();
  await page.fill('[data-f=from]', '2026-12-19');
  await page.getByRole('button', { name: 'Почати', exact: true }).click();
  await page.getByText(/Каденція · \d+-й день/).waitFor();

  await page.locator('tb-tabs').getByText('Поїздки').click();
  await eventually(async () => assert.equal(await page.locator('tb-list-row').count(), 1));
  await page.locator('tb-tabs').getByText('Витрати').click();
  await page.waitForURL(/expenses/);
  await page.locator('tb-expense-list').waitFor();
  await eventually(async () => assert.equal(await page.locator('tb-list-row').count(), 1));
  await page.selectOption('[data-f=month]', '');
  await eventually(async () => assert.equal(await page.locator('tb-list-row').count(), 3));

  await page.locator('tb-tabs').getByText('Кабінет').click();
  await page.getByRole('button', { name: 'Завершити каденцію' }).click();
  await page.fill('[data-f=to]', '2026-12-22');
  await page.getByRole('button', { name: 'Завершити', exact: true }).click();
  await page.waitForURL(/analytics\?c=/);
  await page.getByText('19.12. – 22.12.2026').waitFor();
  await page.getByText('Прибуток за день').waitFor();
  assert.deepEqual(errors, []);
  await close();
});

test('cadence: an old one is added, the same days are refused, ‹ › goes between them', async () => {
  const { page, errors, close } = await open('/cabinet/cadences');
  const add = async (a: string, b: string): Promise<void> => {
    await page.getByRole('button', { name: /Додати минулу каденцію/ }).click();
    await page.fill('[data-f=from]', a);
    await page.fill('[data-f=to]', b);
    await page.getByRole('button', { name: /Зберегти/ }).click();
  };
  await add('2026-12-14', '2026-12-22');
  await eventually(async () => assert.equal(await page.locator('[data-cadence]').count(), 1));
  await add('2026-11-20', '2026-12-14');
  await page.getByText('Ці дні вже є в іншій каденції.').waitFor();
  await page.fill('[data-f=to]', '2026-12-10');
  await page.getByRole('button', { name: /Зберегти/ }).click();
  await eventually(async () => assert.equal(await page.locator('[data-cadence]').count(), 2));

  await page.locator('[data-cadence] a').last().click();
  await page.getByText('20.11. – 10.12.2026').waitFor();
  await page.getByRole('button', { name: 'Наступний' }).click();
  await page.getByText('14.12. – 22.12.2026').waitFor();
  assert.ok(await page.getByRole('button', { name: 'Наступний' }).isDisabled());
  await page.goBack();
  await page.locator('[data-cadence]').first().waitFor();
  await page.getByRole('button', { name: 'Видалити' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Видалити' }).click();
  await eventually(async () => assert.equal(await page.locator('[data-cadence]').count(), 1));
  assert.deepEqual(errors, []);
  await close();
});
