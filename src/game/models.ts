import { CEMETERY_GRAVES, MOSQUE_GRAVES } from './cemetery';
import { funeralFigure, preparationTowel } from './funerary';
import { watcherFigure, type NightArt } from './nightArt';
import * as THREE from 'three';
import { bakeStaticChildrenByMaterial } from './meshBatch';
import { VillageCraft, block, face, pitchedRoof, type PlateName } from './villageCraft';
import { AutopsyBodyRefs, createAutopsyCadaverOverlay } from './autopsy';
import { VillageTextures } from './textures';

interface SharedVillageMaterials {
  stoneMat: THREE.MeshStandardMaterial;
  graveStoneMat: THREE.MeshStandardMaterial;
  timberMat: THREE.MeshStandardMaterial;
  darkTimberMat: THREE.MeshStandardMaterial;
  ironMat: THREE.MeshStandardMaterial;
  ceramicMat: THREE.MeshStandardMaterial;
  cutWoodMat: THREE.MeshStandardMaterial;
}

const sharedMaterialCache = new WeakMap<VillageTextures, SharedVillageMaterials>();

function getSharedVillageMaterials(textures: VillageTextures): SharedVillageMaterials {
  const existing = sharedMaterialCache.get(textures);
  if (existing) return existing;

  const created: SharedVillageMaterials = {
    stoneMat: new THREE.MeshStandardMaterial({
      map: textures.stone,
      normalMap: textures.stoneNormal,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughness: 0.9,
      metalness: 0.03,
    }),
    graveStoneMat: new THREE.MeshStandardMaterial({
      map: textures.marble,
      normalMap: textures.marbleNormal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      roughness: 0.92,
      metalness: 0.03,
      color: 0x8e918c,
    }),
    timberMat: new THREE.MeshStandardMaterial({
      map: textures.timber,
      normalMap: textures.timberNormal,
      normalScale: new THREE.Vector2(0.85, 0.85),
      roughness: 0.76,
      metalness: 0.05,
    }),
    darkTimberMat: new THREE.MeshStandardMaterial({
      map: textures.timber,
      normalMap: textures.timberNormal,
      color: 0x4b3828,
      roughness: 0.92,
      metalness: 0.02,
    }),
    ironMat: new THREE.MeshStandardMaterial({ color: 0x2a2e33, roughness: 0.45, metalness: 0.85 }),
    ceramicMat: new THREE.MeshStandardMaterial({ color: 0xd4d8dc, roughness: 0.22, metalness: 0.08 }),
    cutWoodMat: new THREE.MeshStandardMaterial({ color: 0xb69367, roughness: 0.88 }),
  };
  sharedMaterialCache.set(textures, created);
  return created;
}

const lampWoodMat = new THREE.MeshStandardMaterial({ color: 0x33271e, roughness: 0.9, metalness: 0.04 });
const lampIronMat = new THREE.MeshStandardMaterial({
  color: 0x26292d,
  roughness: 0.45,
  metalness: 0.82,
});

export interface GasilhaneRefs {
  group: THREE.Group;
  mosqueDoorPivot: THREE.Group;
  doorPivot: THREE.Group;
  shutterPivot: THREE.Group;
  windowGlowMesh: THREE.Mesh;
  windowShadowFigure: THREE.Group;
  vigilFlame: THREE.Mesh;
  vigilLight: THREE.PointLight;
  ceilingLight: THREE.PointLight;
  ceilingBulbMat: THREE.MeshStandardMaterial;
  porchLanternLight: THREE.PointLight;
  deceasedGroup: THREE.Group;
  pestemalMesh: THREE.Group;
  kefenWrapGroup: THREE.Group;
  basinWaterMesh: THREE.Mesh;
  basinWall: THREE.Mesh;
  basinBottom: THREE.Mesh;
}

export interface MuhtarRefs {
  group: THREE.Group;
  doorPivot: THREE.Group;
  deskLampLight: THREE.PointLight;
  deskLampFallback: THREE.Group;
  camphorJar: THREE.Group;
  notePaper: THREE.Group;
  crashFolder: THREE.Group;
  wallPhotoFrame: THREE.Group;
}

export interface AbandonedHouseRefs {
  group: THREE.Group;
  doorPivot: THREE.Group;
  emberLight: THREE.PointLight;
  letterPaper: THREE.Group;
  gulsuyuProp: THREE.Group;
}

export interface HandCandleRefs {
  root: THREE.Group;
  flame: THREE.Mesh;
  light: THREE.PointLight;
}

export interface KaraBasmaRefs {
  root: THREE.Group;
  cloakParts: THREE.Mesh[];
  eyeLeft: THREE.Mesh;
  eyeRight: THREE.Mesh;
}

export function createGraveyardCluster(textures: VillageTextures): THREE.Group {
  const g = new THREE.Group();
  const { graveStoneMat: stoneMat } = getSharedVillageMaterials(textures);

  MOSQUE_GRAVES.forEach((st) => {
    const marker = new THREE.Group();
    marker.position.set(st.x, 0, st.z);
    marker.rotation.y = st.rot;
    marker.rotation.z = (st.rot - 0.05) * 0.25;

    const plinth = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.18, 1.45), stoneMat);
    plinth.position.y = 0.09;
    plinth.receiveShadow = true;

    const stele = new THREE.Mesh(new THREE.BoxGeometry(0.28, st.h, 0.11), stoneMat);
    stele.position.set(0, 0.18 + st.h / 2, -0.55);
    marker.add(plinth, stele);

    if (st.turban) {
      const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.14, 10), stoneMat);
      neck.position.set(0, 0.18 + st.h + 0.06, -0.55);
      const kavuk = new THREE.Mesh(new THREE.SphereGeometry(0.16, 12, 10), stoneMat);
      kavuk.scale.set(1.0, 0.85, 1.0);
      kavuk.position.set(0, 0.18 + st.h + 0.22, -0.55);
      marker.add(neck, kavuk);
    }

    g.add(marker);
  });

  bakeStaticChildrenByMaterial(g);
  return g;
}

export function createCopperEwerAndSoap(
  type: 'ibrik' | 'sabun' | 'kefen' | 'defter' | 'kafur' | 'gulsuyu',
): THREE.Group {
  const g = new THREE.Group();

  if (type === 'ibrik') {
    const copper = new THREE.MeshStandardMaterial({
      color: 0xb86d3c,
      roughness: 0.43,
      metalness: 0.49,
    });
    const pts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.11, 0.0),
      new THREE.Vector2(0.14, 0.14),
      new THREE.Vector2(0.06, 0.28),
      new THREE.Vector2(0.08, 0.36),
      new THREE.Vector2(0.06, 0.38),
    ];
    const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), copper);
    g.add(body);

    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.07, 0.32, 0),
      new THREE.Vector3(-0.18, 0.24, 0),
      new THREE.Vector3(-0.12, 0.1, 0),
    ]);
    const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 12, 0.015, 8, false), copper);
    g.add(handle);

    const spoutCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0.09, 0.14, 0),
      new THREE.Vector3(0.19, 0.24, 0),
      new THREE.Vector3(0.22, 0.34, 0),
    ]);
    const spout = new THREE.Mesh(new THREE.TubeGeometry(spoutCurve, 10, 0.014, 8, false), copper);
    g.add(spout);
  } else if (type === 'sabun') {
    const dishMat = new THREE.MeshStandardMaterial({
      color: 0x6f553c,
      roughness: 0.82,
      metalness: 0.05,
    });
    const soapMat = new THREE.MeshStandardMaterial({ color: 0xc4b98f, roughness: 0.52, metalness: 0.0 });
    const loofahMat = new THREE.MeshStandardMaterial({
      color: 0x9b8257,
      roughness: 0.96,
      metalness: 0.0,
    });

    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.13, 0.04, 14), dishMat);
    dish.position.y = 0.02;
    const soap = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.05, 0.08), soapMat);
    soap.position.set(-0.04, 0.055, 0);
    const lif = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.14, 10), loofahMat);
    lif.rotation.z = Math.PI / 2;
    lif.position.set(0.05, 0.06, 0.03);
    g.add(dish, soap, lif);
  } else if (type === 'kefen') {
    const clothMat = new THREE.MeshStandardMaterial({
      color: 0xeae5da,
      roughness: 0.88,
      metalness: 0.0,
    });
    const cordMat = new THREE.MeshStandardMaterial({ color: 0xb9aa90, roughness: 0.9, metalness: 0.0 });

    const bundle1 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.12, 0.34), clothMat);
    bundle1.position.y = 0.06;
    const bundle2 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.09, 0.3), clothMat);
    bundle2.position.set(0, 0.16, 0.01);
    bundle2.rotation.y = 0.05;
    const tie = new THREE.Mesh(new THREE.BoxGeometry(0.47, 0.21, 0.03), cordMat);
    tie.position.y = 0.105;
    g.add(bundle1, bundle2, tie);
  } else if (type === 'defter') {
    const coverMat = new THREE.MeshStandardMaterial({
      color: 0x3a2419,
      roughness: 0.78,
      metalness: 0.08,
    });
    const pagesMat = new THREE.MeshStandardMaterial({
      color: 0xd8ccb2,
      roughness: 0.92,
      metalness: 0.0,
    });
    const brassCorner = new THREE.MeshStandardMaterial({
      color: 0xa4803d,
      roughness: 0.35,
      metalness: 0.85,
    });

    const cover = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.035, 0.36), coverMat);
    cover.position.y = 0.018;
    const pages = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.026, 0.33), pagesMat);
    pages.position.set(0.01, 0.022, 0);
    const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.04, 0.08), brassCorner);
    clasp.position.set(0.14, 0.022, 0);
    g.add(cover, pages, clasp);
  } else if (type === 'kafur') {
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xaec2ba,
      roughness: 0.18,
      metalness: 0.05,
      transparent: true,
      opacity: 0.72,
    });
    const powderMat = new THREE.MeshStandardMaterial({
      color: 0xf4f2ec,
      roughness: 0.9,
      metalness: 0.0,
    });
    const corkMat = new THREE.MeshStandardMaterial({ color: 0x745438, roughness: 0.88, metalness: 0.0 });

    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.09, 0.2, 14), glassMat);
    jar.position.y = 0.1;
    const contents = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.075, 0.12, 12), powderMat);
    contents.position.y = 0.07;
    const cork = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.055, 0.05, 12), corkMat);
    cork.position.y = 0.215;
    g.add(jar, contents, cork);
  } else if (type === 'gulsuyu') {
    const towelMat = new THREE.MeshStandardMaterial({ color: 0xe3dfd2, roughness: 0.9, metalness: 0.0 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x628c74,
      roughness: 0.16,
      metalness: 0.08,
      transparent: true,
      opacity: 0.78,
    });
    const capMat = new THREE.MeshStandardMaterial({ color: 0xb28741, roughness: 0.32, metalness: 0.85 });

    const towel = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.28), towelMat);
    towel.position.y = 0.045;
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.24, 12), glassMat);
    bottle.position.set(0.04, 0.21, 0.02);
    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.032, 0.07, 10), glassMat);
    neck.position.set(0.04, 0.35, 0.02);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.03, 10), capMat);
    cap.position.set(0.04, 0.39, 0.02);
    g.add(towel, bottle, neck, cap);
  }

  return g;
}

