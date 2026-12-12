// Run against a disposable demo database. This test publishes and withdraws
// two offers, so the merchant ledger will retain two inactive records.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';

import { join } from 'node:path';
import { chromium } from 'playwright-core';

const base = process.env.BASE_URL || 'http://127.0.0.1:17529';
const executablePath =
  process.env.CHROME_PATH || chromium.executablePath();
const output = '/tmp/jinshop-check';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ executablePath });
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, locale: 'zh-CN' });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.setDefaultTimeout(8000);

const button = (name, scope = page) => scope.getByRole('button', { name, exact: true });
const dialog = page.getByRole('dialog');
const screen = (name) => page.screenshot({ path: join(output, 'merchant-' + name + '.png') });
const totals = () => page.locator('.stats article strong').allTextContents();
const dataLine = () => page.locator('.plot-lines path').last().getAttribute('d');
const latest = page.locator('.record[data-offer]').first();

async function layout(width, height) {
  await page.setViewportSize({ width, height });
  await page.evaluate(() => document.fonts.ready);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  assert.ok(overflow <= 1, 'Horizontal overflow at ' + width + ' px');
}

async function publish(kind) {
  await button('发布福利').click();
  const fields = dialog.locator('.fields input');
  const submit = button('确认发布', dialog);
  await button(kind, dialog).click();
  await fields.nth(0).fill('0');
  await fields.nth(1).fill(kind === '折扣券' ? '10' : '5');
  assert.ok(await submit.isDisabled(), 'Reject unavailable discount or missing threshold');
  await dialog.getByRole('alert').waitFor();
  if (kind === '折扣券') {
    await fields.nth(1).fill('9.1');
  } else {
    await fields.nth(0).fill('5');
    assert.ok(await submit.isDisabled(), 'Reject full reimbursement');
    await fields.nth(0).fill('35');
    await fields.nth(1).fill('7');
  }
  await fields.nth(2).fill('0');
  assert.ok(await submit.isDisabled(), 'Reject zero quantity');
  await fields.nth(2).fill(kind === '折扣券' ? '24' : '36');
  assert.ok(await submit.isEnabled());
  await dialog.locator('.estimate').waitFor();
  if (kind === '满减券') await screen('offer');
  const [response] = await Promise.all([
    page.waitForResponse((res) => res.url().endsWith('/api/publish') && res.request().method() === 'POST'),
    submit.click(),
  ]);
  assert.ok(response.ok());
  const { id: offerId } = await response.json();
  assert.ok(offerId);
  await dialog.waitFor({ state: 'hidden' });
  await page.locator('.toast').filter({ hasText: '已发布' }).waitFor();
  await button('关闭通知').click();
  const created = page.locator('.record[data-offer="' + offerId + '"]');
  const title = await created.locator('.voucher strong').textContent();
  assert.ok(kind === '折扣券' ? /9\.1|91折/.test(title) : /35.*7/.test(title), title);
  return offerId;
}

async function stop(id) {
  const record = page.locator('.record[data-offer="' + id + '"]');
  await button('下架', record).click();
  await button('确认下架', dialog).click();
  await dialog.waitFor({ state: 'hidden' });
  await record.locator('.status').filter({ hasText: '已下架' }).waitFor();
  assert.equal(await button('分享领券链接', record).count(), 0);
  await button('关闭通知').click();
}

try {
  await page.goto(new URL('/merchant.html', base).href, { waitUntil: 'domcontentloaded' });
  await page.locator('.stats').waitFor();
  await page.locator('.offline').waitFor({ state: 'hidden' });
  await latest.waitFor();
  assert.match(await page.locator('.pick').innerText(), /猫的天空/);
  await layout(1440, 1000);
  await screen('desktop');
  await layout(390, 844);
  await screen('mobile');
  for (const width of [320, 360, 430, 768, 801, 1024, 1280]) await layout(width, 900);
  await layout(390, 844);
  const revenue = await dataLine();
  await button('客流').click();
  const flow = await dataLine();
  assert.notEqual(revenue, flow, 'Hourly graph switches series');
  const slider = page.getByRole('slider');
  await slider.focus();
  await slider.press('ArrowLeft');
  await page.locator('.chart-tip').filter({ hasText: '较上小时' }).waitFor();
  await slider.press('Escape');
  await button('查看推演口径').click();
  await dialog.locator('.rules').waitFor();
  await button('关闭', dialog).click();

  await page.locator('.pick').click();
  assert.equal(await dialog.locator('.shop-list button').count(), 21);
  await button('顺河区', dialog).click();
  assert.equal(await dialog.locator('.shop-list button').count(), 5);
  await dialog.getByRole('searchbox').fill('aura');
  await dialog.locator('.shop-list button').click();
  assert.equal(new URL(page.url()).searchParams.get('shop'), 'aura');
  const start = await totals();
  const original = await dataLine();
  const discount = await publish('折扣券');
  const changed = await totals();
  assert.notEqual(changed[1], start[1], 'Visits respond to issue');
  assert.notEqual(changed[0], start[0], 'Turnover responds to issue');
  assert.notEqual(await dataLine(), original, 'Revenue curve changes');
  await button('分享领券链接', page.locator('.record[data-offer="' + discount + '"]')).click();
  const link = new URL(await dialog.getByRole('textbox').inputValue());
  assert.equal(link.pathname, '/visitor.html');
  assert.equal(link.searchParams.get('offer'), discount);
  await button('关闭', dialog).click();
  const fixed = await publish('满减券');
  assert.notEqual(fixed, discount);
  const comparison = page.getByRole('combobox', { name: '对比活动' });
  const reference = page.locator('.plot-lines path').nth(1);
  const all = await reference.getAttribute('d');
  await comparison.selectOption(fixed);
  assert.notEqual(await reference.getAttribute('d'), all, 'Single-campaign baseline');
  await page.locator('.legend').filter({ hasText: '不含此券' }).waitFor();
  await button('福利活动').click();
  await button('上架中').click();
  await screen('activities');
  await button('全部').click();
  await layout(1366, 950);
  await stop(fixed);
  await stop(discount);
  await button('经营概览').click();
  assert.deepEqual((await totals()).slice(0, 3), start.slice(0, 3), 'Restore pre-test estimates');
  assert.equal(await dataLine(), original);
  await button('核销券码').click();
  const code = page.getByRole('textbox', { name: '6 位核销码' });
  await code.fill('1234a5');
  assert.equal(await code.inputValue(), '12345');
  assert.ok(await button('确认核销').isDisabled());
  await code.fill('012345');
  assert.ok(await button('确认核销').isEnabled());
  assert.deepEqual(errors, []);
  console.log('Merchant UI passed', { start, changed, output });
} catch (error) {
  await screen('failure').catch(() => {});
  if (errors.length) console.error(errors);
  throw error;
} finally {
  await browser.close();
}
