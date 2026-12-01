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
      await route.fulfill({ response, body: source.replace('this.startLoop();', 'this.startLoop(); window.fixture = this; window.publishHud = this.onHudUpdate.bind(this); this.onHudUpdate = state => { window.lastHudState = state; window.publishHud(state); }; this.requestPointerLockSafe = () => {};') });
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
    const mapSvg = page.locator('figure svg'), fitView = await mapSvg.getAttribute('viewBox');
    const tapSize = await page.getByRole('button', { name: 'Haritayı yakınlaştır', exact: true }).evaluate(button => {
      const r = button.getBoundingClientRect(); return [r.width, r.height];
    });
    assert.ok(tapSize.every(size => size >= 44), `Zoom control is large enough to tap at ${viewport.width}px: ${tapSize}`);
    await page.getByRole('button', { name: 'Haritayı yakınlaştır', exact: true }).click();
    if (viewport.width === 390) await page.screenshot({ path: join(tmpdir(), 'son-vazife-map-phone-zoom.png') });
    assert.notEqual(await mapSvg.getAttribute('viewBox'), fitView, `Zoom-in changes map detail at ${viewport.width}px`);
    assert.equal(await page.locator('figure output').innerText(), '1.5×');
    await page.getByRole('button', { name: 'Tam harita görünümü', exact: true }).click();
    assert.equal(await mapSvg.getAttribute('viewBox'), fitView, `Fit view restores complete map at ${viewport.width}px`);
    const layout = await page.evaluate(async () => {
      const map = document.querySelector('figure svg');
      if (!map) throw Error('Map SVG is missing');
      const r = map.getBoundingClientRect();
      const player = window.lastHudState?.playerMapPos;
      if (!player) throw Error('Player position has not reached the HUD');
      const marker = map.querySelector('g[aria-label="Bulunduğunuz yer"]');
      const arrow = marker?.querySelector('path');
      if (!marker || !arrow) throw Error('Player marker is missing');
      const { VALLEY } = await import('/src/game/valley.ts');
      const [mx, my] = marker.getAttribute('transform').match(/-?\d+(?:\.\d+)?/g).map(Number);
      const rotation = Number(arrow.getAttribute('transform').match(/-?\d+(?:\.\d+)?/)[0]);
      const expectedX = 20 + ((player.x - VALLEY.x1) / (VALLEY.x2 - VALLEY.x1)) * 720;
      const expectedY = 77 + ((player.z - VALLEY.z1) / (VALLEY.z2 - VALLEY.z1)) * 480;
      return { viewport: innerWidth, page: document.documentElement.scrollWidth, mapWidth: r.width, mapLeft: r.left, mapRight: r.right,
        markerX: mx, markerY: my, expectedX, expectedY, rotation, expectedRotation: -player.yaw * 180 / Math.PI };
    });
    assert.ok(layout.mapWidth > 250, `Map too narrow at ${viewport.width}px: ${JSON.stringify(layout)}`);
    assert.ok(layout.page <= viewport.width, `Horizontal page overflow at ${viewport.width}px: ${JSON.stringify(layout)}`);
    assert.ok(Math.abs(layout.markerX - layout.expectedX) < 0.1 && Math.abs(layout.markerY - layout.expectedY) < 0.1,
      `Map marker does not match player position at ${viewport.width}px: ${JSON.stringify(layout)}`);
    assert.ok(Math.abs(layout.rotation - layout.expectedRotation) < 0.1,
      `Map arrow does not match player heading at ${viewport.width}px: ${JSON.stringify(layout)}`);
    if (viewport.width === 390) {
      const before = await page.evaluate(() => window.lastHudState.playerMapPos);
      await page.keyboard.press('Tab');
      await page.keyboard.down('w');
      await page.waitForTimeout(700);
      await page.keyboard.up('w');
      await page.keyboard.press('Tab');
      await page.getByRole('button', { name: 'Köy Haritası', exact: true }).waitFor();
      await page.getByRole('button', { name: 'Köy Haritası', exact: true }).click();
      await page.waitForFunction(([x, z]) => Math.hypot(window.lastHudState.playerMapPos.x - x, window.lastHudState.playerMapPos.z - z) > 0.2, [before.x, before.z]);
      const moved = await page.evaluate(() => {
        const player = window.lastHudState.playerMapPos, marker = document.querySelector('figure svg g[aria-label="Bulunduğunuz yer"]');
        const arrow = marker.querySelector('path'), [x, y] = marker.getAttribute('transform').match(/-?\d+(?:\.\d+)?/g).map(Number);
        return { x, y, angle: Number(arrow.getAttribute('transform').match(/-?\d+(?:\.\d+)?/)[0]), player };
      });
      assert.notDeepEqual([moved.player.x, moved.player.z], [before.x, before.z], 'player actually moved before map refresh');
      assert.ok(Math.abs(moved.x - (20 + ((moved.player.x - (-72)) / 148) * 720)) < 0.1);
      assert.ok(Math.abs(moved.y - (77 + ((moved.player.z - (-78)) / 140) * 480)) < 0.1);
      assert.ok(Math.abs(moved.angle + moved.player.yaw * 180 / Math.PI) < 0.1);
      await page.keyboard.press('Tab');
      await page.mouse.move(195, 422);
      await page.mouse.down();
      await page.mouse.move(225, 422, { steps: 4 });
      await page.mouse.up();
      await page.waitForTimeout(300);
      const turnedYaw = await page.evaluate(() => window.lastHudState.playerMapPos.yaw);
      assert.ok(Math.abs(turnedYaw - moved.player.yaw) > 0.03, 'mouse drag changes player heading');
      await page.keyboard.press('Tab');
      await page.getByRole('button', { name: 'Köy Haritası', exact: true }).click();
      const turnedAngle = await page.locator('figure svg g[aria-label="Bulunduğunuz yer"] path').getAttribute('transform');
      const angle = Number(turnedAngle.match(/-?\d+(?:\.\d+)?/)[0]);
      assert.ok(Math.abs(angle + turnedYaw * 180 / Math.PI) < 0.1, 'map arrow rotates with player heading');
    }
    assert.deepEqual(errors, [], `Browser errors at ${viewport.width}px`);
    await page.close();
    console.log(`Map OK at ${viewport.width}×${viewport.height}: ${Math.round(layout.mapWidth)}px wide, no overflow; marker matches position and heading.${viewport.width === 390 ? ' Walk-and-turn update passed.' : ''}`);
  }
} finally {
  await browser.close();
}