export function createAbandonedHouse(
  textures: VillageTextures,
  craft: VillageCraft,
): AbandonedHouseRefs {
  const g = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stone,
    normalMap: textures.stoneNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.9,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    map: textures.plaster,
    normalMap: textures.plasterNormal,
    normalScale: new THREE.Vector2(0.75, 0.75),
    roughness: 0.88,
    color: 0xa39b8a,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.timber,
    normalMap: textures.timberNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.78,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.roof,
    normalMap: textures.roofNormal,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughness: 0.78,
    color: 0xb8a89d,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xa27e3d, roughness: 0.35, metalness: 0.85 });

  // Walk-in interior: X -3.0..+3.0 (6.0m), Z -2.8..+2.8 (5.6m), H 3.2m
  // Doorway faces East (+X) toward the main road!
  const rw = 6.0;
  const rd = 5.6;
  const rh = 3.2;

  const floor = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.16, rd), timberMat);
  floor.position.y = 0.08;
  floor.receiveShadow = true;
  g.add(floor);

  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.3, 0.2, rd + 0.3), timberMat);
  ceiling.position.y = rh + 0.1;
  g.add(ceiling);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.6, 1.9, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = rh + 1.05;
  roof.castShadow = true;
  g.add(roof);

  // Porch facing +X
  const porchFloor = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.14, 3.2), stoneMat);
  porchFloor.position.set(rw / 2 + 0.75, 0.07, 0);
  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.16, 3.4), timberMat);
  porchRoof.position.set(rw / 2 + 0.75, 2.75, 0);
  const pCol1 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.6, 8), timberMat);
  pCol1.position.set(rw / 2 + 1.4, 1.4, -1.4);
  const pCol2 = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 2.6, 8), timberMat);
  pCol2.position.set(rw / 2 + 1.4, 1.4, 1.4);
  g.add(porchFloor, porchRoof, pCol1, pCol2);

  // Walls (West, North, South solid; East has doorway Z -0.8..+0.8)
  const westW = new THREE.Mesh(new THREE.BoxGeometry(0.24, rh, rd), plasterMat);
  westW.position.set(-rw / 2, rh / 2, 0);
  const northW = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, 0.24), plasterMat);
  northW.position.set(0, rh / 2, -rd / 2);
  const southW = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, 0.24), plasterMat);
  southW.position.set(0, rh / 2, rd / 2);
  g.add(westW, northW, southW);

  const eastL = new THREE.Mesh(new THREE.BoxGeometry(0.24, rh, 2.0), plasterMat);
  eastL.position.set(rw / 2, rh / 2, -1.8);
  const eastR = new THREE.Mesh(new THREE.BoxGeometry(0.24, rh, 2.0), plasterMat);
  eastR.position.set(rw / 2, rh / 2, 1.8);
  const eastHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, rh - 2.25, 1.6), plasterMat);
  eastHead.position.set(rw / 2, 2.25 + (rh - 2.25) / 2, 0);
  g.add(eastL, eastR, eastHead);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(rw / 2, 0.16, -0.78);
  const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.1, 1.54), timberMat);
  doorMesh.position.set(0, 1.05, 0.77);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), brassMat);
  knob.position.set(0.08, 1.02, 1.36);
  doorPivot.add(doorMesh, knob);
  g.add(doorPivot);

  face(doorPivot, craft.door, 1.54, 2.1, 0.049, 1.05, 0.77, Math.PI / 2);
  for (const x of [-1.55, 1.45])
    craft.window(g, x, 1.84, rd / 2 + 0.124, 0.9, 1.19, 0, craft.shutters[2], x < 0);

  // Dusty wooden table & overturned stool + stone hearth
  const table = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.78, 1.5), timberMat);
  table.position.set(-1.3, 0.55, 0.4);
  g.add(table);

  const hearth = new THREE.Mesh(new THREE.BoxGeometry(1.2, 1.4, 1.6), stoneMat);
  hearth.position.set(-2.3, 0.86, -1.7);
  g.add(hearth);

  const emberLight = new THREE.PointLight(0xd96a2b, 2.1, 7.5, 1.7);
  emberLight.position.set(-1.5, 0.85, -1.7);
  g.add(emberLight);

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.55, 0.65), timberMat);
  chest.position.set(0.6, 0.43, -2.15);
  g.add(chest);

  const letterPaper = new THREE.Group();
  letterPaper.position.set(-1.15, 0.95, 0.52);
  const sheet = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.015, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xd9ceb2, roughness: 0.9 }),
  );
  letterPaper.add(sheet);
  g.add(letterPaper);

  const gulsuyuProp = createCopperEwerAndSoap('gulsuyu');
  gulsuyuProp.position.set(0.6, 0.71, -2.15);
  g.add(gulsuyuProp);

  bakeStaticChildrenByMaterial(
    g,
    new Set<THREE.Object3D>([doorPivot, emberLight, letterPaper, gulsuyuProp]),
  );

  return {
    group: g,
    doorPivot,
    emberLight,
    letterPaper,
    gulsuyuProp,
  };
}

export function createStreetLamp(): {
  group: THREE.Group;
  light: THREE.PointLight;
  bulbMat: THREE.MeshStandardMaterial;
} {
  const g = new THREE.Group();
  const bulbMat = new THREE.MeshStandardMaterial({
    color: 0xffd79a,
    emissive: 0xffaa44,
    emissiveIntensity: 2.1,
    roughness: 0.2,
  });

  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.15, 5.4, 8), lampWoodMat);
  pole.position.y = 2.7;
  g.add(pole);

  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 4.9, 0),
    new THREE.Vector3(0.45, 5.25, 0),
    new THREE.Vector3(0.95, 5.1, 0),
  ]);
  const arm = new THREE.Mesh(new THREE.TubeGeometry(armCurve, 10, 0.04, 8, false), lampIronMat);
  g.add(arm);

  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.18, 12), lampIronMat);
  hood.position.set(0.95, 5.05, 0);
  g.add(hood);

  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 10), bulbMat);
  bulb.position.set(0.95, 4.94, 0);
  g.add(bulb);

  const light = new THREE.PointLight(0xffb45c, 6.8, 19, 1.6);
  light.position.set(0.95, 4.78, 0);
  g.add(light);

  return { group: g, light, bulbMat };
}

