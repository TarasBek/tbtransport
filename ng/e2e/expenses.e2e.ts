/* The main path of the Expenses screen in a real browser: list, add, edit, delete, month filter, both themes. */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { eventually, open, stop } from './bench.ts';

const SHOTS = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../docs/new');
after(stop);

test('expenses: add a diesel stop, see it in the list and in the sums', async () => {
  const { page, errors, close } = await open('/expenses');
  await eventually(async () => assert.equal(await page.locator('tb-list-row').count(), 3));
  await page.fill('[data-f=amount]', '50,50');
  await page.fill('[data-f=liters]', '30');
  await eventually(async () =>
    assert.match(await page.locator('[data-f=perLiter]').innerText(), /1,683 €\/l/),
  );
  await eventually(async () =>
    assert.match(await page.locator('[data-calc]').innerText(), /Netto 42,08 €/),
  );
  await page.getByRole('button', { name: '+ Додати витрату' }).click();
  await page.getByText('Додано ✓').waitFor();
  await eventually(async () => assert.equal(await page.locator('tb-list-row').count(), 4));
  await eventually(async () =>
    assert.equal(await page.locator('[data-f=amount]').inputValue(), ''),
  );
  assert.deepEqual(errors, []);
  await close();
});

test('expenses: edit keeps the row, delete asks first, the month filter narrows', async () => {
  const { page, close } = await open('/expenses');
  await page.locator('tb-list-row').first().getByRole('button', { name: 'Редагувати' }).click();
  await page.getByText('✏️ Редагування витрати').waitFor();
  await page.fill('[data-f=amount]', '90');
  await page.getByRole('button', { name: '💾 Зберегти' }).click();
  await page.getByText('Збережено ✓').waitFor();
  await eventually(async () =>
    assert.match(await page.locator('tb-list-row').first().innerText(), /90,00 €/),
  );
  await page.locator('tb-list-row').first().getByRole('button', { name: 'Видалити' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Видалити' }).click();
  await eventually(async () => assert.equal(await page.locator('tb-list-row').count(), 2));
  await page.selectOption('[data-f=month]', '2026-11');
  await eventually(async () => assert.equal(await page.locator('tb-list-row').count(), 1));
  await close();
});

test('expenses: a vignette fills «valid to» by itself', async () => {
  const { page, close } = await open('/expenses');
  await page.getByRole('radio', { name: /Мито\/віньєтка/ }).click();
  await page.fill('[data-f=date]', '2026-12-20');
  await page.getByRole('radio', { name: /Австрія/ }).click();
  await page.getByRole('radio', { name: '10 днів' }).click();
  await eventually(async () =>
    assert.equal(await page.locator('[data-f=vigTo]').inputValue(), '2026-12-29'),
  );
  await close();
});

test('expenses: a place from the map, and the receipts of a row', async () => {
  const { page, errors, close } = await open('/expenses');
  await page.getByRole('button', { name: '🗺 Вибрати на карті' }).click();
  await page.getByRole('dialog', { name: 'Вибір точки на карті' }).waitFor();
  await page.waitForFunction(() =>
    /\d+\.\d{5}, \d+\.\d{5}/.test(document.querySelector('.addr')?.textContent ?? ''),
  );
  await page.getByRole('button', { name: '✓ Вставити' }).click();
  await eventually(async () =>
    assert.match(await page.locator('[data-f=vendor]').inputValue(), /^48\.\d+, 16\.\d+$/),
  );
  await page.locator('tb-list-row').first().getByRole('button', { name: /Чек/ }).click();
  await page.getByText('Чеків поки немає.').waitFor();
  await page.keyboard.press('Escape');
  assert.deepEqual(errors, []);
  await close();
});

test('expenses in English and German, light and dark – screenshots for comparing with docs/reference', async () => {
  for (const [lang, theme] of [
    ['uk', 'light'],
    ['uk', 'dark'],
    ['en', 'light'],
    ['de', 'dark'],
  ]) {
    const { page, errors, close } = await open('/expenses', { lang, theme });
    await page.locator('tb-list-row').first().waitFor();
    await page.setViewportSize({
      width: 412,
      height: await page.evaluate(() => document.documentElement.scrollHeight),
    });
    await page.screenshot({ path: path.join(SHOTS, `expenses-${lang}-${theme}.png`) });
    assert.deepEqual(errors, []);
    await close();
  }
});

test('the showcase shows every shared component', async () => {
  const { page, close } = await open('/showcase');
  for (const tag of [
    'tb-button',
    'tb-field',
    'tb-chips',
    'tb-stat-tiles',
    'tb-bar-chart',
    'tb-list-row',
    'tb-empty',
  ]) {
    assert.ok((await page.locator(tag).count()) > 0, tag);
  }
  await page.getByRole('button', { name: 'Відкрити вікно' }).click();
  await page.getByRole('dialog').waitFor();
  await page.keyboard.press('Escape');
  await page.setViewportSize({
    width: 412,
    height: await page.evaluate(() => document.documentElement.scrollHeight),
  });
  await page.screenshot({ path: path.join(SHOTS, 'showcase-uk-light.png') });
  await close();
});

test('trips: add a trip with a stop, mark it paid, the sums follow', async () => {
  const { page, errors, close } = await open('/trips');
  await eventually(async () => assert.equal(await page.locator('tb-list-row').count(), 2));
  await page.fill('[data-f=from]', 'Linz, AT');
  await page.fill('[data-f=to]', 'München, DE');
  await page.getByRole('button', { name: '+ Проміжна точка (напр. завантаження)' }).click();
  await page.getByText('↳ Проміжна точка 1').waitFor();
  await page.fill('[data-f=price]', '420');
  await page.fill('[data-f=km]', '236');
  await page.getByRole('button', { name: '+ Додати в журнал' }).click();
  await page.getByText('Додано в журнал ✓').waitFor();
  await eventually(async () => assert.equal(await page.locator('tb-list-row').count(), 3));
  assert.match(await page.locator('tb-list-row').first().innerText(), /Linz → München/);
  await page.locator('tb-list-row').first().getByRole('button', { name: 'не оплачено' }).click();
  await eventually(async () =>
    assert.match(await page.locator('tb-list-row').first().innerText(), /✓ оплачено/),
  );
  assert.deepEqual(errors, []);
  await close();
});

test('status: switch to busy, answer extra load, mark a day, save', async () => {
  const { page, errors, close } = await open('/status');
  await page.getByRole('radio', { name: '🔴 Зайнятий' }).click();
  await page.getByRole('button', { name: '❌ Без догрузки' }).click();
  await page.getByText('Доступність на 30 днів').click();
  await page.locator('.dc').nth(2).click();
  await page.getByRole('button', { name: 'Зберегти й оновити для логістів' }).click();
  await page.getByText(/Збережено ✓/).waitFor();
  assert.match(await page.locator('.ctext').inputValue(), /On the road/);
  assert.deepEqual(errors, []);
  await close();
});

test('trips: a new logist from the dropdown goes into the trip and the list', async () => {
  const { page, errors, close } = await open('/trips');
  const last = page.locator('tb-select-host [role=option]').last();
  await page.locator('.client select').click();
  await last.click();
  await page.locator('[data-f=newLogist]').fill('Alfa Sped');
  if (process.env['SHOT']) await page.screenshot({ path: process.env['SHOT'] });
  await page.locator('tb-logist-add button').click();
  await eventually(async () =>
    assert.equal(await page.locator('[data-f=client]').inputValue(), 'Alfa Sped'),
  );
  await page.locator('.client select').click();
  await page.locator('tb-select-host [role=option]', { hasText: 'Alfa Sped' }).waitFor();
  assert.deepEqual(errors, []);
  await close();
});
