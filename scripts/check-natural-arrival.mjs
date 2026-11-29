// Natural-input first-duty smoke test: no player teleporting or state skipping.
import assert from 'node:assert/strict';
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright-core');
const browser = await chromium.launch({
  executablePath: process.env.BROWSER,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
});
try {
  const page = await browser.newPage({ viewport: { width: 980, height: 640 } }), errors = [];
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
  await page.bringToFront();
  await page.mouse.click(490, 320);

  const snapshot = async id => page.evaluate(id => {
    const e = window.fixture, target = e.world.interactables.find(item => item.id === id);
    if (!target) throw Error(`Missing target ${id}`);
    const p = target.mesh.getWorldPosition(e.playerPos.clone());
    return {
      pos: [e.playerPos.x, e.playerPos.z], target: [p.x, p.z],
      yaw: e.targetYaw, pitch: e.targetPitch,
      desiredYaw: Math.atan2(e.playerPos.x - p.x, e.playerPos.z - p.z),
      desiredPitch: Math.atan2(p.y - e.camera.position.y, Math.hypot(p.x - e.playerPos.x, p.z - e.playerPos.z)),
      active: e.activeInteractId, body: e.initialBody, doorOpen: e.gasilDoorOpen,
      act: e.act, prepDone: e.stepPrepDone, washStage: e.washStage,
    };
  }, id);
  const angleDiff = (to, from) => {
    let d = to - from;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d;
  };
  const face = async id => {
    for (let attempt = 0; attempt < 8; attempt++) {
      const s = await snapshot(id), dx = angleDiff(s.desiredYaw, s.yaw), dy = s.desiredPitch - s.pitch;
      if (Math.abs(dx) < 0.035 && Math.abs(dy) < 0.045) break;
      const mx = Math.max(-180, Math.min(180, -dx / 0.0035));
      const my = Math.max(-100, Math.min(100, -dy / 0.0035));
      await page.mouse.move(490, 320);
      await page.mouse.down();
      await page.mouse.move(490 + mx, 320 + my, { steps: 4 });
      await page.mouse.up();
      await page.waitForTimeout(100);
    }
    await page.waitForTimeout(150);
    return snapshot(id);
  };
  const position = async () => page.evaluate(() => ({
    x: window.fixture.playerPos.x, z: window.fixture.playerPos.z,
    yaw: window.fixture.targetYaw, pitch: window.fixture.targetPitch,
  }));
  const facePoint = async (x, z) => {
    for (let attempt = 0; attempt < 8; attempt++) {
      const s = await position(), yaw = Math.atan2(s.x - x, s.z - z);
      const dx = angleDiff(yaw, s.yaw), dy = -s.pitch;
      if (Math.abs(dx) < 0.035 && Math.abs(dy) < 0.045) break;
      const mx = Math.max(-180, Math.min(180, -dx / 0.0035));
      const my = Math.max(-100, Math.min(100, -dy / 0.0035));
      await page.mouse.move(490, 320);
      await page.mouse.down();
      await page.mouse.move(490 + mx, 320 + my, { steps: 4 });
      await page.mouse.up();
      await page.waitForTimeout(100);
    }
  };
  const walkPoint = async (x, z, stopDistance = 0.9) => {
    for (let step = 0; step < 40; step++) {
      const s = await position();
      if (Math.hypot(s.x - x, s.z - z) <= stopDistance) return;
      await facePoint(x, z);
      await page.keyboard.down('w');
      await page.waitForTimeout(340);
      await page.keyboard.up('w');
    }
    const end = await position();
    throw Error(`Natural waypoint walk did not reach ${x},${z}; position=${end.x},${end.z}`);
  };
  const walkTo = async (id, stopDistance = 1.8) => {
    for (let step = 0; step < 30; step++) {
      const s = await snapshot(id), distance = Math.hypot(s.pos[0] - s.target[0], s.pos[1] - s.target[1]);
      if (distance <= stopDistance) return s;
      await face(id);
    await page.keyboard.down('w');
      await page.waitForTimeout(340);
      await page.keyboard.up('w');
    }
    const end = await snapshot(id);
    throw Error(`Natural walk did not reach ${id}; position=${end.pos}, target=${end.target}`);
  };
  const use = async id => {
    const s = await face(id);
    assert.equal(s.active, id, `ray reaches ${id} at position ${s.pos}`);
    await page.keyboard.press('e');
    await page.waitForTimeout(150);
  };

  const start = await snapshot('transport_bed');
  const bed = await walkTo('transport_bed');
  assert.ok(Math.hypot(start.pos[0] - bed.pos[0], start.pos[1] - bed.pos[1]) > 12, 'player walked from spawn');
  await use('transport_bed');
  assert.equal((await snapshot('transport_bed')).body, 'carried');
  await walkTo('gasil_door', 2.5);
  await use('gasil_door');
  assert.equal((await snapshot('gasil_door')).doorOpen, true);
  await walkTo('tenesir_slab', 2.3);
  await use('tenesir_slab');
  assert.equal((await snapshot('tenesir_slab')).body, 'slab');
  await use('tenesir_slab');
  const register = page.getByRole('dialog', { name: 'Cenaze kabul defteri' });
  await register.waitFor();
  const answers = await page.evaluate(async () =>
    (await import('/src/game/registry.ts')).DELIVERY_FILES.case_arif.fields.map(field => field.answer),
  );
  for (const [index, answer] of answers.entries()) await page.getByRole('combobox').nth(index).selectOption(answer);
  await page.getByRole('button', { name: 'Kaydı mühürle', exact: true }).click();
  await register.waitFor({ state: 'detached' });
  assert.equal(await page.evaluate(() => window.fixture.autopsyCases.case_arif.completed), true);
  for (const id of ['item_defter']) {
    await walkTo(id, 2.3);
    await use(id);
    assert.equal(await page.evaluate(id => window.fixture.inventory.find(item => item.id === id.replace('item_', '')).collected, id), true, `${id} collected`);
  }
  const door = await walkTo('gasil_door', 2.2);
  assert.equal(door.doorOpen, true, 'gasilhane door is open for the return route');
  await walkPoint(-5.2, 5.2);
  await walkPoint(-2, 5.2);
  await walkPoint(-2, 0.8);
  await walkTo('item_kefen', 2.3);
  await use('item_kefen');
  assert.equal(await page.evaluate(() => window.fixture.inventory.find(item => item.id === 'kefen').collected), true);
  await walkPoint(0, 12, 1.8);
  for (const id of ['item_sabun', 'item_ibrik']) {
    await walkTo(id, 2.3);
    await use(id);
    assert.equal(await page.evaluate(id => window.fixture.inventory.find(item => item.id === id.replace('item_', '')).collected, id), true, `${id} collected`);
  }
  await walkPoint(0, 12, 1.8);
  await walkPoint(-2, 5.2);
  await walkPoint(-5.2, 5.2);
  await walkTo('tenesir_slab', 2.3);
  await use('tenesir_slab');
  const prepared = await snapshot('tenesir_slab');
  assert.equal(prepared.act, 2, 'all four supplies unlock the first washing stage');
  assert.equal(prepared.prepDone, true, 'the preparation step starts at the slab');
  assert.deepEqual(errors, []);
  console.log('Natural keyboard and mouse route passed: spawn → transfer bed → gasilhane → seal first register → collect four preparation items.');
} finally {
  await browser.close();
}