export function createMosqueAndGasilhane(
  textures: VillageTextures,
  craft: VillageCraft,
  art: NightArt,
): GasilhaneRefs {
  const root = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stone,
    normalMap: textures.stoneNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.9,
    metalness: 0.03,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    map: textures.plaster,
    normalMap: textures.plasterNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.84,
    metalness: 0.02,
  });
  const tileMat = new THREE.MeshStandardMaterial({
    map: textures.tile,
    normalMap: textures.tileNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughnessMap: textures.tileRoughness,
    roughness: 0.72,
    metalness: 0.08,
  });
  // Gasilhane: weathered earthen plaster over a cool stone floor.
  const gasilWallMat = new THREE.MeshStandardMaterial({
    map: textures.earthenPlaster, normalMap: textures.wornPlasterNormal,
    normalScale: new THREE.Vector2(0.4, 0.4), roughness: 0.95,
  });
  const gasilFloorMat = new THREE.MeshStandardMaterial({
    map: textures.mortuaryTile, normalMap: textures.flagstoneNormal,
    normalScale: new THREE.Vector2(0.35, 0.35), color: 0xaaa7a0, roughness: 0.87,
  });
  const marbleMat = new THREE.MeshStandardMaterial({
    map: textures.marble,
    normalMap: textures.marbleNormal,
    normalScale: new THREE.Vector2(0.35, 0.35),
    roughness: 0.24,
    metalness: 0.05,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.timber,
    normalMap: textures.timberNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.72,
    metalness: 0.05,
  });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x2c3034, roughness: 0.62, metalness: 0.28 });
  const kiremitMat = new THREE.MeshStandardMaterial({
    map: textures.roof,
    normalMap: textures.roofNormal,
    normalScale: new THREE.Vector2(1.0, 1.0),
    roughness: 0.76,
    metalness: 0.05,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xc2984b, roughness: 0.28, metalness: 0.86 });

  // --- A. VILLAGE MOSQUE ---
  const mosqueGroup = new THREE.Group();
  mosqueGroup.position.set(0, 0, -5.7);

  // Prayer hall: the east wall has an actual opening, rather than a solid box.
  block(mosqueGroup, timberMat, 6.8, 0.16, 4.6, 0, 0.08, 0, 1.8);
  block(mosqueGroup, stoneMat, 0.18, 4.4, 4.6, -3.31, 2.2, 0, 2.2);
  for (const side of [-1, 1]) {
    block(mosqueGroup, stoneMat, 6.8, 4.4, 0.18, 0, 2.2, side * 2.21, 2.2);
    block(mosqueGroup, stoneMat, 0.18, 4.4, 1.55, 3.31, 2.2, side * 1.525, 2.2);
  }
  block(mosqueGroup, stoneMat, 0.18, 2.1, 1.5, 3.31, 3.35, 0, 2.2);
  block(mosqueGroup, craft.kilim, 5.8, 0.035, 3.6, 0, 0.18, 0);
  const mosqueDoorPivot = new THREE.Group();
  mosqueDoorPivot.position.set(3.4, 0.16, -0.75);
  block(mosqueDoorPivot, craft.door, 0.1, 2.26, 1.5, 0, 1.13, 0.75);
  mosqueGroup.add(mosqueDoorPivot);

  pitchedRoof(mosqueGroup, kiremitMat, kiremitMat, 7.55, 5.22, 4.43, 1.4, 1.48);
  block(mosqueGroup, timberMat, 7.5, 0.16, 5.19, 0, 4.4, 0);
  for (const z of [-1.3, 1.3]) craft.window(mosqueGroup, 3.42, 2.05, z, 0.82, 1.48, Math.PI / 2);

  const porchFloor = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.25, 4.66), stoneMat);
  porchFloor.position.set(4.5, 0.125, 0);
  porchFloor.receiveShadow = true;
  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.22, 4.9), timberMat);
  porchRoof.position.set(4.5, 3.1, 0);
  mosqueGroup.add(porchFloor, porchRoof);

  [-2.06, 0, 2.06].forEach((pz) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.13, 2.9, 10), timberMat);
    col.position.set(5.4, 1.65, pz);
    col.castShadow = true;
    mosqueGroup.add(col);
  });

  const chest = craft.chest(0.85, 0.55, 1.35);
  chest.position.set(4.2, 0.25, -0.5);
  chest.castShadow = true;
  mosqueGroup.add(chest);

  const minaret = new THREE.Group();
  minaret.position.set(3.2, 0, -2.05);
  const minPlinth = new THREE.Mesh(new THREE.CylinderGeometry(0.72, 0.85, 3.2, 8), stoneMat);
  minPlinth.position.y = 1.6;
  const minShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.58, 6.8, 12), stoneMat);
  minShaft.position.y = 6.5;
  const minBalcony = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.52, 0.55, 12), stoneMat);
  minBalcony.position.y = 9.9;
  const minUpper = new THREE.CylinderGeometry(0.36, 0.4, 2.2, 12);
  const minUpperMesh = new THREE.Mesh(minUpper, stoneMat);
  minUpperMesh.position.y = 11.2;
  const minCap = new THREE.Mesh(new THREE.ConeGeometry(0.44, 2.1, 12), roofMat);
  minCap.position.y = 13.3;
  const minFinial = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.75, 6), brassMat);
  minFinial.position.y = 14.65;
  minaret.add(minPlinth, minShaft, minBalcony, minUpperMesh, minCap, minFinial);
  mosqueGroup.add(minaret);

  root.add(mosqueGroup);

  // --- B. GASILHANE ---
  const gasilGroup = new THREE.Group();
  const rw = 6.8;
  const rd = 6.4;
  const rh = 3.4;

  const floor = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.16, rd + 1.2), gasilFloorMat);
  floor.position.set(0, 0.08, 0.6);
  floor.receiveShadow = true;
  gasilGroup.add(floor);

  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.3, 0.22, rd + 1.5), plasterMat);
  ceiling.position.set(0, rh + 0.11, 0.6);
  gasilGroup.add(ceiling);
  const extendedRoof = new THREE.Group();
  extendedRoof.position.z = 0.6;
  pitchedRoof(extendedRoof, kiremitMat, kiremitMat, rw + 0.86, rd + 2.02, rh + 0.2, 0.48, 1.52);
  block(extendedRoof, timberMat, rw + 0.81, 0.14, rd + 1.97, 0, rh + 0.16, 0);
  gasilGroup.add(extendedRoof);

  // Exterior Stone Entry Step & Rain Gutter Downspout on Gasilhane
  const gStep = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.15, 2.0), stoneMat);
  gStep.position.set(rw / 2 + 0.45, 0.075, 0);
  const gutterPipe = new THREE.Mesh(
    new THREE.CylinderGeometry(0.05, 0.05, rh + 0.2, 8),
    new THREE.MeshStandardMaterial({ color: 0x353b40, roughness: 0.45, metalness: 0.72 }),
  );
  gutterPipe.position.set(rw / 2 + 0.1, rh * 0.5, -rd / 2 + 0.18);
  gasilGroup.add(gStep, gutterPipe);

  // Exterior Hanging Porch Lantern over Gasilhane Door
  const lanternBracket = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.06, 0.08), brassMat);
  lanternBracket.position.set(rw / 2 + 0.25, 2.55, 1.18);
  const lanternGlass = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.06, 0.18, 8),
    new THREE.MeshStandardMaterial({ color: 0xffd79b, emissive: 0xff9f40, emissiveIntensity: 1.7 }),
  );
  lanternGlass.position.set(rw / 2 + 0.4, 2.38, 1.18);
  const porchLanternLight = new THREE.PointLight(0xffa74e, 3.2, 10, 1.7);
  porchLanternLight.position.set(rw / 2 + 0.49, 2.3, 1.18);
  gasilGroup.add(lanternBracket, lanternGlass, porchLanternLight);

  const northWall = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, 0.24), gasilWallMat);
  northWall.position.set(0, rh / 2, -rd / 2);
  northWall.receiveShadow = true;
  const southWall = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, 0.24), gasilWallMat);
  southWall.position.set(0, rh / 2, rd / 2 + 1.2);
  southWall.receiveShadow = true;
  gasilGroup.add(northWall, southWall);

  const eastLeft = new THREE.Mesh(new THREE.BoxGeometry(0.24, rh, 2.4), gasilWallMat);
  eastLeft.position.set(rw / 2, rh / 2, -2.0);
  const eastRight = new THREE.Mesh(new THREE.BoxGeometry(0.24, rh, 2.4), gasilWallMat);
  eastRight.position.set(rw / 2, rh / 2, 2.0);
  const eastHeader = new THREE.Mesh(new THREE.BoxGeometry(0.24, rh - 2.35, 1.6), gasilWallMat);
  eastHeader.position.set(rw / 2, 2.35 + (rh - 2.35) / 2, 0);
  gasilGroup.add(eastLeft, eastRight, eastHeader);
  block(gasilGroup, gasilWallMat, 0.24, rh, 1.2, rw / 2, rh / 2, rd / 2 + 0.6);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(rw / 2, 0.16, -0.78);
  const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.22, 1.54), timberMat);
  doorMesh.position.set(0, 1.11, 0.77);
  doorMesh.castShadow = true;
  const doorKnob = new THREE.Mesh(new THREE.TorusGeometry(0.052, 0.009, 6, 14), craft.metal);
  doorKnob.rotation.y = Math.PI / 2;
  doorKnob.position.set(0.061, 1.08, 1.15);
  const doorKnobIn = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), brassMat);
  doorKnobIn.position.set(-0.08, 1.05, 1.38);
  doorPivot.add(doorMesh, doorKnob, doorKnobIn);
  gasilGroup.add(doorPivot);
  craft.gasilEntry(gasilGroup, doorPivot, rw, rd, rh, gasilWallMat, 1.2);

  const westLeft = new THREE.Mesh(new THREE.BoxGeometry(0.24, rh, 2.3), gasilWallMat);
  westLeft.position.set(-rw / 2, rh / 2, -2.05);
  const westRight = new THREE.Mesh(new THREE.BoxGeometry(0.24, rh, 2.3), gasilWallMat);
  westRight.position.set(-rw / 2, rh / 2, 2.05);
  const westBelow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 1.55, 1.8), gasilWallMat);
  westBelow.position.set(-rw / 2, 0.775, 0);
  const westAbove = new THREE.Mesh(new THREE.BoxGeometry(0.24, rh - 2.65, 1.8), gasilWallMat);
  westAbove.position.set(-rw / 2, 2.65 + (rh - 2.65) / 2, 0);
  gasilGroup.add(westLeft, westRight, westBelow, westAbove);
  block(gasilGroup, gasilWallMat, 0.24, rh, 1.2, -rw / 2, rh / 2, rd / 2 + 0.6);

  const windowGlowMat = new THREE.MeshStandardMaterial({
    color: 0x3b4e63,
    emissive: 0x1a2634,
    emissiveIntensity: 0.85,
    roughness: 0.25,
    transparent: true,
    opacity: 0.72,
  });
  const windowGlowMesh = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.08, 1.76), windowGlowMat);
  windowGlowMesh.position.set(-rw / 2, 2.1, 0);
  gasilGroup.add(windowGlowMesh);

  const mullionH = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.05, 1.76), timberMat);
  mullionH.position.set(-rw / 2, 2.1, 0);
  const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.08, 0.05), timberMat);
  mullionV.position.set(-rw / 2, 2.1, 0);
  gasilGroup.add(mullionH, mullionV);

  const shutterPivot = new THREE.Group();
  shutterPivot.position.set(-rw / 2 + 0.16, 2.1, -0.88);
  const shutterBoard = new THREE.Mesh(new THREE.BoxGeometry(0.07, 1.12, 1.78), timberMat);
  shutterBoard.position.set(0, 0, 0.89);
  shutterPivot.add(shutterBoard);
  shutterPivot.rotation.y = Math.PI * 0.62;
  gasilGroup.add(shutterPivot);

  const windowShadowFigure = new THREE.Group();
  windowShadowFigure.position.set(-rw / 2 - 0.85, 1.45, 0);
  const shadowMat = new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.95 });
  const shTorso = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.34, 1.2, 8), shadowMat);
  const shHead = new THREE.Mesh(new THREE.SphereGeometry(0.21, 10, 10), shadowMat);
  shHead.position.y = 0.78;
  const shadowFallback = new THREE.Group();
  shadowFallback.add(shTorso, shHead);
  shadowFallback.position.y = 1.45;
  const watcher = watcherFigure(art, 'sis-gozcusu', shadowFallback).root;
  watcher.rotation.y = Math.PI / 2;
  watcher.position.y = -1.25;
  windowShadowFigure.add(watcher);
  windowShadowFigure.visible = false;
  gasilGroup.add(windowShadowFigure);

  const drainGroup = new THREE.Group();
  drainGroup.position.set(-1.9, 0.17, 2.0);
  const drainRim = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.38, 0.04, 16), stoneMat);
  const drainHole = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.24, 0.05, 14),
    new THREE.MeshStandardMaterial({ color: 0x0c0e0e, roughness: 0.9 }),
  );
  drainHole.position.y = 0.005;
  const grateBar1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.02, 0.03), brassMat);
  grateBar1.position.y = 0.03;
  const grateBar2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.02, 0.42), brassMat);
  grateBar2.position.y = 0.03;
  drainGroup.add(drainRim, drainHole, grateBar1, grateBar2);
  gasilGroup.add(drainGroup);

  // The menu reference has aged plaster above a low ceramic dado, not floor-to-ceiling tiles.
  const ceramic = new THREE.MeshStandardMaterial({ map: textures.mortuaryTile, color: 0xa9aaa6, roughness: 0.9 });
  const dado = 1.42;
  block(gasilGroup, ceramic, rw - 0.25, dado, 0.025, 0, dado / 2, -rd / 2 + 0.135, 2);
  block(gasilGroup, ceramic, rw - 0.25, dado, 0.025, 0, dado / 2, rd / 2 + 1.065, 2);
  for (const x of [-rw / 2 + 0.135, rw / 2 - 0.135]) {
    block(gasilGroup, ceramic, 0.025, dado, 2.25, x, dado / 2, -2, 2);
    block(gasilGroup, ceramic, 0.025, dado, 3.45, x, dado / 2, 2.6, 2);
  }
  block(gasilGroup, ceramic, 0.025, dado, 1.8, -rw / 2 + 0.135, dado / 2, 0, 2);
  // Exposed ceiling beams and hanging towels recall the opening-screen room.
  for (const z of [-2.1, 0.1, 2.3, 3.9])
    block(gasilGroup, timberMat, rw - 0.25, 0.16, 0.16, 0, rh - 0.1, z);
  const towelMat = new THREE.MeshStandardMaterial({ color: 0xa9a49a, roughness: 1, side: THREE.DoubleSide });
  block(gasilGroup, timberMat, 2.1, 0.08, 0.12, -1.75, 2.35, rd / 2 + 0.98);
  for (const x of [-2.45, -1.75, -1.05]) {
    const towel = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 0.94, 4, 4), towelMat);
    towel.position.set(x, 1.83, rd / 2 + 0.90);gasilGroup.add(towel);
  }
  // Shallow wall-mounted cupboards and stacks of folded linen, away from the slab.
  for (const x of [-1.8, -0.65]) {
    block(gasilGroup, craft.shutters[0], 1.0, 0.86, 0.26, x, 2.35, rd / 2 + 0.92, 1.4);
    block(gasilGroup, craft.metal, 0.03, 0.12, 0.035, x + 0.34, 2.35, rd / 2 + 0.77);
  }
  for (let i = 0; i < 3; i++)
    block(gasilGroup, craft.limestone, 0.55, 0.055, 0.3, -2.45, 0.76 + i * 0.06, rd / 2 + 0.84);

  // Folded linens and wash vessels sit on the upper shelves without narrowing the aisle.
  block(gasilGroup, craft.wood, 1.25, 0.08, 0.36, 2.35, 1.78, -rd / 2 + 0.28, 1);
  for (let i = 0; i < 3; i++)
    block(gasilGroup, craft.limestone, 0.35, 0.075, 0.22, 1.99 + i * 0.34, 1.86, -rd / 2 + 0.28);
  block(gasilGroup, craft.wood, 1.1, 0.08, 0.35, 2.35, 2.25, -rd / 2 + 0.28, 1);
  for (let i = 0; i < 3; i++) {
    const jar = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 0.24, 10), i === 1 ? brassMat : craft.limestone);
    jar.position.set(2.02 + i * 0.31, 2.41, -rd / 2 + 0.28);
    gasilGroup.add(jar);
  }

  // Folded white towels and small bottles on the existing shelf, like the reference.
  for (let i = 0; i < 4; i++)
    block(gasilGroup, craft.limestone, 0.35, 0.045, 0.25, 2.22, 1.87 + i * 0.045, -rd / 2 + 0.28);
  for (let i = 0; i < 4; i++) {
    const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.047, 0.16 + (i % 2) * 0.035, 8), craft.shutters[i % craft.shutters.length]);
    bottle.position.set(2.0 + i * 0.2, 2.42, -rd / 2 + 0.3);
    gasilGroup.add(bottle);
  }

  // Cupboards with actual inset doors. The row of candleholders sits on the LOW cabinet.
  for (const [x, y, w, h, depth] of [
    [-1.5, 2.35, 1.8, 1.1, 0.48],
    [1.5, 0.61, 1.8, 0.9, 0.56],
  ]) {
    const z = -rd / 2 + 0.4;
    block(gasilGroup, craft.shutters[0], w, h, depth, x, y, z, 1.2);
    for (const side of [-1, 1]) {
      block(
        gasilGroup,
        craft.wood,
        w * 0.477,
        h - 0.052,
        0.029,
        x + side * w * 0.25,
        y,
        z + depth / 2 + 0.013,
        1.15,
      );
      block(
        gasilGroup,
        craft.shutters[0],
        w * 0.399,
        h - 0.155,
        0.022,
        x + side * w * 0.25,
        y,
        z + depth / 2 + 0.032,
        1.28,
      );
      block(
        gasilGroup,
        craft.metal,
        0.031,
        0.096,
        0.034,
        x + side * 0.082,
        y - 0.068,
        z + depth / 2 + 0.055,
      );
    }
  }

  // Marble Teneşir Slab
  const tenesir = new THREE.Group();
  tenesir.position.set(0, 0.16, 0);

  const ped1 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.72, 0.9), stoneMat);
  ped1.position.set(-0.75, 0.36, 0);
  const ped2 = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.72, 0.9), stoneMat);
  ped2.position.set(0.75, 0.36, 0);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.14, 1.12), marbleMat);
  slab.position.set(0, 0.79, 0);
  slab.castShadow = true;
  slab.receiveShadow = true;

  tenesir.add(ped1, ped2, slab);
  const deceasedGroup = new THREE.Group();
  deceasedGroup.position.set(0, 0.862, 0);
  const pestemalMesh = preparationTowel(art);
  const kefenWrapGroup = funeralFigure(art, 'yolcu', false);
  pestemalMesh.visible = kefenWrapGroup.visible = false;
  deceasedGroup.add(pestemalMesh, kefenWrapGroup);
  tenesir.add(deceasedGroup);

  const basinGroup = new THREE.Group();
  basinGroup.position.set(0.25, 0.16, 1.05);
  const stool = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.35, 0.55), timberMat);
  stool.position.y = 0.175;
  const basinWall = new THREE.Mesh(
    new THREE.CylinderGeometry(0.28, 0.21, 0.24, 16, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xa66238,
      roughness: 0.32,
      metalness: 0.85,
      side: THREE.DoubleSide,
    }),
  );
  basinWall.position.y = 0.47;
  const basinBottom = new THREE.Mesh(
    new THREE.CircleGeometry(0.21, 16),
    new THREE.MeshStandardMaterial({ color: 0x8f522d, roughness: 0.4, metalness: 0.82 }),
  );
  basinBottom.rotation.x = -Math.PI / 2;
  basinBottom.position.y = 0.355;
  const basinWaterMesh = new THREE.Mesh(
    new THREE.CircleGeometry(0.255, 16),
    new THREE.MeshStandardMaterial({
      color: 0x45606b,
      roughness: 0.12,
      metalness: 0.22,
      transparent: true,
      opacity: 0.85,
    }),
  );
  basinWaterMesh.rotation.x = -Math.PI / 2;
  basinWaterMesh.position.y = 0.53;
  basinWaterMesh.visible = false;
  basinGroup.add(stool, basinWall, basinBottom, basinWaterMesh);
  gasilGroup.add(basinGroup);

  const vigilStand = new THREE.Group();
  vigilStand.position.set(-1.35, 0.16, -0.75);
  const standPed = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 0.92, 10), brassMat);
  standPed.position.y = 0.46;
  const candleBody = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.045, 0.22, 10),
    new THREE.MeshStandardMaterial({ color: 0xeae1c9, roughness: 0.7 }),
  );
  candleBody.position.y = 1.03;
  const vigilFlame = new THREE.Mesh(
    new THREE.ConeGeometry(0.025, 0.08, 8),
    new THREE.MeshBasicMaterial({ color: 0xffbe55 }),
  );
  vigilFlame.position.y = 1.18;
  vigilFlame.visible = false;
  const vigilLight = new THREE.PointLight(0xffa447, 0, 9, 1.8);
  vigilLight.position.set(0, 1.24, 0);
  vigilStand.add(standPed, candleBody, vigilFlame, vigilLight);
  gasilGroup.add(vigilStand);

  const ceilingCord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.55, 6), timberMat);
  ceilingCord.position.set(0, rh - 0.28, 0);
  const ceilingBulbMat = new THREE.MeshStandardMaterial({
    color: 0xffdfad,
    emissive: 0xffac55,
    emissiveIntensity: 1.4,
    roughness: 0.2,
  });
  const ceilingBulb = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 10), ceilingBulbMat);
  ceilingBulb.position.set(0, rh - 0.58, 0);
  const ceilingLight = new THREE.PointLight(0xffc27a, 6.2, 11, 1.5);
  ceilingLight.position.set(0, rh - 0.65, 0);
  gasilGroup.add(ceilingCord, ceilingBulb, ceilingLight);

  gasilGroup.add(tenesir);
  root.add(gasilGroup);

  bakeStaticChildrenByMaterial(
    root,
    new Set<THREE.Object3D>([
      doorPivot,
      mosqueDoorPivot,
      shutterPivot,
      windowGlowMesh,
      windowShadowFigure,
      vigilFlame,
      vigilLight,
      ceilingBulb,
      ceilingLight,
      porchLanternLight,
      deceasedGroup,
      basinWaterMesh,
      basinWall,
      basinBottom,
    ]),
  );

  return {
    group: root,
    doorPivot,
    mosqueDoorPivot,
    shutterPivot,
    windowGlowMesh,
    windowShadowFigure,
    vigilFlame,
    vigilLight,
    ceilingLight,
    ceilingBulbMat,
    porchLanternLight,
    deceasedGroup,
    pestemalMesh,
    kefenWrapGroup,
    basinWaterMesh,
    basinWall,
    basinBottom,
  };
}

