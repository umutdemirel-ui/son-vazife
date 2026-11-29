// Responsive notebook map smoke test at phone, tablet, and desktop widths.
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
  for (const viewport of [{ width: 390, height: 844 }, { width: 768, height: 1024 }, { width: 1440, height: 900 }]) {
    const page = await browser.newPage({ viewport }), errors = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.route('**/src/game/engine.ts*', async route => {
      const response = await route.fetch(), source = await response.text();
      assert.ok(source.includes('this.startLoop();'));
      await route.fulfill({ response, body: source.replace('this.startLoop();', 'this.startLoop(); this.requestPointerLockSafe = () => {};') });
    });
    await page.goto(process.env.VILLAGE_URL || 'http://localhost:3000', { waitUntil: 'networkidle' });
    await page.getByRole('button', { name: 'KÖYE GİR', exact: true }).click();
    await page.getByRole('button', { name: 'Duraklat' }).waitFor({ timeout: 120000 });
    const notebook = page.getByRole('button', { name: /Defter ve harita/ });
    const hit = await notebook.evaluate(button => {
      const r = button.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2;
      const top = document.elementFromPoint(x, y);
      return { button: [r.x, r.y, r.width, r.height], hit: top?.tagName, inside: Boolean(top && button.contains(top)),
        parentPointer: getComputedStyle(button.parentElement).pointerEvents };
    });
    assert.ok(hit.inside, `Notebook dock is blocked by ${hit.hit} at ${viewport.width}px: ${JSON.stringify(hit)}`);
    await notebook.click();
    await page.getByRole('button', { name: 'Köy Haritası', exact: true }).click();
    if (viewport.width === 390) await page.screenshot({ path: join(tmpdir(), 'son-vazife-map-phone.png') });
    const layout = await page.evaluate(() => {
      const map = document.querySelector('figure svg');
      if (!map) throw Error('Map SVG is missing');
      const r = map.getBoundingClientRect();
      return { viewport: innerWidth, page: document.documentElement.scrollWidth, mapWidth: r.width, mapLeft: r.left, mapRight: r.right };
    });
    assert.ok(layout.mapWidth > 250, `Map too narrow at ${viewport.width}px: ${JSON.stringify(layout)}`);
    assert.ok(layout.page <= viewport.width, `Horizontal page overflow at ${viewport.width}px: ${JSON.stringify(layout)}`);
    assert.deepEqual(errors, [], `Browser errors at ${viewport.width}px`);
    await page.close();
    console.log(`Map layout OK at ${viewport.width}×${viewport.height}: ${Math.round(layout.mapWidth)}px wide, no horizontal page overflow.`);
  }
} finally {
  await browser.close();
}
