/* The logists' page (public status link) in a real browser: the status, the days, the van, a load offer by WhatsApp. */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { eventually, open, stop } from './bench.ts';

const SHOTS = path.resolve(path.dirname(new URL(import.meta.url).pathname), '../../docs/new');
after(stop);

test('view: the status as logists see it, and an offer that opens in WhatsApp', async () => {
  const { page, errors, close } = await open('/view?u=demo');
  await page.locator('tb-view-hero .big', { hasText: 'Wien, AT' }).waitFor();
  assert.equal(await page.locator('tb-view-days .dc').count(), 14);
  await page.getByText('Fiat Doblò Maxi').waitFor();
  assert.equal(await page.locator('tb-tabs').count(), 0);
  const send = page.locator('tb-view-offer a.wa');
  await send.click();
  await page.locator('tb-view-offer [role=alert]').waitFor();
  await page.locator('tb-view-offer input[data-f=from]').fill('Linz, AT');
  await page.locator('tb-view-offer input[data-f=to]').fill('Graz, AT');
  await page.locator('tb-view-offer input[data-o=weight]').fill('400');
  const href = (await send.getAttribute('href')) ?? '';
  assert.match(
    decodeURIComponent(href),
    /^https:\/\/wa\.me\/43600000000\?text=Ladungsangebot\nVon: Linz, AT\nNach: Graz, AT\nGewicht: 400 kg$/,
  );
  await page.screenshot({ path: path.join(SHOTS, 'view-uk-light.png'), fullPage: true });
  assert.deepEqual(errors, []);
  await close();
});

test('view: a link without a code says it does not work', async () => {
  const { page, errors, close } = await open('/view');
  await page.locator('.gone', { hasText: /Посилання не працює/ }).waitFor();
  assert.deepEqual(errors, []);
  await close();
});

test('reset: a new password from the e-mail link, then into the app', async () => {
  const { page, errors, close } = await open('/login');
  await page.evaluate(() =>
    sessionStorage.setItem('tb_mail_link', '#access_token=a&refresh_token=r&type=recovery'),
  );
  await page.goto(page.url().replace(/#.*$/, '#/reset'));
  const boxes = page.locator('input[type=password]');
  await boxes.first().waitFor();
  await boxes.nth(0).fill('123456');
  await boxes.nth(1).fill('654321');
  await page.getByRole('button', { name: 'Зберегти пароль' }).click();
  await page.getByText('Паролі не збігаються.').waitFor();
  await boxes.nth(1).fill('123456');
  await page.getByRole('button', { name: 'Зберегти пароль' }).click();
  await page.getByText('Пароль змінено ✓').waitFor();
  assert.deepEqual(errors, []);
  await close();
});

test('view: a change of the driver shows at once, marked until «seen»', async () => {
  const { page, errors, close } = await open('/view?u=demo');
  await page.locator('tb-view-hero .big', { hasText: 'Wien, AT' }).waitFor();
  assert.equal(await page.locator('.chg').count(), 0);
  await page.evaluate(() => {
    localStorage.setItem('tb_demo_status', JSON.stringify({ currentLocation: 'Zaragoza, ES' }));
    window.dispatchEvent(new Event('tb-demo-ping'));
  });
  await page.locator('tb-view-hero[data-fresh] .big', { hasText: 'Zaragoza, ES' }).waitFor();
  assert.equal(await page.locator('[data-fresh]').count(), 1);
  assert.match(await page.title(), /Змінено/);
  await page.screenshot({ path: path.join(SHOTS, 'view-changed-uk-light.png') });
  await page.reload();
  await page.getByRole('button', { name: /Бачу/ }).click();
  await eventually(async () => assert.equal(await page.locator('[data-fresh]').count(), 0));
  await page.reload();
  await page.locator('tb-view-hero .big', { hasText: 'Zaragoza, ES' }).waitFor();
  assert.equal(await page.locator('.chg').count(), 0);
  assert.deepEqual(errors, []);
  await close();
});