export function createMuhtarHouse(textures: VillageTextures, craft: VillageCraft): MuhtarRefs {
  const g = new THREE.Group();

  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stone,
    normalMap: textures.stoneNormal,
    normalScale: new THREE.Vector2(0.95, 0.95),
    roughness: 0.9,
    metalness: 0.03,
  });
  const plasterMat = new THREE.MeshStandardMaterial({
    map: textures.plaster,
    normalMap: textures.plasterNormal,
    normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.85,
    metalness: 0.02,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.timber,
    normalMap: textures.timberNormal,
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.72,
    metalness: 0.06,
  });
  const kilimMat = new THREE.MeshStandardMaterial({
    map: textures.kilim,
    roughness: 0.92,
    metalness: 0.0,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.roof,
    normalMap: textures.roofNormal,
    normalScale: new THREE.Vector2(1.05, 1.05),
    roughness: 0.74,
    metalness: 0.05,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xba9246, roughness: 0.3, metalness: 0.85 });

  const rw = 6.4;
  const rd = 6.0;
  const rh = 3.2;

  const officeFloor = new THREE.MeshStandardMaterial({ map: textures.timber, normalMap: textures.timberNormal, color: 0x6d4e37, roughness: 0.9 });
  const floor = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.16, rd), officeFloor);
  floor.position.y = 0.08;
  floor.receiveShadow = true;
  g.add(floor);

  const porchFloor = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.14, 3.6), stoneMat);
  porchFloor.position.set(-rw / 2 - 0.9, 0.07, 0);
  const porchRoof = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.18, 3.8), timberMat);
  porchRoof.position.set(-rw / 2 - 0.9, 2.75, 0);
  const pCol1 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 2.6, 8), timberMat);
  pCol1.position.set(-rw / 2 - 1.7, 1.4, -1.6);
  const pCol2 = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 2.6, 8), timberMat);
  pCol2.position.set(-rw / 2 - 1.7, 1.4, 1.6);
  g.add(porchFloor, porchRoof, pCol1, pCol2);

  const rug = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 3.2), kilimMat);
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(0.2, 0.17, 0);
  rug.receiveShadow = true;
  g.add(rug);

  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.4, 0.2, rd + 0.4), timberMat);
  ceiling.position.y = rh + 0.1;
  g.add(ceiling);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.9, 1.9, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = rh + 1.1;
  roof.castShadow = true;
  g.add(roof);

  const eastW = new THREE.Mesh(new THREE.BoxGeometry(0.24, rh, rd), plasterMat);
  eastW.position.set(rw / 2, rh / 2, 0);
  const northW = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, 0.24), plasterMat);
  northW.position.set(0, rh / 2, -rd / 2);
  const southW = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, 0.24), plasterMat);
  southW.position.set(0, rh / 2, rd / 2);
  g.add(eastW, northW, southW);

  const officeWood = new THREE.MeshStandardMaterial({ map: textures.officePanel, color: 0xa18d7d, roughness: 0.86 });
  const wainEast = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.2, rd - 0.3), officeWood);
  wainEast.position.set(rw / 2 - 0.14, 0.72, 0);
  const wainNorth = new THREE.Mesh(new THREE.BoxGeometry(rw - 0.3, 1.2, 0.08), officeWood);
  wainNorth.position.set(0, 0.72, -rd / 2 + 0.14);
  g.add(wainEast, wainNorth);

  // Warm aged plaster is an interior lining, leaving the exterior untouched.
  const officePlaster = new THREE.MeshStandardMaterial({ map: textures.wornPlaster, color: 0xb9a079, roughness: 0.95 });
  block(g, officePlaster, rw - 0.3, rh - 1.37, 0.025, 0, (rh + 1.37) / 2, -rd / 2 + 0.135, 2);
  block(g, officePlaster, rw - 0.3, rh - 1.37, 0.025, 0, (rh + 1.37) / 2, rd / 2 - 0.135, 2);
  block(g, officePlaster, 0.025, rh - 1.37, rd - 0.3, rw / 2 - 0.135, (rh + 1.37) / 2, 0, 2);

  // Dark timber wainscoting, mouldings and inset panels from the office reference.
  block(g, officeWood, rw - 0.3, 1.16, 0.045, 0, 0.7, rd / 2 - 0.14, 2);
  for (const z of [-rd / 2 + 0.18, rd / 2 - 0.18]) {
    block(g, officeWood, rw - 0.28, 0.1, 0.12, 0, 1.32, z);
    for (let i = -3; i <= 3; i++)
      block(g, officeWood, 0.06, 1.02, 0.09, i * 0.82, 0.7, z);
  }
  block(g, officeWood, 0.1, 0.1, rd - 0.3, rw / 2 - 0.17, 1.32, 0);
  // An independent landscape frame complements the existing quest photograph.
  const landscapeMat = new THREE.MeshStandardMaterial({ map: textures.landscape, roughness: 0.9 });
  block(g, officeWood, 1.65, 0.9, 0.08, -1.6, 2.2, rd / 2 - 0.18);
  face(g, landscapeMat, 1.5, 0.75, -1.6, 2.2, rd / 2 - 0.23, Math.PI);
  block(g, officeWood, 0.08, 0.9, 1.6, rw / 2 - 0.18, 2.15, 0);
  face(g, landscapeMat, 1.45, 0.74, rw / 2 - 0.23, 2.15, 0, -Math.PI / 2);

  const westL = new THREE.Mesh(new THREE.BoxGeometry(0.24, rh, 2.2), plasterMat);
  westL.position.set(-rw / 2, rh / 2, -1.9);
  const westR = new THREE.Mesh(new THREE.BoxGeometry(0.24, rh, 2.2), plasterMat);
  westR.position.set(-rw / 2, rh / 2, 1.9);
  const westHead = new THREE.Mesh(new THREE.BoxGeometry(0.24, rh - 2.3, 1.6), plasterMat);
  westHead.position.set(-rw / 2, 2.3 + (rh - 2.3) / 2, 0);
  g.add(westL, westR, westHead);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-rw / 2, 0.16, -0.78);
  const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.15, 1.54), timberMat);
  doorMesh.position.set(0, 1.075, 0.77);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), brassMat);
  knob.position.set(-0.08, 1.02, 1.38);
  doorPivot.add(doorMesh, knob);
  g.add(doorPivot);

  face(doorPivot, craft.door, 1.54, 2.15, -0.049, 1.075, 0.77, -Math.PI / 2);
  craft.plate(g, 'MUHTARLIK', 1.28, 0.32, -rw / 2 - 0.124, 2.52, 0, -Math.PI / 2);
  for (const x of [-1.66, 1.42]) craft.window(g, x, 1.88, rd / 2 + 0.124, 1.03, 1.22);

  const desk = new THREE.Group();
  desk.position.set(1.2, 0.16, -0.2);
  const deskTop = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.09, 2.1), officeWood);
  deskTop.position.y = 0.78;
  const deskPed1 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.74, 0.55), officeWood);
  deskPed1.position.set(0, 0.37, -0.7);
  const deskPed2 = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.74, 0.55), officeWood);
  deskPed2.position.set(0, 0.37, 0.7);
  desk.add(deskTop, deskPed1, deskPed2);
  g.add(desk);

  const chair = new THREE.Group();
  chair.position.set(2.15, 0.16, -0.2);
  const fabricMat = new THREE.MeshStandardMaterial({ color: 0x6b201b, roughness: 0.85 });
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.12, 0.54), fabricMat);
  seat.position.y = 0.48;
  const back = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.65, 0.52), fabricMat);
  back.position.set(0.22, 0.82, 0);
  const chairLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.24, 0.45, 8), timberMat);
  chairLeg.position.y = 0.225;
  chair.add(seat, back, chairLeg);
  g.add(chair);

  const lampStand = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.12, 0.42, 10), brassMat);
  lampStand.position.set(1.4, 1.19, -0.95);
  const lampShade = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.2, 12, 1, true),
    new THREE.MeshStandardMaterial({
      color: 0xe3cf9e,
      emissive: 0x996528,
      emissiveIntensity: 0.75,
      side: THREE.DoubleSide,
    }),
  );
  lampShade.position.set(1.4, 1.44, -0.95);
  const deskLampLight = new THREE.PointLight(0xffad58, 4.8, 9.5, 1.6);
  deskLampLight.position.set(1.3, 1.32, -0.95);
  const deskLampFallback = new THREE.Group();
  deskLampFallback.add(lampStand, lampShade);
  g.add(deskLampFallback, deskLampLight);

  const notePaper = new THREE.Group();
  notePaper.position.set(0.98, 0.99, 0.12);
  const sheet = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.015, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xd9ceb2, roughness: 0.9 }),
  );
  const stamp = new THREE.Mesh(
    new THREE.CylinderGeometry(0.04, 0.04, 0.018, 12),
    new THREE.MeshStandardMaterial({ color: 0x7c201e, roughness: 0.8 }),
  );
  stamp.position.set(0.06, 0.005, 0.12);
  notePaper.add(sheet, stamp);
  g.add(notePaper);

  // Jandarma Crash Report Folder on South end of desk
  const crashFolder = new THREE.Group();
  crashFolder.position.set(1.02, 0.99, 0.62);
  const folderMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.025, 0.44),
    new THREE.MeshStandardMaterial({ color: 0x6b563c, roughness: 0.85 }),
  );
  const labelStrip = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.028, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xe3dac5, roughness: 0.9 }),
  );
  crashFolder.add(folderMesh, labelStrip);
  g.add(crashFolder);

  const camphorJar = createCopperEwerAndSoap('kafur');
  camphorJar.position.set(1.05, 0.99, -0.45);
  g.add(camphorJar);

  const wallPhotoFrame = new THREE.Group();
  wallPhotoFrame.position.set(0.4, 1.85, -rd / 2 + 0.16);
  const pFrame = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.86, 0.06), timberMat);
  const pImage = new THREE.Mesh(
    new THREE.PlaneGeometry(0.7, 0.7),
    new THREE.MeshStandardMaterial({ map: textures.photo, roughness: 0.75 }),
  );
  pImage.position.z = 0.035;
  wallPhotoFrame.add(pFrame, pImage);
  g.add(wallPhotoFrame);

  bakeStaticChildrenByMaterial(
    g,
    new Set<THREE.Object3D>([
      doorPivot,
      deskLampLight,
      deskLampFallback,
      camphorJar,
      notePaper,
      crashFolder,
      wallPhotoFrame,
    ]),
  );

  return {
    group: g,
    doorPivot,
    deskLampLight,
    deskLampFallback,
    camphorJar,
    notePaper,
    crashFolder,
    wallPhotoFrame,
  };
}

