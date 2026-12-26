import type { BoxCollider } from './collision';
import { MUHTAR } from './valley';
import * as THREE from 'three';
import type { Allocation } from './quality';
import type { VillageTextures } from './textures';
import villageHeight from '../../public/assets/blender-village/height.json';
import { createModelLoader } from './modelLoader';
import chunkKeys from '../../public/assets/blender-village/chunks.json';

export function groundHeightAt(x: number, z: number): number {
  const bx = Math.max(0, Math.min(villageHeight.size - 1.00001, (x - 17.5 - villageHeight.origin) / villageHeight.step));
  const by = Math.max(0, Math.min(villageHeight.size - 1.00001, (z + 28.5 - villageHeight.origin) / villageHeight.step));
  const ix = Math.floor(bx), iy = Math.floor(by), u = bx - ix, v = by - iy;
  const sample = (a: number, b: number) => villageHeight.heights[b * villageHeight.size + a];
  const natural = THREE.MathUtils.lerp(THREE.MathUtils.lerp(sample(ix, iy), sample(ix + 1, iy), u),
    THREE.MathUtils.lerp(sample(ix, iy + 1), sample(ix + 1, iy + 1), u), v);
  return natural;
}
// Raised exterior floors are not hills: leave the terrain mesh flat underneath.
const porchPads = [
  { x1:-7.8, x2:-6.3, z1:-12.1, z2:-8.9, y:groundHeightAt(-10.8,-10.5)+.14 },
  { x1:MUHTAR.x-5, x2:MUHTAR.x-3.2, z1:MUHTAR.z-1.8, z2:MUHTAR.z+1.8, y:groundHeightAt(MUHTAR.x,MUHTAR.z)+.14 },
  { x1:-7.1, x2:-4.9, z1:-2.03, z2:2.63, y:groundHeightAt(-10.5,6)+.25 },
  { x1:-7.12, x2:-6.17, z1:5, z2:7, y:groundHeightAt(-10.5,6)+.15 },
];
export function exteriorFloorAt(x: number, z: number) {
  for (const pad of porchPads) {
    if (x>=pad.x1 && x<=pad.x2 && z>=pad.z1 && z<=pad.z2) return pad.y;
  }
  return groundHeightAt(x,z);
}

export interface TerrainHandles {
  streamWater: THREE.Mesh;
  colliders: BoxCollider[];
  dispose: () => void;
}

export function buildMountainTerrainAndForest(
  scene: THREE.Scene,
  textures: VillageTextures,
  cutStone: THREE.MeshStandardMaterial,
  allocation: Allocation,
): TerrainHandles {
  const disposables: Array<{ dispose: () => void }> = [];
  const colliders: BoxCollider[] = [];

  // The supplied Blender landscape replaces the procedural terrain, roads and forest.
  const map = new THREE.Group();
  map.name = 'Koy 1900';
  map.position.set(17.5, 0, -28.5);
  map.scale.z = -1;
  scene.add(map);
  let disposed = false;
  const loader = createModelLoader();
  const load = (name: string) => {
    void loader.loadAsync(`/assets/blender-village/${name}.glb`).then(({ scene: model }) => {
      if (disposed) { release(model); return; }
      model.traverse(o => { if (o instanceof THREE.Mesh) { o.receiveShadow = true; o.castShadow = name !== 'terrain'; } });
      map.add(model);
    }).catch(error => console.error('KÃ¶y modeli yÃ¼klenemedi', name, error));
  };
  load('terrain');
  load('market');
  load('structures');
  // Place the authored landmarks at the existing mission anchors.
  // glTF uses Y-up, so its local Z is the negative Blender Y.
  const landmark = (name: string, bx: number, by: number, x: number, z: number, sx: number, sy: number, sz: number) => {
    void loader.loadAsync(`/assets/blender-village/${name}.glb`).then(({ scene: model }) => {
      if (disposed) { release(model); return; }
      const placement = new THREE.Group();
      placement.position.set(x - 17.5, groundHeightAt(x,z), -(z + 28.5));
      placement.scale.set(sx, sy, sz);
      model.position.set(-bx, 0, by);
      model.traverse(o => { if (o instanceof THREE.Mesh) { o.receiveShadow = true; o.castShadow = true; } });
      placement.add(model); map.add(placement);
    }).catch(error => console.error('KÃ¶y yapÄ±sÄ± yÃ¼klenemedi', name, error));
  };
  landmark('house-shell', -16, -27, -10.8, -10.5, .65, .72, .65);
  landmark('house-shell', -16, -27, 18, -57, .68, .72, .68);
  landmark('house-shell', -16, -27, 32, -10, .76, .76, .76);
  landmark('mosque', -6, 29, -10.5, 0.3, 0.48, 0.7, 0.48);
  landmark('mill', 34.8, 16, -36, 8, 0.67, 0.7, 0.67);
  landmark('cemetery', -48, 17.5, -34, -36, 0.65, 0.75, 0.65);
  // Load the closest sectors first and limit simultaneous downloads.
  const pending = new Set(chunkKeys);
  const cameraPosition = new THREE.Vector3();
  let inFlight = 0;
  const previousBeforeRender = scene.onBeforeRender;
  scene.onBeforeRender = function(...args) {
    previousBeforeRender.apply(this, args);
    const camera = args[2];
    if (disposed || !pending.size) return;
    camera.getWorldPosition(cameraPosition);
    while (inFlight < (allocation === 'minimum' ? 1 : 3) && pending.size) {
      let nearest = '', distance = Infinity;
      for (const key of pending) {
        const [a,b] = key.split('_').map(Number);
        const d = Math.hypot(17.5 - 125 + a*50 - cameraPosition.x, -28.5 - 125 + b*50 - cameraPosition.z);
        if (d < distance) { distance = d; nearest = key; }
      }
      pending.delete(nearest); inFlight++;
      void loader.loadAsync(`/assets/blender-village/scenery_${nearest}.glb`).then(({scene: model}) => {
        if (disposed) { release(model); return; }
        model.traverse(o => { if (o instanceof THREE.Mesh) { o.receiveShadow = true; o.castShadow = false; } });
        map.add(model);
      }).catch(error => console.error('KÃ¶y bÃ¶lgesi yÃ¼klenemedi', nearest, error)).finally(() => { inFlight--; });
    }
  };
  function release(model: THREE.Object3D) {
    const geometry = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>(), maps = new Set<THREE.Texture>();
    model.traverse(o => {
      if (!(o instanceof THREE.Mesh)) return;
      geometry.add(o.geometry);
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
        materials.add(m);
        for (const value of Object.values(m)) if (value instanceof THREE.Texture) maps.add(value);
      }
    });
    geometry.forEach(g => g.dispose()); materials.forEach(m => m.dispose()); maps.forEach(t => t.dispose());
  }
  const streamWater = new THREE.Mesh();
  return { streamWater, colliders, dispose: () => {
    disposed = true; scene.onBeforeRender = previousBeforeRender; scene.remove(map); release(map); map.clear();
  } };

}
