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
  const walkCollisionPath = async (targetX, targetZ) => {
    const route = await page.evaluate(async ([tx, tz]) => {
      const e = window.fixture, { groundHeightAt } = await import('/src/game/terrain.ts');
      const step = 0.25, minX = -13.35, minZ = 3.35;
      const nx = Math.floor(( -7.65 - minX) / step) + 1, nz = Math.floor((9.85 - minZ) / step) + 1;
      const points = Array.from({ length: nx * nz }, (_, id) => {
        const ix = id % nx, iz = Math.floor(id / nx), x = minX + ix * step, z = minZ + iz * step;
        const p = new e.playerPos.constructor(x, groundHeightAt(x, z), z), before = p.clone();
        e.resolveCollisions(p);
        return before.distanceTo(p) < 0.05 ? [x, z] : null;
      });
      const startId = points.reduce((best, p, id) => p && Math.hypot(p[0] - e.playerPos.x, p[1] - e.playerPos.z) < Math.hypot(points[best]?.[0] - e.playerPos.x || Infinity, points[best]?.[1] - e.playerPos.z || Infinity) ? id : best, -1);
      const endId = points.reduce((best, p, id) => p && Math.hypot(p[0] - tx, p[1] - tz) < Math.hypot(points[best]?.[0] - tx || Infinity, points[best]?.[1] - tz || Infinity) ? id : best, -1);
      if (startId < 0 || endId < 0 || !points[startId] || !points[endId]) return { error: 'no walkable endpoints' };
      const previous = new Int32Array(points.length).fill(-2), queue = [startId]; previous[startId] = -1;
      for (let head = 0; head < queue.length && previous[endId] === -2; head++) {
        const id = queue[head], ix = id % nx, iz = Math.floor(id / nx);
        for (const next of [ix ? id - 1 : -1, ix + 1 < nx ? id + 1 : -1, iz ? id - nx : -1, iz + 1 < nz ? id + nx : -1]) {
          if (next >= 0 && points[next] && previous[next] === -2) { previous[next] = id; queue.push(next); }
        }
      }
      if (previous[endId] === -2) return { error: 'target is not connected to player by collision-free floor', start: points[startId] };
      const path = [];
      for (let id = endId; id >= 0; id = previous[id]) path.push(points[id]);
      return { path: path.reverse() };
    }, [targetX, targetZ]);
    if (route.error) throw Error(`Candle approach route: ${route.error} ${JSON.stringify(route.start ?? '')}`);
    for (let i = 2; i < route.path.length; i += 3) await walkPoint(...route.path[i], 0.38);
    await walkPoint(...route.path.at(-1), 0.75);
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
  await walkCollisionPath(-12.04, 4.77);
  await use('vigil_candle');
  assert.equal(await page.evaluate(() => window.fixture.vigilLit), true, 'candle can be reached from the south aisle');
  assert.deepEqual(errors, []);
  console.log('Natural keyboard and mouse route passed: first register, four supplies, preparation, and candle target reachability.');
} finally {
  await browser.close();
}