export function createHandCandle(): HandCandleRefs {
  const root = new THREE.Group();

  const brassMat = new THREE.MeshStandardMaterial({
    color: 0xb78b43,
    roughness: 0.32,
    metalness: 0.88,
  });
  const waxMat = new THREE.MeshStandardMaterial({
    color: 0xe6dcc4,
    roughness: 0.68,
    metalness: 0.0,
  });

  const saucer = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.065, 0.024, 14), brassMat);
  const handle = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.008, 8, 14), brassMat);
  handle.position.set(0.085, 0.015, 0);
  const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.16, 10), waxMat);
  wax.position.y = 0.09;
  const wick = new THREE.Mesh(
    new THREE.CylinderGeometry(0.003, 0.003, 0.02, 6),
    new THREE.MeshStandardMaterial({ color: 0x1a1512 }),
  );
  wick.position.y = 0.175;

  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.016, 0.055, 8),
    new THREE.MeshBasicMaterial({ color: 0xffbe55 }),
  );
  flame.position.y = 0.205;

  const light = new THREE.PointLight(0xffa748, 4.4, 13.5, 1.5);
  light.position.set(0, 0.25, -0.05);

  root.add(saucer, handle, wax, wick, flame, light);
  return { root, flame, light };
}

export function createKaraBasma(): KaraBasmaRefs {
  const root = new THREE.Group();
  const cloakMat = new THREE.MeshStandardMaterial({
    color: 0x0a0b0e,
    roughness: 0.96,
    metalness: 0.04,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0x8ea0b5 });

  const lowerSkirt = new THREE.Mesh(new THREE.ConeGeometry(0.58, 1.65, 9), cloakMat);
  lowerSkirt.position.y = 0.85;
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.36, 0.9, 8), cloakMat);
  torso.position.y = 1.55;
  const shoulders = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.22, 0.32), cloakMat);
  shoulders.position.y = 1.92;
  const hood = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.5, 8), cloakMat);
  hood.position.set(0, 2.2, 0.06);
  hood.rotation.x = 0.24;

  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.03, 0.95, 6), cloakMat);
  armL.position.set(-0.38, 1.48, 0.14);
  armL.rotation.z = 0.15;
  armL.rotation.x = -0.25;
  const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.03, 0.95, 6), cloakMat);
  armR.position.set(0.38, 1.48, 0.14);
  armR.rotation.z = -0.15;
  armR.rotation.x = -0.25;

  const eyeLeft = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), eyeMat);
  eyeLeft.position.set(-0.065, 2.08, 0.2);
  const eyeRight = new THREE.Mesh(new THREE.SphereGeometry(0.022, 6, 6), eyeMat);
  eyeRight.position.set(0.065, 2.08, 0.2);

  root.add(lowerSkirt, torso, shoulders, hood, armL, armR, eyeLeft, eyeRight);
  return {
    root,
    cloakParts: [lowerSkirt, torso, shoulders, hood, armL, armR],
    eyeLeft,
    eyeRight,
  };
}

export function createUtilityPole(textures: VillageTextures): {
  group: THREE.Group;
  wireAttachY: number;
} {
  const g = new THREE.Group();
  const { darkTimberMat: woodMat, ironMat, ceramicMat } = getSharedVillageMaterials(textures);

  const poleH = 7.4;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, poleH, 8), woodMat);
  pole.position.y = poleH * 0.5;
  g.add(pole);

  const crossArm = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.1, 0.1), woodMat);
  crossArm.position.set(0, poleH - 0.55, 0);
  g.add(crossArm);

  const braceL = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.55, 0.04), ironMat);
  braceL.position.set(-0.28, poleH - 0.78, 0.05);
  braceL.rotation.z = -0.58;
  const braceR = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.55, 0.04), ironMat);
  braceR.position.set(0.28, poleH - 0.78, 0.05);
  braceR.rotation.z = 0.58;
  g.add(braceL, braceR);

  [-0.5, 0.5].forEach((ix) => {
    const ins = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.048, 0.14, 8), ceramicMat);
    ins.position.set(ix, poleH - 0.44, 0);
    g.add(ins);
  });

  bakeStaticChildrenByMaterial(g);
  return { group: g, wireAttachY: poleH - 0.4 };
}

export function createFirewoodStack(textures: VillageTextures): THREE.Group {
  const g = new THREE.Group();
  const { darkTimberMat: barkMat, cutWoodMat: cutMat } = getSharedVillageMaterials(textures);

  const rackBase = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.07, 0.56), barkMat);
  rackBase.position.y = 0.035;
  g.add(rackBase);

  const logGeo = new THREE.CylinderGeometry(0.095, 0.1, 0.52, 7, 1, true);
  const capGeo = new THREE.CircleGeometry(0.095, 7);

  for (let row = 0; row < 4; row++) {
    const cols = row % 2 === 0 ? 5 : 4;
    for (let c = 0; c < cols; c++) {
      const lx = (c - (cols - 1) * 0.5) * 0.24;
      const ly = 0.16 + row * 0.18;
      const log = new THREE.Mesh(logGeo, barkMat);
      log.rotation.x = Math.PI / 2;
      log.position.set(lx, ly, 0);
      const capF = new THREE.Mesh(capGeo, cutMat);
      capF.position.set(lx, ly, 0.26);
      const capB = new THREE.Mesh(capGeo, cutMat);
      capB.rotation.y = Math.PI;
      capB.position.set(lx, ly, -0.26);
      g.add(log, capF, capB);
    }
  }

  bakeStaticChildrenByMaterial(g);
  return g;
}

