import * as THREE from 'three';

export function addWatcherDetails(root: THREE.Object3D, kind: 'karabasma' | 'sis-gozcusu'): THREE.Group {
  const details = new THREE.Group(); details.name = `Korkutucu yaratık ayrıntıları · ${kind}`;
  const dark = new THREE.MeshStandardMaterial({color:kind==='karabasma'?0x080909:0x11191b,roughness:1});
  const ash = new THREE.MeshStandardMaterial({color:kind==='karabasma'?0x77756d:0x566365,roughness:1});
  const hollow = new THREE.MeshBasicMaterial({color:0x030505});
  const glow = new THREE.MeshBasicMaterial({color:kind==='karabasma'?0xc4cfbb:0xa5d7d2,toneMapped:false});
  const bone = new THREE.MeshStandardMaterial({color:0xb9b09a,roughness:.94});
  const head = new THREE.Group(); head.name='yaratik-yuzu'; head.position.set(0,1.70,.18); details.add(head);
  const hood = new THREE.Mesh(new THREE.SphereGeometry(.285,18,14),dark);
  hood.scale.set(1.26,1.32,.82); head.add(hood);
  const mask = new THREE.Mesh(new THREE.SphereGeometry(.195,16,12),ash);
  mask.scale.set(.88,1.18,.5); mask.position.z=.16; head.add(mask);
  for(const side of [-1,1]){
    const socket=new THREE.Mesh(new THREE.SphereGeometry(.061,10,8),hollow);socket.position.set(side*.079,.025,.252);socket.scale.set(1.12,.88,.45);head.add(socket);
    const eye=new THREE.Mesh(new THREE.SphereGeometry(.022,9,7),glow);eye.position.set(side*.079,.028,.276);head.add(eye);
  }
  const mouth=new THREE.Mesh(new THREE.SphereGeometry(.09,12,9),hollow);mouth.name='creature-mouth';mouth.position.set(0,-.102,.247);mouth.scale.set(1.1,.62,.42);head.add(mouth);
  if(kind==='karabasma'){
    for(let i=0;i<5;i++){const tooth=new THREE.Mesh(new THREE.ConeGeometry(.016,.052,4),bone);tooth.position.set((i-2)*.032,-.115,.29);tooth.rotation.x=Math.PI;head.add(tooth);}
  }else{
    const tear=new THREE.Mesh(new THREE.SphereGeometry(.017,8,6),new THREE.MeshBasicMaterial({color:0x394e52}));tear.position.set(.065,-.01,.281);head.add(tear);
  }
  // Whip-thin hooked fingers hang beyond each sleeve; smoky tendrils make the
  // second watcher feel less like a person in clothes and more like moving fog.
  for(const side of [-1,1]){
    for(let finger=0;finger<3;finger++){
      const x=side*(.38+finger*.045), y=.69-finger*.045;
      const curve=new THREE.CatmullRomCurve3([new THREE.Vector3(x,y,.2),new THREE.Vector3(x+side*.04,y-.10,.26),new THREE.Vector3(x+side*.09,y-.23,.20),new THREE.Vector3(x+side*.06,y-.30,.13)]);
      const claw=new THREE.Mesh(new THREE.TubeGeometry(curve,7,.018,5,false),kind==='karabasma'?dark:ash);details.add(claw);
    }
    const stripGeo=new THREE.BufferGeometry();
    const x=side*.29;
    stripGeo.setAttribute('position',new THREE.Float32BufferAttribute([x,.46,-.01,x+side*.23,.05,.025,x+side*.02,.14,.09],3));stripGeo.computeVertexNormals();
    details.add(new THREE.Mesh(stripGeo,new THREE.MeshStandardMaterial({color:kind==='karabasma'?0x101211:0x20292a,side:THREE.DoubleSide,roughness:1})));
  }
  if(kind==='sis-gozcusu'){
    const mistMat=new THREE.MeshStandardMaterial({color:0x293638,roughness:1,transparent:true,opacity:.38,side:THREE.DoubleSide});
    for(let i=0;i<3;i++){
      const points=[new THREE.Vector3((i-1)*.17,.7,0),new THREE.Vector3((i-1)*.3,1.18,.04),new THREE.Vector3((1-i)*.19,1.82,.02)];
      details.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points),10,.075,6,false),mistMat));
    }
  }
  root.add(details); return details;
}

