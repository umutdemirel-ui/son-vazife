import * as THREE from 'three';
import { bakeStaticChildrenByMaterial } from './meshBatch';
import { houseFootprint, type BoxCollider } from './collision';
import { addTiledRoof } from './architecture';
import { block, face, type HouseStyle, type VillageCraft } from './villageCraft';

export const HOME_FLOOR_HEIGHT = 0.08;

export interface HomeSpec { x: number; z: number; rotY: number; w: number; d: number; h: number; style: HouseStyle }
export interface Home {
  root: THREE.Group;
  door: THREE.Group;
  doorCollider: BoxCollider;
  open: boolean;
  spec: HomeSpec;
  ground: number;
}

/** Transform metre-sized local wall footprints exactly as the visible house is transformed. */
export function homeCollider(spec: HomeSpec, x: number, z: number, w: number, d: number) {
  const c = Math.cos(spec.rotY), s = Math.sin(spec.rotY);
  return houseFootprint(spec.x + x * c + z * s, spec.z - x * s + z * c, w, d, spec.rotY);
}
export function insideHome(h: Home, x: number, z: number) {
  const c = Math.cos(h.spec.rotY), s = Math.sin(h.spec.rotY);
  const dx = x - h.spec.x, dz = z - h.spec.z;
  const lx = dx * c - dz * s, lz = dx * s + dz * c;
  return Math.abs(lx) < h.spec.w / 2 - 0.1 && Math.abs(lz) < h.spec.d / 2 - 0.1;
}

function flankWidth(w: number, opening: number) { return (w - opening) / 2; }

/** Solid ground-level furniture; the rug and high shelf are deliberately passable. */
export function homeFurnitureColliders(spec: HomeSpec): BoxCollider[] {
  return [
    homeCollider(spec, 0, -spec.d / 2 + 0.65, 1.2, 0.65),
    homeCollider(spec, spec.w / 2 - 0.55, -spec.d / 2 + 0.45, 0.75, 0.42),
  ];
}