export function createVillageBench(craft: VillageCraft): THREE.Group {
  const g = new THREE.Group();
  for (const s of [-1, 1]) {
    block(g, craft.limestone, 0.24, 0.31, 0.46, s * 0.64, 0.155, 0, 0.6);
    block(g, craft.wood, 0.15, 0.094, 0.49, s * 0.64, 0.356, 0);
    block(g, craft.wood, 1.78, 0.074, 0.205, 0, 0.439, s * 0.119);
    for (const x of [-0.64, 0.64]) block(g, craft.metal, 0.019, 0.006, 0.019, x, 0.478, s * 0.119);
  }
  block(g, craft.wood, 1.45, 0.092, 0.084, 0, 0.3, 0);
  bakeStaticChildrenByMaterial(g);
  return g;
}

export function createStoneCourtyardWall(
  textures: VillageTextures,
  craft: VillageCraft,
  length: number,
  withGate = false,
): THREE.Group {
  const g = new THREE.Group();
  const { timberMat } = getSharedVillageMaterials(textures);
  const { masonry, limestone } = craft;
  const coping = (len: number, center: number) => {
    const count = Math.ceil(len / 0.86),
      width = len / count;
    for (let i = 0; i < count; i++)
      block(
        g,
        limestone,
        0.66,
        0.12,
        width - 0.015,
        0,
        1.2 + (i % 3) * 0.006,
        center - len / 2 + (i + 0.5) * width,
        0.8,
      );
  };
  if (!withGate) {
    block(g, masonry, 0.55, 1.23, length, 0, 0.535, 0, 2.2);
    coping(length + 0.08, 0);
  } else {
    const segLen = (length - 1.4) / 2;
    for (const dir of [-1, 1]) {
      const z = dir * (0.7 + segLen / 2);
      block(g, masonry, 0.55, 1.23, segLen, 0, 0.535, z, 2.2);
      coping(segLen + 0.04, z);
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.48, 0.22), timberMat);
      post.position.set(0, 0.74, dir * 0.72);
      g.add(post);
    }

    // Half-ajar weathered wooden gate leaf
    const gate = new THREE.Mesh(new THREE.BoxGeometry(0.08, 1.08, 1.28), timberMat);
    gate.position.set(0.62, 0.62, -0.64);
    gate.rotation.y = Math.PI / 2 - 0.06;
    g.add(gate);
  }

  bakeStaticChildrenByMaterial(g);
  return g;
}

export function createClayJug(t: VillageTextures): THREE.Group {
  const g = new THREE.Group();
  const clayMat = new THREE.MeshStandardMaterial({
    color: 0xa76d51,
    map: t.clay,
    roughness: 0.87,
    metalness: 0.02,
  });
  const pts = [
    new THREE.Vector2(0, 0),
    new THREE.Vector2(0.09, 0),
    new THREE.Vector2(0.15, 0.16),
    new THREE.Vector2(0.13, 0.28),
    new THREE.Vector2(0.05, 0.37),
    new THREE.Vector2(0.057, 0.412),
    new THREE.Vector2(0.068, 0.431),
    new THREE.Vector2(0.066, 0.442),
    new THREE.Vector2(0.051, 0.441),
    new THREE.Vector2(0.045, 0.38),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), clayMat);
  const handleCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.06, 0.39, 0),
    new THREE.Vector3(0.16, 0.34, 0),
    new THREE.Vector3(0.14, 0.22, 0),
  ]);
  const handle = new THREE.Mesh(new THREE.TubeGeometry(handleCurve, 10, 0.015, 6, false), clayMat);
  g.add(body, handle);
  return g;
}

export interface ClinicRefs {
  group: THREE.Group;
  doorPivot: THREE.Group;
  examLight: THREE.PointLight;
  autopsyBody: AutopsyBodyRefs;
}

export function createClinicBuilding(
  textures: VillageTextures,
  craft: VillageCraft,
  art: NightArt,
): ClinicRefs {
  const g = new THREE.Group();
  const plasterMat = new THREE.MeshStandardMaterial({
    map: textures.plaster,
    normalMap: textures.plasterNormal,
    color: 0xc8c3b8,
    roughness: 0.84,
  });
  const tileMat = new THREE.MeshStandardMaterial({
    map: textures.tile,
    normalMap: textures.tileNormal,
    roughnessMap: textures.tileRoughness,
    color: 0xb6c4bf,
    roughness: 0.48,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.timber,
    normalMap: textures.timberNormal,
    roughness: 0.78,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.roof,
    normalMap: textures.roofNormal,
    roughness: 0.72,
  });
  const steelMat = new THREE.MeshStandardMaterial({
    color: 0x9aa4ab,
    roughness: 0.25,
    metalness: 0.88,
  });
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xb48c48, roughness: 0.35, metalness: 0.82 });

  const rw = 7.4;
  const rd = 6.6;
  const rh = 3.4;

  const floor = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.16, rd), tileMat);
  floor.position.y = 0.08;
  floor.receiveShadow = true;
  g.add(floor);

  const step = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.14, 2.4), plasterMat);
  step.position.set(-rw / 2 - 0.7, 0.07, 0);
  g.add(step);

  const ceiling = new THREE.Mesh(new THREE.BoxGeometry(rw + 0.4, 0.2, rd + 0.4), plasterMat);
  ceiling.position.y = rh + 0.1;
  g.add(ceiling);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(5.6, 2.0, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = rh + 1.15;
  roof.castShadow = true;
  g.add(roof);

  // Walls (Doorway on West wall x = -rw/2, z: -0.8..0.8)
  const eastW = new THREE.Mesh(new THREE.BoxGeometry(0.24, rh, rd), tileMat);
  eastW.position.set(rw / 2, rh / 2, 0);
  const northW = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, 0.24), tileMat);
  northW.position.set(0, rh / 2, -rd / 2);
  const southW = new THREE.Mesh(new THREE.BoxGeometry(rw, rh, 0.24), tileMat);
  southW.position.set(0, rh / 2, rd / 2);
  const westL = new THREE.Mesh(new THREE.BoxGeometry(0.24, rh, 2.5), plasterMat);
  westL.position.set(-rw / 2, rh / 2, -2.05);
  const westR = new THREE.Mesh(new THREE.BoxGeometry(0.24, rh, 2.5), plasterMat);
  westR.position.set(-rw / 2, rh / 2, 2.05);
  const westTop = new THREE.Mesh(new THREE.BoxGeometry(0.24, rh - 2.3, 1.6), plasterMat);
  westTop.position.set(-rw / 2, 2.3 + (rh - 2.3) / 2, 0);
  g.add(eastW, northW, southW, westL, westR, westTop);

  craft.plate(g, 'SAĞLIK OCAĞI', 1.64, 0.41, -rw / 2 - 0.124, 2.75, 0, -Math.PI / 2);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-rw / 2, 0.16, -0.78);
  const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.15, 1.54), timberMat);
  doorMesh.position.set(0, 1.075, 0.77);
  const knob = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 8), brassMat);
  knob.position.set(-0.08, 1.02, 1.38);
  doorPivot.add(doorMesh, knob);
  g.add(doorPivot);

  // Stainless steel autopsy table holding Case II (Şoför Mahmut)
  const tableBase = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.74, 0.72), steelMat);
  tableBase.position.set(0.4, 0.53, 0);
  const tableTop = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.08, 1.05), steelMat);
  tableTop.position.set(0.4, 0.94, 0);
  tableTop.castShadow = true;
  tableTop.receiveShadow = true;
  g.add(tableBase, tableTop);

  const autopsyBody = createAutopsyCadaverOverlay('case_mahmut', art, -0.822);
  autopsyBody.group.position.set(0.4, 0.982, 0);
  g.add(autopsyBody.group);

  // Overhead cold clinical exam lamp
  const lampBar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.05, 8), steelMat);
  lampBar.position.set(0.4, 2.85, 0);
  const lampHood = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.36, 0.16, 14), steelMat);
  lampHood.position.set(0.4, 2.32, 0);
  const examLight = new THREE.PointLight(0xd9eff7, 6.4, 11.5, 1.5);
  examLight.position.set(0.4, 2.18, 0);
  g.add(lampBar, lampHood, examLight);

  // Side medical shelf
  const shelf = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.35, 0.48), steelMat);
  shelf.position.set(0.5, 0.84, -rd / 2 + 0.42);
  g.add(shelf);
  const enamel = new THREE.MeshStandardMaterial({ color: 0x626e66, roughness: 0.62, metalness: 0.2 });
  const labelStock = new THREE.MeshStandardMaterial({ color: 0xe5d4b4, roughness: 0.92 });
  for (const side of [-1, 1]) {
    const sx = 0.5 + side * 0.515;
    block(g, enamel, 0.96, 1.25, 0.036, sx, 0.84, -rd / 2 + 0.672);
    block(g, craft.metal, 0.22, 0.1, 0.023, sx, 1.16, -rd / 2 + 0.697);
    block(g, labelStock, 0.184, 0.076, 0.012, sx, 1.16, -rd / 2 + 0.713);
    for (let i = 0; i < 4; i++)
      block(g, steelMat, 0.51, 0.019, 0.019, sx, 0.59 + i * 0.057, -rd / 2 + 0.695);
    block(g, craft.metal, 0.04, 0.13, 0.041, 0.5 + side * 0.116, 0.57, -rd / 2 + 0.712);
  }

  bakeStaticChildrenByMaterial(g, new Set<THREE.Object3D>([doorPivot, examLight, autopsyBody.group]));

  return { group: g, doorPivot, examLight, autopsyBody };
}

export interface MillAndBridgeRefs {
  bridgeGroup: THREE.Group;
  millGroup: THREE.Group;
  doorPivot: THREE.Group;
  wheelPivot: THREE.Group;
  ledgerPaper: THREE.Group;
  herbPatch: THREE.Group;
  lanternLight: THREE.PointLight;
}

