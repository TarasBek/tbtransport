/* The main path of the road planner in a real browser: places, route, avoid a vignette, Google links, save and open. */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import type { Page } from 'playwright-core';
import { eventually, open, stop } from './bench.ts';

const SHOTS = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../docs/new');
after(stop);

async function place(page: Page, field: string, text: string): Promise<void> {
  const box = page.locator(`input[data-f="${field}"]`);
  await box.fill(text);
  await page.locator('tb-pl-place li', { hasText: text }).first().dispatchEvent('pointerdown');
  await eventually(async () => assert.match(await box.inputValue(), new RegExp(text)));
}
async function route(page: Page): Promise<void> {
  await place(page, 'from', 'Wien');
  await place(page, 'to', 'Lyon');
  await page.locator('select[data-f="mode"]').selectOption('fast');
  await page.getByRole('button', { name: 'Порахувати' }).click();
  await page.locator('tb-pl-route .eumap').waitFor();
}

test('planner: route Wien → Lyon with vignettes and tolls, avoid Austria, Google parts', async () => {
  const { page, errors, close } = await open('/planner');
  await route(page);
  await page.locator('[data-t="note"]', { hasText: 'Найшвидший' }).waitFor();
  const ids = await page
    .locator('tb-pl-item [data-it]')
    .evaluateAll((els) => els.map((e) => e.getAttribute('data-it')));
  assert.ok(ids.includes('v_AT'), 'Austrian vignette');
  assert.ok(ids.includes('v_CH'), 'Swiss vignette');
  assert.ok(
    ids.some((i) => i?.startsWith('k_FR')),
    'French tolls',
  );
  assert.equal(await page.locator('[data-gm="one"]').count(), 1);
  await page.locator('[data-av="v_AT"]').click();
  await page.locator('[data-it="v_AT"] .det', { hasText: 'Обʼїзд:' }).waitFor();
  await eventually(async () => assert.ok((await page.locator('a[data-gm="a"]').count()) >= 1));
  assert.equal(await page.locator('a[data-gm="whole"]').count(), 1);
  assert.match(await page.locator('tb-pl-diesel').innerText(), /Австрія/);
  await page.screenshot({ path: path.join(SHOTS, 'planner-uk-light.png'), fullPage: true });
  assert.deepEqual(errors, []);
  await close();
});

test('planner: the list of roads – one tap switches the result to another road', async () => {
  const { page, errors, close } = await open('/planner');
  await route(page);
  const rows = page.locator('[data-opt]');
  await rows.nth(1).waitFor();
  assert.equal(await rows.first().getAttribute('aria-pressed'), 'true');
  const tiles = page.locator('tb-pl-route tb-stat-tiles');
  const before = await tiles.innerText();
  await rows.nth(1).click();
  await eventually(async () => assert.notEqual(await tiles.innerText(), before));
  assert.equal(await rows.nth(1).getAttribute('aria-pressed'), 'true');
  await page
    .locator('tb-pl-route')
    .screenshot({ path: path.join(SHOTS, 'planner-options-uk-light.png') });
  assert.deepEqual(errors, []);
  await close();
});

test('planner: the Mapy.com road – chosen, saved as places only, calculated again when opened', async () => {
  const { page, errors, close } = await open('/planner');
  await route(page);
  const row = page.locator('[data-opt]', { hasText: 'Mapy.com' });
  await row.click();
  await eventually(async () => assert.equal(await row.getAttribute('aria-pressed'), 'true'));
  await page
    .locator('tb-pl-route')
    .screenshot({ path: path.join(SHOTS, 'planner-options-uk-light.png') });
  await page.locator('[data-sv="start"]').click();
  await page.locator('input[data-f="svname"]').fill('Mapy route');
  await page.locator('[data-sv="ok"]').click();
  await page.getByText('Збережено ✓').waitFor();
  const saved = page.locator('[data-svo]', { hasText: 'Mapy route' });
  assert.match(await saved.innerText(), /Mapy\.com ·/);
  await saved.click();
  await page.locator('tb-pl-savebar', { hasText: 'Збережено як «Mapy route»' }).waitFor();
  await page.locator('tb-pl-route .eumap').waitFor();
  await close();
  assert.deepEqual(
    errors.filter((e) => !/api\.mapy\.com|ERR_|Failed to load/.test(e)),
    [],
  );
});

