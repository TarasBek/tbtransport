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
  if (process.env['SHOT']) await page.screenshot({ path: process.env['SHOT'] + 'logist.png' });
  await page.locator('tb-logist-add button').click();
  await eventually(async () =>
    assert.equal(await page.locator('[data-f=client]').inputValue(), 'Alfa Sped'),
  );
  await page.locator('.client select').click();
  await page.locator('tb-select-host [role=option]', { hasText: 'Alfa Sped' }).waitFor();
  assert.deepEqual(errors, []);
  await close();
});

test('trips: an invoice from two trips, saved, changed, as PDF', async () => {
  const { page, errors, close } = await open('/cabinet/firm');
  const go = (r: string): Promise<void> => page.evaluate((h) => void (location.hash = h), r);
  await page.getByLabel('IBAN').fill('AT611904300234573201');
  await page.getByLabel('Банк', { exact: true }).fill('Erste Bank');
  await page.getByRole('button', { name: 'Зберегти' }).click();
  await page
    .locator('tb-toast-host')
    .getByText(/Збережено/)
    .waitFor();
  await go('/trips');
  const bill = page.locator('[data-id=t1]').getByRole('button', { name: 'Рахунок' });
  await bill.click();
  await page.locator('.total').waitFor();
  assert.match(await page.locator('.total').innerText(), /420,00\s€\s*нетто/);
  assert.equal(await page.locator('.trips input').count(), 1, 'a paid trip is not offered');
  await page.locator('.veil').click({ position: { x: 5, y: 5 } });
  await page.locator('[data-id=t2] .paid').click();
  await page.getByRole('button', { name: 'Мої логісти' }).first().click();
  await page.locator('tb-logists-sheet .name', { hasText: 'Gamma Transport' }).click();
  await page.fill('[data-f=bill-company]', 'GAMMA TRANS');
  await page.fill('[data-f=bill-vat]', 'PL7981487524');
  await page.fill('[data-f=bill-email]', 'faktury@gamma.pl');
  await page.locator('[data-f=bill-phone]').click();
  if (process.env['SHOT']) await page.screenshot({ path: process.env['SHOT'] + 'details.png' });
  await page.locator('tb-logists-sheet').getByRole('button', { name: 'Зберегти' }).click();
  await page.locator('tb-logists-sheet .name', { hasText: 'PL7981487524' }).waitFor();
  if (process.env['SHOT']) await page.screenshot({ path: process.env['SHOT'] + 'names.png' });
  await page.locator('tb-logists-sheet .veil').click({ position: { x: 5, y: 5 } });
  await bill.click();
  await page.fill('[data-f=billNo]', 'RE-2026-007');
  assert.equal(await page.locator('[data-f=bill-company]').inputValue(), 'GAMMA TRANS');
  await page.fill('[data-f=bill-company]', 'GAMMA TRANS & SPEDITION SP. Z O.O.');
  await page.fill('[data-f=bill-vat]', 'PL 798 148 75 24');
  await page.fill('[data-f=bill-addr]', 'Wincentego Witosa 24');
  await page.fill('[data-f=bill-zip]', '67-200');
  await page.fill('[data-f=bill-city]', 'Głogów');
  await page.locator('.trips input').nth(1).check();
  assert.equal(await page.locator('[data-f=bill-country]').inputValue(), 'PL');
  await page.locator('[data-f=billQuick]').check();
  assert.equal(await page.locator('[data-f=billOff]').inputValue(), '5');
  if (process.env['SHOT']) await page.screenshot({ path: process.env['SHOT'] + 'form.png' });
  await page.getByRole('button', { name: 'Створити рахунок' }).click();
  await page.getByText('Leistungszeitraum').waitFor();
  await page.getByText('7 Tage nach Erhalt der Dokumente').waitFor();
  assert.match(
    await page.locator('tb-bill-view').innerText(),
    /Internationale Güterbeförderung\s+570,00 €/,
  );
  if (process.env['SHOT']) await page.screenshot({ path: process.env['SHOT'] + 'view.png' });
  const [file] = await Promise.all([
    page.waitForEvent('download'),
    page.getByRole('button', { name: 'PDF' }).click(),
  ]);
  assert.equal(file.suggestedFilename(), 'Rechnung RE-2026-007.pdf');
  if (process.env['SHOT']) await file.saveAs(process.env['SHOT'] + 'bill.pdf');

  await page.getByRole('button', { name: 'Редагувати' }).last().click();
  await page.locator('.trips input').nth(1).uncheck();
  await page.getByRole('button', { name: 'Створити рахунок' }).click();
  await page.getByText('Leistungsdatum').waitFor();
  await page.locator('tb-doc-viewer .x').click();
  await page.locator('[data-id=t1]').getByText('RE-2026-007').waitFor();
  const due = page.locator('[data-id=t1] .due');
  await due.click();
  await page.fill('[data-f=trackNum]', '1234567890');
  await page.getByRole('button', { name: 'Стежити' }).click();
  await page.getByText('В дорозі', { exact: true }).waitFor();
  if (process.env['SHOT']) await page.screenshot({ path: process.env['SHOT'] + 'track.png' });
  await page.locator('tb-docs-got .veil').click({ position: { x: 5, y: 5 } });
  await eventually(async () => assert.match(await due.innerText(), /доки в дорозі/));
  await due.click();
  await page.fill('[data-f=gotDay]', '2026-12-01');
  await page.locator('tb-docs-got').getByRole('button', { name: 'Зберегти' }).click();
  await eventually(async () => assert.match(await due.innerText(), /прострочено з 08\.12/));
  const box = await page.locator('[data-id=t1] .paid').boundingBox();
  assert.ok(box && box.x > 16, 'all buttons of a trip stay on its card');
  if (process.env['SHOT']) {
    await due.scrollIntoViewIfNeeded();
    await page.screenshot({ path: process.env['SHOT'] + 'due.png' });
  }
  await page.locator('[data-id=t2]').getByRole('button', { name: 'Рахунок' }).click();
  await eventually(async () =>
    assert.equal(await page.locator('[data-f=billNo]').inputValue(), 'RE-2026-008'),
  );
  await page.locator('[data-f=billSaved]').click();
  await page.locator('tb-select-host [role=option]').first().click();
  await page.locator('[data-f=billQuick]:checked').waitFor(); /* kept for the client */
  await page.locator('tb-trip-bill .veil').click({ position: { x: 5, y: 5 } });
  await page.locator('[data-id=t1]').getByRole('button', { name: 'RE-2026-007' }).click();
  await page.getByRole('button', { name: 'Видалити рахунок' }).click();
  if (process.env['SHOT']) await page.screenshot({ path: process.env['SHOT'] + 'del.png' });
  await page.locator('tb-dialog-host').getByRole('button', { name: 'Видалити' }).click();
  await bill.click();
  await eventually(async () =>
    assert.equal(await page.locator('[data-f=billNo]').inputValue(), 'RE-2026-007'),
  );
  assert.deepEqual(errors, []);
  await close();
});