export function createWatermillAndBridge(textures: VillageTextures, bridgeFinish: 'wood' | 'stone' = 'wood'): MillAndBridgeRefs {
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stone,
    normalMap: textures.stoneNormal,
    roughness: 0.9,
  });
  const woodMat = new THREE.MeshStandardMaterial({
    map: textures.timber,
    normalMap: textures.timberNormal,
    roughness: 0.82,
  });
  const roofMat = new THREE.MeshStandardMaterial({
    map: textures.roof,
    normalMap: textures.roofNormal,
    roughness: 0.74,
  });

  // 1. Wooden & Stone Stream Bridge (spanning ~6.6m across stream at x=-24, z=8)
  const bridgeGroup = new THREE.Group();
  const bridgeMat=bridgeFinish==='stone'?stoneMat:woodMat;
  const deck = bridgeFinish==='stone'
    ? block(bridgeGroup,bridgeMat,6.8,.22,3.2,0,.28,0,1.8)
    : new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.22, 3.2), bridgeMat);
  deck.position.y = 0.28;
  deck.castShadow = true;
  deck.receiveShadow = true;
  if(bridgeFinish!=='stone')bridgeGroup.add(deck);

  [-1.5, 1.5].forEach((rz) => {
    if(bridgeFinish==='stone') {
      block(bridgeGroup,stoneMat,6.8,.72,.22,0,.75,rz,1.8);
      block(bridgeGroup,stoneMat,6.8,.12,.34,0,1.17,rz,1.8);
    } else {
      const rail = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.1, 0.1), bridgeMat);
      rail.position.set(0, 1.05, rz);bridgeGroup.add(rail);
      [-3.1, -1.5, 0, 1.5, 3.1].forEach((px) => {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.95, 0.14), bridgeMat);
        post.position.set(px, 0.72, rz);bridgeGroup.add(post);
      });
    }
  });

  [-3.25, 3.25].forEach((ax) => {
    const abutment = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.9, 3.5), stoneMat);
    // Keep the stone abutment below the deck and its approach slopes.
    abutment.position.set(ax, bridgeFinish === 'stone' ? -0.17 : -0.05, 0);
    bridgeGroup.add(abutment);
  });

  // 2. Walk-in Eski Su Değirmeni (Old Watermill)
  const millGroup = new THREE.Group();
  const rw = 6.2;
  const rd = 5.8;
  const rh = 3.2;

  const floor = new THREE.Mesh(new THREE.BoxGeometry(rw, 0.16, rd), woodMat);
  floor.position.y = 0.08;
  floor.receiveShadow = true;
  millGroup.add(floor);
  // The pitched exterior is front-sided; a ceiling prevents seeing the sky from inside.
  const ceiling=new THREE.Mesh(new THREE.BoxGeometry(rw,.12,rd),woodMat);
  ceiling.position.y=rh-.06;millGroup.add(ceiling);

  // Metre-scaled UVs prevent a single stone or plank being stretched across a wall.
  block(millGroup,stoneMat,.26,rh,rd,-rw/2,rh/2,0,2.0);
  block(millGroup,stoneMat,rw,rh,.26,0,rh/2,-rd/2,2.0);
  block(millGroup,woodMat,rw,rh,.26,0,rh/2,rd/2,1.5);
  for(const z of [-1.85,1.85])block(millGroup,woodMat,.24,rh,2.1,rw/2,rh/2,z,1.5);
  block(millGroup,woodMat,.24,rh-2.3,1.6,rw/2,2.3+(rh-2.3)/2,0,1.5);

  // Uneven tiled eaves and a long ridge, rather than a pyramidal placeholder.
  pitchedRoof(millGroup, roofMat, roofMat, rw + 0.65, rd + 0.65, rh, 0.9, 1.45);
  block(millGroup, woodMat, rw + 0.5, 0.13, 0.16, 0, rh, rd / 2 + 0.18, 1.8);
  block(millGroup, woodMat, rw + 0.5, 0.13, 0.16, 0, rh, -rd / 2 - 0.18, 1.8);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(rw / 2, 0.16, -0.78);
  const doorMesh = new THREE.Mesh(new THREE.BoxGeometry(0.09, 2.15, 1.54), woodMat);
  doorMesh.position.set(0, 1.075, 0.77);
  doorPivot.add(doorMesh);
  millGroup.add(doorPivot);

  // Rotating Wooden Waterwheel on East/Stream flank
  const wheelPivot = new THREE.Group();
  wheelPivot.position.set(rw / 2 + 0.5, 1.35, 2.2);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.11, 8, 20), woodMat);
  rim.rotation.y = Math.PI / 2;
  wheelPivot.add(rim);
  for (let i = 0; i < 8; i++) {
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.65, 0.16), woodMat);
    spoke.rotation.x = (i / 8) * Math.PI;
    wheelPivot.add(spoke);
  }
  // Twin rings and paddles share the existing animated wheel pivot.
  const farRim = new THREE.Mesh(new THREE.TorusGeometry(1.35, 0.085, 6, 20), woodMat);
  farRim.rotation.y = Math.PI / 2;
  farRim.position.x = 0.32;
  wheelPivot.add(farRim);
  for (let i = 0; i < 12; i++) {
    const angle = i * Math.PI * 2 / 12;
    const paddle = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.27, 0.12), woodMat);
    paddle.position.set(0.16, Math.cos(angle) * 1.26, Math.sin(angle) * 1.26);
    paddle.rotation.x = angle;
    wheelPivot.add(paddle);
  }
  millGroup.add(wheelPivot);

  // Flour sacks & millstone inside + Ledger Paper
  const millstone = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 0.34, 16), stoneMat);
  millstone.position.set(-1.3, 0.33, -1.1);
  const crateDesk = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.78, 0.8), woodMat);
  crateDesk.position.set(-1.5, 0.55, 1.1);
  millGroup.add(millstone, crateDesk);

  const ledgerPaper = new THREE.Group();
  ledgerPaper.position.set(-1.5, 0.96, 1.1);
  const sheet = new THREE.Mesh(
    new THREE.BoxGeometry(0.36, 0.03, 0.44),
    new THREE.MeshStandardMaterial({ color: 0xc9be9f, roughness: 0.9 }),
  );
  ledgerPaper.add(sheet);
  millGroup.add(ledgerPaper);

  // Toxic Boğanak herb patch beside stream bank
  const herbPatch = new THREE.Group();
  herbPatch.position.set(rw / 2 + 1.8, 0.04, -1.8);
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x263b22, roughness: 0.88 });
  const berryMat = new THREE.MeshStandardMaterial({
    color: 0x4b1d52,
    emissive: 0x200926,
    emissiveIntensity: 0.45,
    roughness: 0.45,
  });
  for (let i = 0; i < 5; i++) {
    const st = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.42, 6), stemMat);
    st.position.set((i - 2) * 0.14, 0.21, (i % 2) * 0.14);
    const fl = new THREE.Mesh(new THREE.SphereGeometry(0.055, 7, 7), berryMat);
    fl.position.set((i - 2) * 0.14, 0.4, (i % 2) * 0.14);
    herbPatch.add(st, fl);
  }
  millGroup.add(herbPatch);

  const lanternLight = new THREE.PointLight(0xffa94f, 4.2, 10, 1.6);
  lanternLight.position.set(0, 2.5, 0);
  millGroup.add(lanternLight);

  bakeStaticChildrenByMaterial(bridgeGroup);
  bakeStaticChildrenByMaterial(
    millGroup,
    new Set<THREE.Object3D>([doorPivot, wheelPivot, ledgerPaper, herbPatch, lanternLight]),
  );

  return { bridgeGroup, millGroup, doorPivot, wheelPivot, ledgerPaper, herbPatch, lanternLight };
}

export interface CemeteryCryptRefs {
  group: THREE.Group;
  doorPivot: THREE.Group;
  autopsyBody: AutopsyBodyRefs;
  vaultLight: THREE.PointLight;
}

export function createCemeteryHillAndCrypt(textures: VillageTextures, art: NightArt): CemeteryCryptRefs {
  const group = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({
    map: textures.stone,
    normalMap: textures.stoneNormal,
    roughness: 0.92,
  });
  const timberMat = new THREE.MeshStandardMaterial({
    map: textures.timber,
    normalMap: textures.timberNormal,
    roughness: 0.82,
  });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x282c31, roughness: 0.42, metalness: 0.85 });

  // Outer low stone graveyard walls
  const northFence = new THREE.Mesh(new THREE.BoxGeometry(12.5, 0.9, 0.45), stoneMat);
  northFence.position.set(0, 0.45, -6.5);
  const westFence = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.9, 13.0), stoneMat);
  westFence.position.set(-6.2, 0.45, 0);
  group.add(northFence, westFence);

  // Additional Ottoman stone steles + freshly dug grave mound
  CEMETERY_GRAVES.forEach(([gx, gz], idx) => {
    // Cut stone rather than a whole masonry-wall photograph stretched over each small marker.
    const graveMat = getSharedVillageMaterials(textures).graveStoneMat;
    block(group, graveMat, 0.52, 0.16, 1.35, gx, 0.08, gz, 1.4);
    const h = 1.05 + (idx % 3) * 0.18;
    const stele = block(group, graveMat, 0.32, h, 0.13, gx, 0.16 + h / 2, gz - 0.52, 1.4);
    stele.rotation.z = (idx % 2 === 0 ? 1 : -1) * 0.04;
    // Rounded tops and shallow carved lines are part of the same grave footprint.
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), graveMat);
    cap.scale.set(1, 0.65, 0.4);
    cap.position.set(gx, 0.16 + h, gz - 0.52);
    group.add(cap);
    for (let line = 0; line < 3; line++)
      block(group, timberMat, 0.18 - line * 0.02, 0.012, 0.01, gx, 0.16 + h * (0.68 - line * 0.1), gz - 0.585);
  });

  // Freshly dug grave mound + pit
  const mound = new THREE.Mesh(
    new THREE.CylinderGeometry(0.42, 0.58, 1.65, 8),
    new THREE.MeshStandardMaterial({ color: 0x2b2016, roughness: 0.96 }),
  );
  mound.rotation.x = Math.PI / 2;
  mound.scale.set(1.2, 1, 0.42);
  mound.position.set(3.2, 0.14, 0.4);
  group.add(mound);

  // Walk-in Taş Mahzen (Stone Morgue Vault) at local (0, 0, -2.5) facing South (+Z)
  const crypt = new THREE.Group();
  crypt.position.set(1.6, 0, -3.2);
  const cw = 4.6;
  const cd = 4.8;
  const ch = 2.8;

  const cFloor = new THREE.Mesh(new THREE.BoxGeometry(cw, 0.14, cd), stoneMat);
  cFloor.position.y = 0.07;
  const cBack = new THREE.Mesh(new THREE.BoxGeometry(cw, ch, 0.34), stoneMat);
  cBack.position.set(0, ch / 2, -cd / 2);
  const cLeft = new THREE.Mesh(new THREE.BoxGeometry(0.34, ch, cd), stoneMat);
  cLeft.position.set(-cw / 2, ch / 2, 0);
  const cRight = new THREE.Mesh(new THREE.BoxGeometry(0.34, ch, cd), stoneMat);
  cRight.position.set(cw / 2, ch / 2, 0);
  const cFrontL = new THREE.Mesh(new THREE.BoxGeometry(1.5, ch, 0.34), stoneMat);
  cFrontL.position.set(-1.55, ch / 2, cd / 2);
  const cFrontR = new THREE.Mesh(new THREE.BoxGeometry(1.5, ch, 0.34), stoneMat);
  cFrontR.position.set(1.55, ch / 2, cd / 2);
  const cFrontHead = new THREE.Mesh(new THREE.BoxGeometry(1.6, ch - 2.15, 0.34), stoneMat);
  cFrontHead.position.set(0, 2.15 + (ch - 2.15) / 2, cd / 2);
  const cRoof = new THREE.Mesh(new THREE.BoxGeometry(cw + 0.5, 0.32, cd + 0.5), stoneMat);
  cRoof.position.y = ch + 0.16;
  crypt.add(cFloor, cBack, cLeft, cRight, cFrontL, cFrontR, cFrontHead, cRoof);

  const doorPivot = new THREE.Group();
  doorPivot.position.set(-0.75, 0.14, cd / 2);
  const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.08, 0.1), timberMat);
  doorLeaf.position.set(0.75, 1.04, 0);
  const bar = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 0.13), ironMat);
  bar.position.set(0.75, 1.1, 0);
  doorPivot.add(doorLeaf, bar);
  crypt.add(doorPivot);

  // Basalt slab inside crypt holding Case III (İsimsiz Yolcu)
  const slab = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.78, 1.02), stoneMat);
  slab.position.set(0, 0.53, -0.35);
  crypt.add(slab);

  const autopsyBody = createAutopsyCadaverOverlay('case_unknown', art, -0.782);
  autopsyBody.group.position.set(0, 0.922, -0.35);
  crypt.add(autopsyBody.group);

  const vaultLight = new THREE.PointLight(0xa5c3d4, 3.6, 8.5, 1.5);
  vaultLight.position.set(0, 2.35, -0.2);
  crypt.add(vaultLight);

  group.add(crypt);
  bakeStaticChildrenByMaterial(
    group,
    new Set<THREE.Object3D>([doorPivot, autopsyBody.group, vaultLight]),
  );
  return { group, doorPivot, autopsyBody, vaultLight };
}

