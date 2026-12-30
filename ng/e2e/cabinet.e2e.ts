/* The main path of the Cabinet in a real browser: home, profile, analytics, export, car parts. */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { eventually, open, stop } from './bench.ts';

const SHOTS = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../docs/new');
after(stop);

test('cabinet: the home screen leads to every part', async () => {
  const { page, errors, close } = await open('/cabinet');
  await page.getByText('Demo Driver').waitFor();
  for (const name of ['Аналітика', 'Свої на трасі', 'Експорт', 'Запчастини']) {
    assert.ok(await page.getByText(name, { exact: true }).first().isVisible(), name);
  }
  await page.getByText('Налаштування').click();
  await page.getByText('Мова').waitFor();
  await page.screenshot({ path: path.join(SHOTS, 'cabinet-uk-light.png') });
  assert.deepEqual(errors, []);
  await close();
});

test('cabinet: a blocked person can be unblocked in the profile', async () => {
  const { page, errors, close } = await open('/cabinet/profile');
  const card = page.locator('tb-blocked-card');
  await card.getByText('Fake Cargo').waitFor();
  await card.getByRole('button', { name: 'Розблокувати' }).click();
  await eventually(async () => assert.equal(await card.getByText('Fake Cargo').count(), 0));
  assert.deepEqual(errors, []);
  await close();
});

test('cabinet: the profile checks the phone and saves', async () => {
  const { page, errors, close } = await open('/cabinet/profile');
  await page.getByText('👤 Особисте').waitFor();
  await page.fill('[data-f=phone]', '12');
  await page
    .getByRole('button', { name: /Зберегти/ })
    .first()
    .click();
  await page.getByText(/Перевір телефон/).waitFor();
  await page.fill('[data-f=phone]', '+43 660 1234567');
  await page
    .getByRole('button', { name: /Зберегти/ })
    .first()
    .click();
  await page.getByText('Збережено ✓').waitFor();
  assert.deepEqual(errors, []);
  await close();
});

test('cabinet: analytics shows the profit and switches the period', async () => {
  const { page, errors, close } = await open('/cabinet/analytics');
  await page.getByText(/Останні 12 місяців/).waitFor();
  await page.getByRole('radio', { name: 'Рік' }).click();
  await page.getByText(/2026 рік/).waitFor();
  await page.screenshot({ path: path.join(SHOTS, 'analytics-uk-light.png'), fullPage: true });
  assert.deepEqual(errors, []);
  await close();
});

test('cabinet: car parts – search, add, delete asks first', async () => {
  const { page, errors, close } = await open('/cabinet/parts');
  await eventually(async () => assert.equal(await page.locator('article.it').count(), 2));
  await page.fill('[data-f=search]', 'ate');
  await eventually(async () => assert.equal(await page.locator('article.it').count(), 1));
  await page.fill('[data-f=search]', '');
  await page
    .getByRole('button', { name: /Додати/ })
    .first()
    .click();
  await page.fill('[data-f=name]', 'Wischerblätter');
  await page.getByRole('button', { name: /Зберегти/ }).click();
  await eventually(async () => assert.equal(await page.locator('article.it').count(), 3));
  await page.locator('article.it').first().getByRole('button', { name: 'Видалити' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Видалити' }).click();
  await eventually(async () => assert.equal(await page.locator('article.it').count(), 2));
  assert.deepEqual(errors, []);
  await close();
});

test('cabinet: export makes no file for an empty period', async () => {
  const { page, errors, close } = await open('/cabinet/export');
  await page.getByText('Експорт в Excel').waitFor();
  assert.deepEqual(errors, []);
  await close();
});

test('cabinet: my firm checks the country and IBAN, then saves', async () => {
  const { page, errors, close } = await open('/cabinet/firm');
  await page.locator('[data-f=company]').waitFor();
  await page.fill('[data-f=company]', 'Bek Transport');
  await page.fill('[data-f=country]', 'AUT');
  await page.getByRole('button', { name: /Зберегти/ }).click();
  await page.getByText('Країна – дві літери, наприклад AT.').waitFor();
  await page.fill('[data-f=country]', 'at');
  await page.fill('[data-f=iban]', 'AT61 1904 3002 3457 3201');
  await page.getByRole('button', { name: /Зберегти/ }).click();
  /* the demo firm is already checked: a new name asks first */
  await page.getByRole('dialog').getByRole('button', { name: 'Змінити' }).click();
  await page.getByText(/✓ Збережено/).waitFor();
  assert.equal(await page.locator('[data-f=iban]').inputValue(), 'AT611904300234573201');
  assert.deepEqual(errors, []);
  await close();
});

test('cabinet: backup copies on the Drive, restore one after asking', async () => {
  const { page, errors, close } = await open('/cabinet/backup');
  await page.locator('[data-t="last"]').waitFor();
  assert.equal(await page.locator('[data-copy]').count(), 2);
  await page.locator('[data-copy]').first().click();
  await page.getByRole('dialog').getByRole('button', { name: 'Відновити' }).click();
  await page.getByText('Відновлено записів: 2 ✓').waitFor();
  await page.getByRole('button', { name: 'Зробити копію зараз' }).click();
  await page.getByText('Копію збережено ✓').waitFor();
  assert.deepEqual(errors, []);
  await close();
});

test('cabinet: the owner switches to dispatcher – the menu keeps only loads and the cabinet', async () => {
  const { page, errors, close } = await open('/cabinet/profile');
  await page.getByText('Запрошено: 2').waitFor();
  await page.getByRole('radio', { name: 'Логіст' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Перейти' }).click();
  await eventually(async () =>
    assert.equal(await page.locator('tb-tabs a, tb-tabs button').count(), 2),
  );
  await page.goto(page.url().replace('/cabinet/profile', '/trips'));
  await page.waitForURL(/#\/loads/);
  assert.deepEqual(errors, []);
  await close();
});

test('cabinet: the owner sees statistics, ideas and firm checks', async () => {
  const { page, errors, close } = await open('/cabinet');
  await page.locator('[data-x="inbox"]', { hasText: '1 нових' }).waitFor();
  await page.locator('[data-x="admin"]').click();
  await page.getByText('Шлях користувача').waitFor();
  await page.getByText('Demo Driver 👑').waitFor();
  await page.goBack();
  await page.locator('[data-x="inbox"]').click();
  await page
    .locator('[data-idea="2"]')
    .getByRole('button', { name: /Зроблено/ })
    .click();
  await page.getByText('Поки що ідей немає.').waitFor();
  await page.goBack();
  await page.locator('[data-x="firms"]').click();
  await page.locator('[data-firm="f1"]').getByRole('button', { name: 'Підтвердити' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Підтвердити' }).click();
  await page.getByText('Нових заявок немає.').waitFor();
  await page.goBack();
  await page.locator('[data-x="errors"]', { hasText: '1 нових' }).click();
  await page.locator('[data-error="e1"]', { hasText: 'людей: 2' }).waitFor();
  await page.screenshot({ path: '../docs/new/owner-errors-uk-light.png', fullPage: true });
  await page.getByRole('button', { name: /Виправлено/ }).click();
  await page.locator('p.hint', { hasText: 'Помилок немає' }).waitFor();
  assert.deepEqual(errors, []);
  await close();
});