/** A camera-space ash mask makes even the scanned hooded figure read clearly in a fast close-up. */
export function createJumpscareFace(): THREE.Group {
  const face = new THREE.Group();
  face.name = 'scare-face';
  const hoodMat = new THREE.MeshStandardMaterial({ color: 0x080a0b, roughness: 1, side: THREE.DoubleSide });
  const ashMat = new THREE.MeshStandardMaterial({ color: 0x8a8275, roughness: 1 });
  const socketMat = new THREE.MeshBasicMaterial({ color: 0x050606 });
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xc8d0bd, toneMapped: false });
  const mouthMat = new THREE.MeshBasicMaterial({ color: 0x100b0a });
  const toothMat = new THREE.MeshStandardMaterial({ color: 0xbeb59f, roughness: .94 });
  const hood = new THREE.Mesh(new THREE.SphereGeometry(.43, 20, 16), hoodMat);
  hood.name = 'scare-hood'; hood.scale.set(1.06, 1.18, .78); face.add(hood);
  const mask = new THREE.Mesh(new THREE.SphereGeometry(.285, 18, 14), ashMat);
  mask.name = 'scare-mask'; mask.scale.set(.88, 1.12, .52); mask.position.set(0, -.025, .22); face.add(mask);
  for (const side of [-1, 1]) {
    const socket = new THREE.Mesh(new THREE.SphereGeometry(.082, 12, 10), socketMat);
    socket.position.set(side * .105, .045, .355); socket.scale.set(1.12, .84, .4); face.add(socket);
    const eye = new THREE.Mesh(new THREE.SphereGeometry(.027, 10, 8), eyeMat);
    eye.position.set(side * .105, .047, .385); eye.name = 'scare-eye'; face.add(eye);
  }
  const mouth = new THREE.Mesh(new THREE.SphereGeometry(.13, 14, 10), mouthMat);
  mouth.name = 'scare-mouth'; mouth.position.set(0, -.16, .343); mouth.scale.set(1.2, .62, .42); face.add(mouth);
  const jaw = new THREE.Group(); jaw.name = 'scare-jaw'; jaw.position.set(0, -.205, .335); face.add(jaw);
  const chin = new THREE.Mesh(new THREE.SphereGeometry(.12, 12, 8), ashMat);
  chin.scale.set(1.08, .48, .42); jaw.add(chin);
  for (let i = 0; i < 5; i++) {
    const tooth = new THREE.Mesh(new THREE.BoxGeometry(.035, .052, .025), toothMat);
    tooth.position.set((i - 2) * .047, .015, .052); jaw.add(tooth);
  }
  const seamMat = new THREE.MeshStandardMaterial({ color: 0x37322c, roughness: 1 });
  for (const side of [-1, 1]) {
    const seam = new THREE.Mesh(new THREE.CylinderGeometry(.006, .012, .16, 5), seamMat);
    seam.position.set(side * .205, -.12, .39); seam.rotation.z = side * -.28; face.add(seam);
  }
  return face;
}

/** Two original, lightweight apparitions. They are used for surprise encounters,
 * not as invisible damage sources or replacements for the existing patrols. */