export interface WreckedMinibusRefs {
  group: THREE.Group;
  hazardLight: THREE.PointLight;
  manifestPaper: THREE.Group;
}

export function createWreckedMinibus(textures: VillageTextures): WreckedMinibusRefs {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0x9a9b8d, map: textures.plaster, roughness: .83, metalness: .16 });
  const fadedMat = new THREE.MeshStandardMaterial({ color: 0x78796d, roughness: .92, metalness: .12 });
  const stripeMat = new THREE.MeshStandardMaterial({ color: 0x8b4939, roughness: .88, metalness: .08 });
  const rustMat = new THREE.MeshStandardMaterial({ color: 0x513326, roughness: .94, metalness: .28 });
  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x242321, roughness: .88, metalness: .34 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x243138, roughness: .24, metalness: .08, transparent: true, opacity: .76 });
  const tireMat = new THREE.MeshStandardMaterial({ color: 0x131415, roughness: .96 });
  const hubMat = new THREE.MeshStandardMaterial({ color: 0x66645d, roughness: .68, metalness: .62 });
  const lampMat = new THREE.MeshStandardMaterial({ color: 0xb9a46d, emissive: 0x533819, emissiveIntensity: .45, roughness: .42 });
  const steelMat = new THREE.MeshStandardMaterial({ color: 0x53565a, roughness: .66, metalness: .76 });
  const box = (parent: THREE.Object3D, material: THREE.Material, size: [number, number, number], at: [number, number, number], rz = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size), material);
    mesh.position.set(...at); mesh.rotation.z = rz; mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  };

  // A torn guardrail, bent uprights and fragments mark the point of impact.
  const railA = box(group, steelMat, [2.55, .13, .09], [-2.05, .55, -2.1], -.2); railA.rotation.y = .3;
  const railB = box(group, steelMat, [1.65, .13, .09], [-4.05, .36, -2.28], .14); railB.rotation.y = -.2;
  box(group, steelMat, [.10, .72, .12], [-3.7, .35, -2.2], -.12);
  const post = box(group, steelMat, [.12, .68, .12], [-1.1, .34, -2.5], .43); post.rotation.x = .35;
  box(group, rustMat, [.34, .05, .15], [-2.55, .08, 2.12], -.28);
  box(group, fadedMat, [.24, .035, .1], [1.9, .06, -1.72], .44);

  const bus = new THREE.Group();
  bus.name = 'Kaza yapmış eski minibüs';
  bus.rotation.set(.12, -.42, -.24); bus.position.set(.4, .28, .6);
  box(bus, bodyMat, [4.3, .94, 1.92], [0, .76, 0]);
  for (const side of [-1, 1]) {
    const z = side * .99;
    box(bus, darkMetal, [4.05, .13, .08], [-.02, .34, z]);
    box(bus, stripeMat, [3.6, .12, .035], [-.12, 1.02, side * 1.006]);
    box(bus, fadedMat, [1.18, .15, .04], [1.35, .72, side * 1.015], side * -.12);
  }
  // Cabin with individually framed windows instead of the old glass-covered box.
  box(bus, fadedMat, [3.1, .88, 1.78], [-.37, 1.62, 0]);
  box(bus, bodyMat, [2.78, .08, 1.72], [-.40, 2.10, 0], -.035);
  for (const side of [-1, 1]) {
    const z = side * .914;
    for (const [i, x] of [-1.18, -.22, .72].entries()) {
      box(bus, darkMetal, [.82, .62, .045], [x, 1.64, z]);
      if (!(side === 1 && i === 1)) box(bus, glassMat, [.72, .52, .018], [x, 1.64, z + side * .028]);
      else for (const dx of [-.30, .18, .31]) {
        const shard = new THREE.Mesh(new THREE.ConeGeometry(.09, .17, 3), glassMat);
        shard.position.set(x + dx, 1.37, z + side * .05); shard.rotation.z = dx * 2.4; bus.add(shard);
      }
      box(bus, fadedMat, [.045, .65, .07], [x - .43, 1.64, z + side * .045]);
      box(bus, fadedMat, [.045, .65, .07], [x + .43, 1.64, z + side * .045]);
    }
    // Open, twisted passenger door reveals the black cabin interior.
    box(bus, darkMetal, [.72, 1.22, .055], [-1.73, 1.13, z + side * .035], side * -.12);
    box(bus, glassMat, [.43, .38, .025], [-1.73, 1.47, z + side * .075], side * -.12);
    box(bus, rustMat, [.08, 1.18, .08], [-2.08, 1.12, z + side * .02], side * -.36);
  }
  // Front windscreen and a branching impact crack. Front of the minibus is +X.
  box(bus, darkMetal, [.055, .72, 1.66], [1.76, 1.63, 0]);
  box(bus, glassMat, [.025, .59, 1.48], [1.80, 1.65, 0]);
  box(bus, darkMetal, [.08, .72, .045], [1.83, 1.63, 0]);
  const crackMat = new THREE.LineBasicMaterial({ color: 0xb5b1a4, transparent: true, opacity: .76 });
  const crackPoints = [
    [[1.82,1.92,-.12],[1.84,1.72,.02]], [[1.84,1.72,.02],[1.82,1.57,-.17]],
    [[1.84,1.72,.02],[1.82,1.79,.28]], [[1.82,1.79,.28],[1.82,1.65,.43]],
    [[1.82,1.72,.02],[1.82,1.55,.12]], [[1.82,1.55,.12],[1.82,1.44,.34]],
  ];
  const crackGeo = new THREE.BufferGeometry().setFromPoints(crackPoints.flat().map(([x,y,z]) => new THREE.Vector3(x,y,z)));
  bus.add(new THREE.LineSegments(crackGeo, crackMat));
  box(bus, rustMat, [.24, .25, 2.02], [2.10, .46, 0], -.08);
  box(bus, darkMetal, [.12, .10, 2.12], [2.19, .32, 0], -.12);
  for (const side of [-1, 1]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(.13, 10, 8), lampMat);
    lamp.position.set(2.14, .72, side * .73); bus.add(lamp);
    const mirror = box(bus, rustMat, [.16, .12, .14], [1.27, 1.83, side * 1.07], side * .14);
    mirror.rotation.x = side * .18;
    box(bus, fadedMat, [.52, .045, .045], [1.15, 1.79, side * .98], side * .16);
  }
  // Four detailed tyres; the rear-right wheel has buckled outward.
  for (const [wx, wz] of [[-1.3,-.98],[-1.3,.98],[1.27,-.98],[1.27,.98]] as const) {
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(.37, .37, .25, 18), tireMat);
    wheel.rotation.x = Math.PI / 2; wheel.position.set(wx, .37, wz); wheel.castShadow = true; bus.add(wheel);
    if (wx > 0 && wz > 0) { wheel.position.x += .16; wheel.position.y -= .10; wheel.rotation.z = .4; }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(.18, .18, .265, 12), hubMat);
    hub.rotation.x = Math.PI / 2; hub.position.copy(wheel.position); hub.position.z += Math.sign(wz) * .012; bus.add(hub);
    for (let i=0;i<8;i++) {
      const bolt = new THREE.Mesh(new THREE.SphereGeometry(.018, 6, 5), darkMetal);
      const a = i * Math.PI / 4; bolt.position.set(wheel.position.x + Math.cos(a) * .12, wheel.position.y + Math.sin(a) * .12, wheel.position.z + Math.sign(wz) * .15); bus.add(bolt);
    }
  }
  // Bent roof luggage rack and oil-black dents where the body folded inward.
  for (const side of [-1,1]) {
    const rack = box(bus, rustMat, [2.8,.07,.07], [-.35,2.23,side*.60], side*.06); rack.rotation.x = side*.09;
    for (const x of [-1.55,.85]) box(bus, rustMat, [.08,.22,.08], [x,2.12,side*.60], side*.04);
  }
  const dentMat = new THREE.MeshStandardMaterial({ color: 0x554438, roughness: .98, metalness: .1 });
  for (const [x,y,z,sx,sy,sz] of [[1.63,1.12,.86,.55,.28,.12],[-1.98,.68,-.91,.48,.20,.11],[.93,2.03,-.76,.62,.14,.12]] as const) {
    const dent = new THREE.Mesh(new THREE.SphereGeometry(.5, 10, 7), dentMat);
    dent.position.set(x,y,z); dent.scale.set(sx,sy,sz); dent.rotation.z = -.28; bus.add(dent);
  }
  const hazardLight = new THREE.PointLight(0xff8e2b, 3.2, 8.5, 1.7);
  hazardLight.position.set(2.22, .76, -.72); bus.add(hazardLight);
  group.add(bus);

  // Manifest paper spilled on muddy ground beside open rear door
  const manifestPaper = new THREE.Group();
  manifestPaper.position.set(-2.2, 0.14, 1.35);
  const sheet = new THREE.Mesh(
    new THREE.BoxGeometry(0.35, 0.02, 0.44),
    new THREE.MeshStandardMaterial({ map: textures.plaster, color: 0xd9cfb6, roughness: 0.9 }),
  );
  manifestPaper.add(sheet);
  const glassShardMat = new THREE.MeshStandardMaterial({ color: 0x78878a, roughness: .18, metalness: .08, transparent: true, opacity: .76, side: THREE.DoubleSide });
  for (const [x,z,rz] of [[-1.65,1.55,-.35],[-1.27,1.87,.72],[-2.62,.95,-.18],[1.8,-1.45,.55]] as const) {
    const shard = new THREE.Mesh(new THREE.ConeGeometry(.15,.025,3),glassShardMat);
    shard.rotation.set(Math.PI/2,0,rz); shard.position.set(x,.035,z); group.add(shard);
  }
  group.add(manifestPaper);

  return { group, hazardLight, manifestPaper };
}

export function createDistrictSignpost(craft: VillageCraft, inscription: PlateName): THREE.Group {
  const g = new THREE.Group();
  block(g, craft.wood, 0.12, 1.9, 0.14, 0, 0.9, 0);
  block(g, craft.wood, 1.17, 0.31, 0.06, 0.12, 1.66, 0.07);
  craft.plate(g, inscription, 1.14, 0.28, 0.12, 1.66, 0.105);
  bakeStaticChildrenByMaterial(g);
  return g;
}

export function createSisGozcusu(): THREE.Group {
  const root = new THREE.Group();
  const mistBodyMat = new THREE.MeshStandardMaterial({
    color: 0x161c22,
    roughness: 0.94,
    metalness: 0.05,
    transparent: true,
    opacity: 0.86,
  });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xb7d1de });

  const veil = new THREE.Mesh(new THREE.ConeGeometry(0.62, 2.15, 10), mistBodyMat);
  veil.position.y = 1.1;
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 10), mistBodyMat);
  head.position.y = 2.25;
  const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), eyeMat);
  eyeL.position.set(-0.07, 2.28, 0.19);
  const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.025, 6, 6), eyeMat);
  eyeR.position.set(0.07, 2.28, 0.19);

  root.add(veil, head, eyeL, eyeR);
  return root;
}
