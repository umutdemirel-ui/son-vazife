// Inspect the loaded first-person scene on desktop and phone-sized viewports.
import assert from 'node:assert/strict';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const browser = await chromium.launch({
  executablePath: process.env.BROWSER,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } }), errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.route('**/src/game/engine.ts*', async route => {
    const response = await route.fetch(), source = await response.text();
    assert.ok(source.includes('this.startLoop();'));
    await route.fulfill({ response, body: source.replace('this.startLoop();', 'this.startLoop(); window.fixture = this; this.requestPointerLockSafe = () => {};') });
  });
  await page.goto(process.env.VILLAGE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' });
  await page.getByRole('button', { name: 'KÖYE GİR', exact: true }).click();
  await page.getByRole('button', { name: 'Duraklat' }).waitFor({ timeout: 120000 });
  await page.waitForFunction(() => window.fixture?.assetsReady, { timeout: 120000 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(tmpdir(), 'son-vazife-scene-desktop.png') });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.waitForTimeout(500);
  await page.screenshot({ path: join(tmpdir(), 'son-vazife-scene-phone.png') });
  assert.deepEqual(errors, []);
  console.log('Loaded scene rendered at 1440×900 and 390×844 with no browser errors.');
} finally {
  await browser.close();
}