test('planner: save a route, open it again without calculating, delete it', async () => {
  const { page, errors, close } = await open('/planner');
  await route(page);
  await page.locator('[data-sv="start"]').click();
  await page.locator('input[data-f="svname"]').fill('Test route');
  await page.locator('[data-sv="ok"]').click();
  await page.getByText('Збережено ✓').waitFor();
  await page.locator('[data-svo]', { hasText: 'Test route' }).waitFor();
  await page.locator('[data-av="v_AT"]').click();
  await page.locator('[data-sv="upd"]').waitFor();
  await page.locator('[data-svo]', { hasText: 'Test route' }).click();
  await page.locator('tb-pl-savebar', { hasText: 'Збережено як «Test route»' }).waitFor();
  await page.locator('[data-svdel]').first().click();
  await page.locator('[data-svd]').click();
  await page.getByText('Поки порожньо.').waitFor();
  assert.deepEqual(errors, []);
  await close();
});

test('planner: last places come back, settings change the diesel, English and dark theme', async () => {
  const from = JSON.stringify({ label: 'Milano, IT', g: [45.46, 9.19], cc: 'IT' });
  const to = JSON.stringify({ label: 'Budapest, HU', g: [47.5, 19.04], cc: 'HU' });
  const { page, errors, close } = await open('/planner', {
    lang: 'en',
    theme: 'dark',
    store: { rp_from: from, rp_to: to },
  });
  assert.equal(await page.locator('input[data-f="from"]').inputValue(), 'Milano, IT');
  await page.getByRole('button', { name: 'Calculate' }).click();
  await page.locator('tb-pl-diesel').waitFor();
  const before = await page.locator('tb-pl-diesel h2').innerText();
  await page.locator('tb-pl-settings summary').click();
  await page.locator('input[data-f="l100"]').fill('10');
  await page.locator('input[data-f="l100"]').dispatchEvent('change');
  await eventually(async () =>
    assert.notEqual(await page.locator('tb-pl-diesel h2').innerText(), before),
  );
  await page.screenshot({ path: path.join(SHOTS, 'planner-en-dark.png'), fullPage: true });
  assert.deepEqual(errors, []);
  await close();
});

test('planner: the route opens in the chosen navigation app, the Cabinet keeps the choice', async () => {
  const { page, errors, close } = await open('/planner');
  await route(page);
  const one = page.locator('a[data-gm="one"]');
  assert.match((await one.getAttribute('href')) ?? '', /google\.com\/maps/);
  const choice = page.locator('tb-pl-gm select[data-f="nav"]');
  await choice.selectOption('mapy');
  await page.getByText('Відкрити в Mapy.com').waitFor();
  assert.match((await one.getAttribute('href')) ?? '', /^https:\/\/mapy\.com\/fnc\/v1\/route/);
  await page.locator('[data-av="v_AT"]').click();
  await eventually(async () => assert.ok((await page.locator('a[data-gm="a"]').count()) >= 1));
  await page
    .locator('tb-pl-route')
    .screenshot({ path: path.join(SHOTS, 'planner-nav-uk-light.png') });
  await choice.selectOption('waze');
  await eventually(async () => assert.equal(await page.locator('a[data-gm="whole"]').count(), 0));
  assert.match(
    (await page.locator('a[data-gm="a"]').first().getAttribute('href')) ?? '',
    /^https:\/\/waze\.com\/ul/,
  );
  await page.goto(page.url().replace('/planner', '/cabinet'));
  await page.getByText('Налаштування').click();
  assert.equal(await page.locator('select[data-f="nav"]').inputValue(), 'waze');
  await page.locator('select[data-f="nav"]').selectOption('google');
  await page.reload();
  await page.getByText('Налаштування').click();
  assert.equal(await page.locator('select[data-f="nav"]').inputValue(), 'google');
  assert.deepEqual(errors, []);
  await close();
});

