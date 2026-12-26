import * as THREE from 'three';
import { pitchedRoof } from './villageCraft';

/** New hand-built tile courses placed over the shared gable shell. */
export function addTiledRoof(
  parent: THREE.Object3D,
  tile: THREE.Material,
  w: number,
  d: number,
  y: number,
  rise: number,
  ridgeHalf: number,
  seed = 1,
) {
  pitchedRoof(parent, tile, tile, w, d, y, rise, ridgeHalf);
  const tileWidth = .48, tileDepth = .32, halfDepth = d / 2;
  const across = Math.max(2, Math.floor((w - .25) / .51));
  const courses = Math.max(2, Math.floor((halfDepth - .12) / .34));
  const hipRun = Math.max(0, w / 2 - ridgeHalf);
  const hipCourses = hipRun > .15 ? Math.ceil(hipRun / .34) : 0;
  const hipAcross = Math.ceil(d / .51);
  const count = across * courses * 2 + hipCourses * hipAcross * 2;
  const geo = new THREE.BoxGeometry(tileWidth, .065, tileDepth);
  const mesh = new THREE.InstancedMesh(geo, tile, count);
  mesh.name = 'Yeni el yapımı kiremit sıraları';
  mesh.userData.skipStaticBake = true;
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  const dummy = new THREE.Object3D(), color = new THREE.Color();
  let index = 0, rng = (seed | 0) || 1;
  const random = () => { rng = (rng * 1664525 + 1013904223) >>> 0; return rng / 4294967296; };
  for (const side of [-1, 1]) for (let row = 0; row < courses; row++) {
    const z = side * (.17 + row * .34);
    const surface = y + rise * (1 - Math.abs(z) / halfDepth);
    for (let col = 0; col < across; col++) {
      const x = (col - (across - 1) / 2) * .51 + (row % 2) * .08;
      const edge = ridgeHalf + hipRun * Math.abs(z) / halfDepth;
      if (Math.abs(x) + tileWidth / 2 > edge + .04) continue;
      dummy.position.set(x, surface + .04 + random() * .018, z);
      dummy.rotation.set(side * Math.atan2(rise, halfDepth), 0, (random() - .5) * .035);
      dummy.scale.set(.94 + random() * .08, .9 + random() * .12, .96 + random() * .08);
      dummy.updateMatrix(); mesh.setMatrixAt(index, dummy.matrix);
      const shade = .76 + random() * .34;
      color.setRGB(shade, shade * (.93 + random() * .07), shade * (.88 + random() * .11));
      mesh.setColorAt(index++, color);
    }
  }
  for (const side of [-1, 1]) for (let row = 0; row < hipCourses; row++) {
    const along = (row + .5) / hipCourses;
    const x = side * (ridgeHalf + hipRun * along);
    const halfSpan = halfDepth * along;
    for (let col = 0; col < hipAcross; col++) {
      const z = (col - (hipAcross - 1) / 2) * .51 + (row % 2) * .06;
      if (Math.abs(z) + tileWidth / 2 > halfSpan + .04) continue;
      dummy.position.set(x, y + rise * (1 - along) + .045, z);
      dummy.rotation.set(0, Math.PI / 2, -side * Math.atan2(rise, hipRun), 'ZYX');
      dummy.scale.set(.96 + random() * .06, 1, 1);
      dummy.updateMatrix(); mesh.setMatrixAt(index, dummy.matrix);
      const shade = .78 + random() * .28;
      color.setRGB(shade, shade * .97, shade * .92); mesh.setColorAt(index++, color);
    }
  }
  mesh.count = index;
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  parent.add(mesh);
  // Exposed ridge and eave courses create a distinct roof silhouette at street level.
  const ridge = new THREE.Mesh(new THREE.CylinderGeometry(.095, .12, Math.min(w, ridgeHalf * 2 + .16), 7), tile);
  ridge.name = 'Kiremit mahya'; ridge.rotation.z = Math.PI / 2; ridge.position.set(0, y + rise + .035, 0); ridge.castShadow = true; parent.add(ridge);
  for (const side of [-1, 1]) {
    const eave = new THREE.Mesh(new THREE.BoxGeometry(w + .22, .11, .12), tile);
    eave.position.set(0, y + .015, side * (halfDepth + .005)); eave.castShadow = true; parent.add(eave);
  }
}