/** Walk-in version of a village home. Walls and the leaf use the same survey as collision. */
export function buildHome(spec: HomeSpec, number: number, ground: number, craft: VillageCraft, use: 'home' | 'school' | 'gassal' | 'abandoned' = 'home') {
  const root = new THREE.Group(); root.position.set(spec.x, ground, spec.z); root.rotation.y = spec.rotY;
  root.name = `Hane ${number}`;
  const { w, d } = spec, wall = 0.18, height = 2.75 + (number % 3) * 0.12, opening = use === 'home' ? 1.45 : 2;
  const finish = spec.style === 'tas' ? craft.masonry : number % 4 === 0 ? craft.earthen : craft.lime[number % craft.lime.length];
  const upperFinish = spec.style === 'tas' ? craft.lime[(number + 1) % craft.lime.length] : finish;
  block(root, craft.wood, w, 0.12, d, 0, HOME_FLOOR_HEIGHT - 0.06, 0, 1.5);
  if(use==='gassal'||use==='school'||use==='abandoned') {
    // Keep the central classroom board and the home's rear shelving clear of the openings.
    const center=w*.32,width=.9,sill=1.08,top=2.2,z=-d/2;
    const middle=2*center-width,edge=w/2-center-width/2;
    block(root,finish,middle,height,wall,0,height/2,z,2.2);
    for(const side of [-1,1]){
      const x=side*center;
      block(root,finish,edge,height,wall,side*(w/2-edge/2),height/2,z,2.2);
      block(root,finish,width,sill,wall,x,sill/2,z,2.2);
      block(root,finish,width,height-top,wall,x,(height+top)/2,z,2.2);
      const glass=new THREE.Mesh(new THREE.PlaneGeometry(width,top-sill),craft.windowGlass);
      glass.name='Arka pencere camı';glass.position.set(x,(sill+top)/2,z);root.add(glass);
      for(const dx of [-width/2,width/2])block(root,craft.wood,.08,top-sill+.12,.24,x+dx,(sill+top)/2,z,1.2);
      for(const y of [sill,top])block(root,craft.wood,width+.12,.08,.24,x,y,z,1.2);
      block(root,craft.wood,.055,top-sill,.24,x,(sill+top)/2,z,1.2);
      block(root,craft.wood,width,.055,.24,x,(sill+top)/2,z,1.2);
      block(root,craft.limestone,width+.22,.08,.3,x,sill-.06,z,1.0);
    }
  }else block(root, finish, w, height, wall, 0, height / 2, -d / 2, 2.2);
  for (const side of [-1, 1]) {
    const x=side*w/2;
    if(use==='home')block(root,finish,wall,height,d,x,height/2,0,2.2);
    else {
      // Genuine side openings, with transparent glass rather than a decal over masonry.
      const center=-.6,width=1.05,sill=1.08,top=2.2;
      const left=center-width/2+d/2,right=d/2-center-width/2;
      block(root,finish,wall,height,left,x,height/2,-d/2+left/2,2.2);
      block(root,finish,wall,height,right,x,height/2,center+width/2+right/2,2.2);
      block(root,finish,wall,sill,width,x,sill/2,center,2.2);
      block(root,finish,wall,height-top,width,x,(height+top)/2,center,2.2);
      const glass=new THREE.Mesh(new THREE.PlaneGeometry(width,top-sill),craft.windowGlass);
      glass.name='Yan pencere camı';glass.rotation.y=Math.PI/2;glass.position.set(x,(sill+top)/2,center);root.add(glass);
      for(const z of [center-width/2,center+width/2])block(root,craft.wood,.24,top-sill+.12,.08,x,(sill+top)/2,z,1.2);
      for(const y of [sill,top])block(root,craft.wood,.24,.08,width+.12,x,y,center,1.2);
      block(root,craft.wood,.24,top-sill,.055,x,(sill+top)/2,center,1.2);
      block(root,craft.wood,.24,.055,width,x,(sill+top)/2,center,1.2);
      block(root,craft.limestone,.3,.08,width+.22,x,sill-.06,center,1.0);
    }
  }
  const flank = (w - opening) / 2;
  for (const side of [-1, 1]) {
    const center=side*(opening/2+flank/2);
    if(use==='home') {
      // Preserve the older Kuzdağ house construction.
      block(root,finish,flank,height,wall,center,height/2,d/2,2.2);
    } else {
      // Cut an actual window into the front wall rather than placing a photo on solid masonry.
      const windowWidth=Math.min(1.0,flank*.6),edge=(flank-windowWidth)/2,sill=1.08,top=2.2;
      for(const shift of [-1,1])block(root,finish,edge,height,wall,center+shift*(windowWidth/2+edge/2),height/2,d/2,2.2);
      block(root,finish,windowWidth,sill,wall,center,sill/2,d/2,2.2);
      block(root,finish,windowWidth,height-top,wall,center,(height+top)/2,d/2,2.2);
      const glass=new THREE.Mesh(new THREE.PlaneGeometry(windowWidth,top-sill),craft.windowGlass);
      glass.name='Pencere camı';glass.position.set(center,(sill+top)/2,d/2);root.add(glass);
      for(const dx of [-windowWidth/2,windowWidth/2])block(root,craft.wood,.08,top-sill+.12,.24,center+dx,(sill+top)/2,d/2,1.2);
      for(const y of [sill,top])block(root,craft.wood,windowWidth+.12,.08,.24,center,y,d/2,1.2);
      block(root,craft.wood,.055,top-sill,.24,center,(sill+top)/2,d/2,1.2);
      block(root,craft.wood,windowWidth,.055,.24,center,(sill+top)/2,d/2,1.2);
      block(root,craft.limestone,windowWidth+.22,.08,.3,center,sill-.06,d/2,1.0);
    }
  }
  block(root, finish, opening, height - 2.18, wall, 0, (height + 2.18) / 2, d / 2, 2.2);
  // Most facades have the low stone storey and timber-framed upper silhouette
  // of an old Anatolian hamlet. The upper storey is a sealed visual shell;
  // the existing ground floor and its door remain fully walkable.
  const upper = number % 3 !== 0;
  const roofY = upper ? height + 1.55 : height;
  if (upper) {
    block(root, upperFinish, w - 0.08, 1.55, d - 0.08, 0, height + 0.775, 0, 2.2);
    block(root, craft.wood, w + 0.12, 0.13, 0.13, 0, height + 0.08, d / 2, 2.2);
    for (const side of [-1, 1]) {
      block(root, craft.wood, 0.11, 1.55, 0.10, side * (w / 2 - 0.16), height + 0.775, d / 2, 2.2);
      craft.window(root, side * w * 0.24, height + 0.82, d / 2 + 0.04, 0.72, 0.92, 0, number % 2 ? craft.shutters[number % craft.shutters.length] : undefined);
      // Hand-set diagonal braces give each facade a distinct half-timbered frame.
      const brace = block(root, craft.wood, 0.09, 1.22, 0.09, side * w * 0.39, height + 0.78, d / 2 + 0.08, 1.5);
      brace.rotation.z = side * -.47;
      const counterBrace = block(root, craft.wood, 0.075, 0.84, 0.085, side * w * 0.12, height + 0.78, d / 2 + 0.085, 1.5);
      counterBrace.rotation.z = side * .56;
    }
  }
  const roof = number % 7 === 2 ? craft.metalRoof : craft.roofVariants[number % craft.roofVariants.length];
  const roofRise = 0.78 + (number % 3) * 0.09;
  // Give each house a readable Anatolian gable instead of a box ending under
  // a floating hip roof. Long and short ridges alternate across the hamlet.
  const gabled = number % 3 !== 0;
  const ridgeHalf = gabled ? (w + 0.5) / 2 : w * 0.2;
  if (gabled) {
    const gable = new THREE.Shape();
    gable.moveTo(-d / 2 + 0.06, 0);
    gable.lineTo(d / 2 - 0.06, 0);
    gable.lineTo(0, roofRise - 0.05);
    gable.closePath();
    const gableGeo = new THREE.ShapeGeometry(gable);
    for (const side of [-1, 1]) {
      const gableFace = new THREE.Mesh(gableGeo, upperFinish);
      gableFace.name = 'Üçgen çatı alınlığı';
      gableFace.position.set(side * (w / 2 - 0.025), roofY, 0);
      gableFace.rotation.y = side * Math.PI / 2;
      gableFace.castShadow = true;
      gableFace.receiveShadow = true;
      root.add(gableFace);
    }
    // A small timber attic vent breaks up the broad plaster triangle.
    block(root, craft.wood, 0.07, 0.09, 0.48, w / 2 + 0.035, roofY + roofRise * 0.42, 0, 1.4);
    block(root, craft.wood, 0.07, 0.32, 0.08, w / 2 + 0.035, roofY + roofRise * 0.42, 0, 1.4);
  }
  addTiledRoof(root, roof, w + 0.5, d + 0.5, roofY, roofRise, ridgeHalf, number * 17);
  // Two timber posts and a shallow tiled hood make the street entry legible
  // from a distance while leaving the doorway and player path clear.
  for (const side of [-1, 1]) {
    const postX = side * (opening / 2 + 0.25);
    block(root, craft.wood, 0.13, 2.22, 0.13, postX, 1.1, d / 2 + 0.62, 1.3);
    block(root, craft.masonry, 0.28, 0.18, 0.28, postX, 0.09, d / 2 + 0.62, 1.2);
  }
  block(root, craft.wood, opening + 0.85, 0.13, 0.16, 0, 2.22, d / 2 + 0.62, 1.3);
  block(root, roof, opening + 1.05, 0.12, 0.72, 0, 2.3, d / 2 + 0.58, 1.0);
  // Rough timber eaves and projecting lintels add depth without covering openings.
  block(root, craft.wood, w + 0.48, 0.12, 0.12, 0, roofY - 0.04, d / 2 + 0.18, 1.5);
  block(root, craft.wood, w + 0.48, 0.12, 0.12, 0, roofY - 0.04, -d / 2 - 0.18, 1.5);
  block(root, craft.masonry, 0.42, 0.85, 0.42, -w * 0.27, roofY + 0.46, -d * 0.18, 1.0);
  // Modest thresholds and stone foundations give each street facade depth.
  block(root, craft.masonry, w + 0.1, 0.52, 0.15, 0, -0.04, -d / 2 - 0.02, 2.2);
  for (const side of [-1, 1]) {
    block(root, craft.masonry, 0.15, 0.52, d, side * (w / 2 + 0.02), -0.04, 0, 2.2);
    block(root, craft.masonry, flankWidth(w, opening), 0.52, 0.15, side * (opening / 2 + (w - opening) / 4), -0.04, d / 2 + 0.02, 2.2);
  }
  // Shuttered windows and structural timber read from the muddy street.
  for (const side of [-1, 1]) {
    if(use==='home')craft.window(root, side * (opening / 2 + flank / 2), 1.67, d / 2 + 0.1, Math.min(0.8, flank * 0.68), 0.95, 0, number % 3 === 0 ? craft.shutters[(number + 1) % craft.shutters.length] : undefined);
    if (spec.style !== 'tas')
      block(root, craft.wood, 0.1, height, 0.09, side * (w / 2 - 0.12), height / 2, d / 2 + 0.12);
  }
  // A short, weathered lintel and doorframe stay fixed when the leaf opens.
  block(root, craft.wood, 0.1, 2.2, 0.1, -opening / 2 - 0.05, 1.1, d / 2 + 0.08);
  block(root, craft.wood, 0.1, 2.2, 0.1, opening / 2 + 0.05, 1.1, d / 2 + 0.08);
  block(root, craft.wood, opening + 0.3, 0.16, 0.16, 0, 2.19, d / 2 + 0.08);
  craft.plate(root, number, 0.24, 0.24, opening / 2 + 0.2, 2.16, d / 2 + 0.16);
  const door = new THREE.Group(); door.position.set(-opening / 2, 0.08, d / 2 + 0.02);
  // A door photograph belongs on the broad faces, not stretched over its thin edges.
  block(door, craft.wood, opening, 2.1, 0.12, opening / 2, 1.05, 0);
  face(door, craft.door, opening, 2.1, opening / 2, 1.05, 0.061);
  face(door, craft.door, opening, 2.1, opening / 2, 1.05, -0.061, Math.PI);
  root.add(door);
  if (use === 'home') {
  // Simple furnishing, visible inside; the centre and doorway stay walkable.
  block(root, craft.wood, 1.2, 0.1, 0.65, 0, 0.72, -d / 2 + 0.65);
  for (const side of [-1, 1]) block(root, craft.wood, 0.1, 0.7, 0.1, side * 0.48, 0.35, -d / 2 + 0.65);
  // Empty but lived-in interiors, arranged away from the doorway.
  block(root, craft.wood, 1.15, 0.08, 0.28, -w / 2 + 0.75, 1.85, -d / 2 + 0.2, 1.0);
  block(root, craft.shutters[number % craft.shutters.length], 0.42, 0.3, 0.2, -w / 2 + 0.65, 2.03, -d / 2 + 0.2);
  block(root, craft.wood, 0.75, 0.35, 0.42, w / 2 - 0.55, 0.2, -d / 2 + 0.45, 1.0);
  block(root, craft.kilim, 1.4, 0.012, 0.8, 0, 0.09, 0.45);
  } else {
    // Furnishings for non-residential interiors are laid out elsewhere.
  }
  // Close the walk-in room beneath the roof. Without this slab, the pitched roof
  // is open at the ridge and the player sees the sky from inside the house.
  block(root, craft.wood, w - 0.12, 0.12, d - 0.12, 0, height - 0.06, 0, 1.5);
  bakeStaticChildrenByMaterial(root, new Set<THREE.Object3D>([door, ...root.children.filter((child) => child.userData.skipStaticBake)]));
  const walls = [
    homeCollider(spec, 0, -d / 2, w, wall),
    homeCollider(spec, -w / 2, 0, wall, d), homeCollider(spec, w / 2, 0, wall, d),
    ...[-1, 1].map(side => homeCollider(spec, side * (opening / 2 + flank / 2), d / 2, flank, wall)),
    ...(use === 'home' ? homeFurnitureColliders(spec) : []),
  ];
  return { home: { root, door, spec, ground, open: false, doorCollider: homeCollider(spec, 0, d / 2, opening, wall) } satisfies Home, walls };
}