test('planner: a message from a dispatcher – too big, then one that fits, with the answer', async () => {
  const { page, errors, close } = await open('/planner');
  await page.locator('tb-pl-quote summary').first().click();
  const box = page.locator('textarea[data-f=qtext]'),
    go = page.getByRole('button', { name: 'Порахувати вантаж' });
  await box.fill(
    'AT 1100 Wien at 10h00 (2 C/S van required)\nto\nFR69 Lyon\n180x180x80 // 1100 kg',
  );
  await go.click();
  await page.locator('[data-q=no]', { hasText: '1100 кг, а можна 960 кг' }).waitFor();
  await page.locator('[data-q=no]', { hasText: '180 × 180 × 80' }).waitFor();
  await page.locator('[data-q=reply]', { hasText: 'does not fit' }).waitFor();

  await box.fill('IT 20100 Milano tomorrow 08:00\nto\nFR69 Lyon\n2x 120x80x100, 300 kg');
  await go.click();
  await page.locator('[data-q=fits]').waitFor();
  await page.locator('[data-q=left]').waitFor();
  const reply = page.locator('[data-q=reply]');
  assert.match(await reply.innerText(), /LT: \d+ h\nTT: \d+ h\nPrice: \d+ € net/);
  await page.locator('input[data-f=qprice]').fill('777');
  await page.locator('input[data-f=qprice]').blur();
  await eventually(async () => assert.match(await reply.innerText(), /777 €/));
  await page.screenshot({ path: path.join(SHOTS, 'planner-quote-uk-light.png'), fullPage: true });
  await page.getByRole('button', { name: /Точний маршрут/ }).click();
  await page.locator('tb-pl-route .eumap').waitFor();
  assert.deepEqual(errors, []);
  await close();
});

test('planner: the fuel gauge follows the finger and the cheapest station in reach comes first', async () => {
  const { page, errors, close } = await open('/planner');
  await place(page, 'from', 'Milano');
  await place(page, 'to', 'Lyon');
  await page.locator('select[data-f="mode"]').selectOption('fast');
  await page.getByRole('button', { name: 'Порахувати', exact: true }).click();
  const card = page.locator('tb-pl-fuel');
  const gauge = card.locator('[data-f="gauge"]');
  await gauge.scrollIntoViewIfNeeded();
  const b = await gauge.boundingBox();
  assert.ok(b);
  /* from the middle to the left end: F = a full tank of 60 l; then to the red end */
  await page.mouse.move(b.x + b.width * 0.55, b.y + b.height * 0.2);
  await page.mouse.down();
  await page.mouse.move(b.x + b.width * 0.1, b.y + b.height * 0.3);
  await page.mouse.up();
  await card.locator('[data-t="litres"]', { hasText: '60 л' }).waitFor();
  await card.getByRole('button', { name: /Знайти дешевий дизель/ }).click();
  await card.locator('[data-stop].best', { hasText: '1,580 €' }).waitFor();
  await page.mouse.move(b.x + b.width * 0.55, b.y + b.height * 0.2);
  await page.mouse.up();
  await gauge.focus();
  for (let i = 0; i < 22; i++) await page.keyboard.press('ArrowRight');
  await card.locator('[data-t="litres"]', { hasText: '38 л' }).waitFor();
  assert.match(
    (await card.locator('[data-stop] a').first().getAttribute('href')) ?? '',
    /destination=/,
  );
  await card.screenshot({ path: path.join(SHOTS, 'planner-fuel-uk-light.png') });
  for (let i = 0; i < 38; i++) await page.keyboard.press('ArrowRight');
  await card.getByText('Запас ходу надто малий').waitFor();
  assert.deepEqual(errors, []);
  await close();
});