export function createHorrorFigures(): THREE.Group[] {
  return ['kefenli', 'isli'].map((kind) => {
    const root = new THREE.Group();
    root.name = kind === 'kefenli' ? 'Kefenli Misafir' : 'İsli Yüz';
    const garment = new THREE.MeshStandardMaterial({ color: kind === 'kefenli' ? 0x777a70 : 0x191a1a, roughness: 1 });
    const skin = new THREE.MeshStandardMaterial({ color: kind === 'kefenli' ? 0x807d72 : 0x574c45, roughness: 1 });
    const eyes = new THREE.MeshBasicMaterial({ color: kind === 'kefenli' ? 0xcbbda1 : 0xb94930 });
    const body = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.38, 1.15, 9), garment);
    body.position.y = 0.87; body.scale.set(kind === 'kefenli' ? .9 : 1.16, 1, kind === 'kefenli' ? .84 : .72); root.add(body);
    // Ragged, uneven shroud panels break the clean cylinder silhouette and catch
    // the side light as the apparition turns toward the player.
    const rag = new THREE.MeshStandardMaterial({ color: kind === 'kefenli' ? 0x55594f : 0x101212, side: THREE.DoubleSide, roughness: 1 });
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, r = .22 + (i % 3) * .035;
      const length = .43 + (i % 4) * .12;
      const points = [
        new THREE.Vector3(Math.cos(a) * r, .55, Math.sin(a) * r),
        new THREE.Vector3(Math.cos(a + .12) * (r + .13), .22, Math.sin(a + .12) * (r + .13)),
        new THREE.Vector3(Math.cos(a - .08) * (r + .06), .55 - length, Math.sin(a - .08) * (r + .06)),
      ];
      const panel = new THREE.BufferGeometry();
      panel.setAttribute('position', new THREE.Float32BufferAttribute(points.flatMap(p => [p.x,p.y,p.z]),3));
      panel.computeVertexNormals(); root.add(new THREE.Mesh(panel, rag));
    }
    const head = new THREE.Group(); head.name = 'scare-head'; head.position.y = 1.68;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.23, 12, 10), skin);
    skull.scale.set(0.88, 1.2, 0.86); head.add(skull);
    for (const x of [-0.095, 0.095]) {
      const socket = new THREE.Mesh(new THREE.SphereGeometry(.061, 9, 7), new THREE.MeshBasicMaterial({color:0x050505}));
      socket.scale.set(1.1,.85,.5); socket.position.set(x,.015,.17); head.add(socket);
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.025, 8, 6), eyes);
      eye.position.set(x, 0.015, 0.205); head.add(eye);
    }
    const mouth = new THREE.Mesh(new THREE.SphereGeometry(.082,10,8),new THREE.MeshBasicMaterial({color:0x050403}));
    mouth.scale.set(1.05,1.35,.42); mouth.position.set(0,-.135,.18); head.add(mouth);
    for(let tooth=0;tooth<4;tooth++){
      const fang=new THREE.Mesh(new THREE.ConeGeometry(.014,.055,4),new THREE.MeshStandardMaterial({color:0xb8ad94,roughness:1}));
      fang.position.set((tooth-1.5)*.037,-.15,.205);fang.rotation.x=Math.PI;head.add(fang);
    }
    if (kind === 'kefenli') {
      for (const y of [-0.13, 0.09]) {
        const band = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.07, 12, 1, true), garment);
        band.position.y = y; head.add(band);
      }
    } else {
      const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), garment);
      mouth.scale.set(1.2, 0.35, 0.3); mouth.position.set(0, -0.13, 0.18); head.add(mouth);
    }
    root.add(head);
    for (const side of [-1, 1]) {
      const arm = new THREE.Group(); arm.name = side < 0 ? 'scare-left' : 'scare-right';
      arm.position.set(side * 0.28, 1.28, 0);
      const sleeve = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.57, 4, 8), garment);
      sleeve.position.set(side * 0.1, -0.34, 0); sleeve.rotation.z = side * 0.22; arm.add(sleeve);
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), skin);
      hand.position.set(side * 0.18, -0.68, 0); arm.add(hand); root.add(arm);
      for(let finger=0;finger<4;finger++){
        const x=side*(.18+(finger-1.5)*.026);
        const claw=new THREE.Mesh(new THREE.ConeGeometry(.018,.19,5),skin);
        claw.position.set(x,-.80,.025);claw.rotation.z=side*.16;claw.rotation.x=-.35;root.add(claw);
      }
    }
    return root;
  });
}

export function disposeHorrorFigures(figures: THREE.Object3D[]): void {
  const geometries = new Set<THREE.BufferGeometry>(), materials = new Set<THREE.Material>();
  for (const figure of figures) figure.traverse(obj => {
    if (obj instanceof THREE.Mesh) {
      geometries.add(obj.geometry);
      for (const material of Array.isArray(obj.material) ? obj.material : [obj.material]) materials.add(material);
    }
  });
  geometries.forEach(g => g.dispose()); materials.forEach(m => m.dispose());
}
