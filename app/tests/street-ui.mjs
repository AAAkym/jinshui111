// After npm run build, run node tests/street-ui.mjs against the standalone HTML.
// Override STREET_URL, CHROME_PATH, or STREET_OUTPUT to test another build or browser.
import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const url = new URL(process.env.STREET_URL || new URL('../dist/index.html', import.meta.url));
url.hash = 'street/all';
const output = process.env.STREET_OUTPUT || '/tmp/jinshop-check';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.CHROME_PATH || chromium.executablePath(),
  args: ['--enable-unsafe-swiftshader'],
});
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, locale: 'zh-CN' });
const errors = [];
page.on('pageerror', e => errors.push(String(e)));
page.setDefaultTimeout(60_000);
const button = (name, scope = page) => scope.getByRole('button', { name, exact: true });
const dialog = page.getByRole('dialog');
const stage = page.getByRole('region', { name: '四区街景' });
async function shot(name) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  await page.screenshot({ path: join(output, 'street-' + name + '.png') });
  console.log('Captured ' + name);
}
async function checkPins() {
  const grid = page.getByRole('group', { name: '三维地图选店' });
  await grid.waitFor();
  const pins = grid.getByRole('button');
  assert.equal(await pins.count(), 21);
  assert.deepEqual(await pins.evaluateAll(elements => elements.filter(el => {
    const r = el.getBoundingClientRect();
    return document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) !== el;
  }).map(el => el.title)), [], 'All map pins must be clickable');
}
async function expectShop(name) {
  await stage.getByRole('heading', { name, exact: true }).waitFor();
  assert.equal(await stage.locator('[role="group"] button').count(), 5);
}

try {
  await page.goto(url.href, { waitUntil: 'load' });
  await button('查看猫的天空之城').waitFor();
  await shot('aerial');
  await checkPins();
  await button('查看Manner Coffee').click();
  await expectShop('Manner Coffee');
  assert.match(await stage.innerText(), /模拟等位 19 分钟/);
  const suggestion = stage.getByRole('button', { name: /换到AZAZ咖啡/ });
  assert.match(await suggestion.innerText(), /约省 12 分钟/);
  await shot('diversion');
  await suggestion.click();
  await expectShop('AZAZ咖啡');
  assert.equal(await stage.getByRole('button', { name: /换到/ }).count(), 0);
  await button('崇山区').click();
  await expectShop('猫的天空之城');
  await shot('book');
  await button('实拍对照').click();
  assert.equal(await dialog.locator('img').evaluate(el => el.naturalWidth), 2000);
  await page.keyboard.press('Escape');
  await button('俯瞰选店').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await shot('mobile-aerial');
  await checkPins();
  await button('查看童年大风车').click();
  await expectShop('童年大风车');
  await shot('childhood');
  await button('导览牌').click();
  assert.equal(await dialog.locator('svg [role="button"]').count(), 20);
  await button('AURA悦尚壳膜社', dialog).click();
  await expectShop('AURA悦尚壳膜社');
  await button('切换夜景').click();
  await button('切换日景').waitFor();
  await shot('aura-night');
  await button('实拍补录').click();
  await stage.getByRole('heading', { name: '酷拼工坊' }).waitFor();
  assert.match(await stage.innerText(), /铺位待确认/);
  await button('回到全景').click();
  await stage.waitFor({ state: 'hidden' });
  await page.getByRole('heading', { name: '烟囱之下·动线新生' }).waitFor();
  assert.deepEqual(errors, []);
  console.log('3D street-view checks passed');
} finally {
  await browser.close();
}
