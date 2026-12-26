import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { deflateSync } from 'node:zlib';

// Deterministic, source-owned GLB village houses. Coordinates match the original
// workshop catalogue: street side is +Z, width 6.68 m, ground at Y=0.
const out = 'public/assets/workshop';
const colors = {
  stone: [0.40, 0.34, 0.27, 1], plaster: [0.69, 0.59, 0.46, 1], plaster2: [0.60, 0.50, 0.39, 1],
  timber: [0.20, 0.13, 0.085, 1], timber2: [0.29, 0.20, 0.13, 1], tile: [0.31, 0.18, 0.13, 1],
  tile2: [0.39, 0.23, 0.16, 1], glass: [0.16, 0.20, 0.19, 1], iron: [0.12, 0.11, 0.095, 1],
};

function build(style) {
  const isTas = style === 'tas', isCumba = style === 'cumba';
  const depth = isCumba ? 6.23 : 5.85, wallTop = isCumba ? 4.75 : isTas ? 3.72 : 4.13;
  const roofPeak = isCumba ? 6.73 : isTas ? 5.10 : 6.10, halfW = 3.34, halfD = depth / 2;
  const groups = Object.fromEntries(Object.keys(colors).map(k => [k, []]));
  function tri(mat, a, b, c) { groups[mat].push(...a, ...b, ...c); }
  function quad(mat, a,b,c,d) { tri(mat,a,b,c); tri(mat,a,c,d); }
  function box(mat,x,y,z,w,h,d) {
    const x0=x-w/2,x1=x+w/2,y0=y-h/2,y1=y+h/2,z0=z-d/2,z1=z+d/2;
    quad(mat,[x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1]); quad(mat,[x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0]);
    quad(mat,[x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0]); quad(mat,[x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1]);
    quad(mat,[x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0]); quad(mat,[x0,y0,z0],[x1,y0,z0],[x1,y0,z1],[x0,y0,z1]);
  }
  // Deep stone plinth, warm plaster walls and projecting corner stones.
  box('stone',0,.52,0,6.68,1.04,depth);
  box(isTas?'stone':'plaster',0,(1.04+wallTop)/2,0,6.54,wallTop-1.04,depth-.13);
  for (const x of [-3.22,3.22]) for (let y=.22;y<wallTop;y+=.54) box('stone',x,y,halfD+.012,.20,.30,.16);
  // The street facade has a real doorway opening, framed with timber.
  box('timber',-.88,1.58,halfD+.11,.16,2.14,.15); box('timber',.02,1.58,halfD+.11,.16,2.14,.15);
  box('timber2',-.43,2.66,halfD+.10,1.05,.16,.18);
  box('timber',-.43,.67,halfD+.04,.86,1.27,.075);
  box('iron',-.43,1.53,halfD+.16,.055,.055,.035);
  // Upper storey timber frame, rendered as individual beams over muted infill.
  if (!isTas) {
    const floorY=2.50, upperTop=wallTop;
    box('timber2',0,floorY,halfD+.11,6.62,.15,.17);
    box('timber2',0,upperTop-.07,halfD+.11,6.62,.15,.17);
    for (const x of [-3.12,-2.12,-1.1,0,1.1,2.12,3.12]) box('timber',x,(floorY+upperTop)/2,halfD+.12,.13,upperTop-floorY,.16);
    for (const x of [-2.6,-.55,1.55,2.62]) {
      box('timber2',x,(floorY+upperTop)/2,halfD+.14,.11,upperTop-floorY,.13);
      // Upper windows: dark recessed panes, solid wood casing and hinged shutters.
      const wy=3.47, ww=.70, wh=.83;
      box('glass',x,wy,halfD+.075,ww,wh,.035);
      box('timber2',x-ww/2-.05,wy,halfD+.15,.09,wh+.14,.12); box('timber2',x+ww/2+.05,wy,halfD+.15,.09,wh+.14,.12);
      box('timber2',x,wy+wh/2+.04,halfD+.15,ww+.19,.08,.12); box('timber2',x,wy-wh/2-.04,halfD+.17,ww+.24,.12,.20);
      for (const side of [-1,1]) {
        box('timber',x+side*(ww/2+.12),wy,halfD+.21,.18,wh+.04,.10);
        for (const yy of [-.25,0,.25]) box('timber2',x+side*(ww/2+.12),wy+yy,halfD+.27,.16,.035,.04);
      }
    }
  }
  // Lower side windows with deep timber frames and slatted shutters.
  for (const side of [-1,1]) for (const z of [-.95,.95]) {
    box('glass',side*3.285,1.93,z,.04,.78,.78);
    box('timber2',side*3.36,1.93,z-.43,.13,.94,.10); box('timber2',side*3.36,1.93,z+.43,.13,.94,.10);
    box('timber2',side*3.36,2.41,z,.13,.10,.96); box('timber2',side*3.39,1.45,z,.19,.13,1.02);
    for (const dz of [-.31,-.10,.10,.31]) box('timber',side*3.43,1.93,z+dz,.07,.78,.045);
  }
  // Gabled, overlapping-looking tile roof with a broad eave and carved ridge.
  const eaveY=wallTop+.05, overhang=halfD+.42, peakZ=0;
  const left=[-3.72,eaveY,-overhang], ridgeL=[0,roofPeak,0], ridgeR=[0,roofPeak,0], right=[3.72,eaveY,-overhang];
  const frontLeft=[-3.72,eaveY,overhang], frontRight=[3.72,eaveY,overhang];
  quad('tile',frontLeft,ridgeL,ridgeR,frontRight);
  quad('tile2',left,ridgeL,frontLeft,[-3.72,eaveY,overhang]);
  quad('tile',ridgeL,right,[3.72,eaveY,overhang],frontRight);
  // Side gables and exposed rafters.
  tri('plaster2',[-halfW,wallTop,-halfD],[halfW,wallTop,-halfD],[0,roofPeak,0]);
  tri('plaster',[-halfW,wallTop,halfD],[0,roofPeak,0],[halfW,wallTop,halfD]);
  for (const z of [-overhang,overhang]) {
    box('timber2',-1.86,(eaveY+roofPeak)/2,z,.13,roofPeak-eaveY,.15);
    box('timber2',1.86,(eaveY+roofPeak)/2,z,.13,roofPeak-eaveY,.15);
  }
  box('timber',0,roofPeak-.03,0,.22,.20,depth+1.0);
  for (let i=1;i<=9;i++) {
    const x=-3.4+i*.68, y=roofPeak-(roofPeak-eaveY)*Math.abs(x)/3.72;
    box(i%2?'tile2':'tile',x,y+.035,0,.58,.09,depth+.45);
  }
  // Tall stone chimney with cap on the rear slope.
  box('stone',-2.30,roofPeak-.48,-.40,.52,1.55,.55); box('timber2',-2.30,roofPeak+.31,-.40,.70,.14,.72);
  return groups;
}

// A small embedded atlas keeps the models self contained on both quality tiers.
function makeAtlas() {
  const size = 256, pixels = Buffer.alloc((size * 4 + 1) * size);
  const palette = Object.values(colors);
  const srgb = v => Math.round(255 * (v <= .0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - .055));
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const cell = Math.min(8, Math.floor(y / 64) * 3 + Math.min(2, Math.floor(x / 64)));
    const color = palette[cell], variation = .95 + .035 * Math.sin(x * 1.7 + y * 2.3) + .015 * Math.cos(y * .8);
    const offset = y * (size * 4 + 1) + 1 + x * 4;
    for (let c = 0; c < 3; c++) pixels[offset + c] = srgb(color[c] * variation);
    pixels[offset + 3] = 255;
  }
  const crc32 = data => {
    let crc = 0xffffffff;
    for (const b of data) { crc ^= b; for (let k = 0; k < 8; k++) crc = (crc >>> 1) ^ ((crc & 1) ? 0xedb88320 : 0); }
    return (crc ^ 0xffffffff) >>> 0;
  };
  const chunk = (type, data) => {
    const tag = Buffer.from(type), len = Buffer.alloc(4), crc = Buffer.alloc(4);
    len.writeUInt32BE(data.length); crc.writeUInt32BE(crc32(Buffer.concat([tag, data])));
    return Buffer.concat([len, tag, data, crc]);
  };
  const header = Buffer.alloc(13); header.writeUInt32BE(size); header.writeUInt32BE(size, 4); header[8] = 8; header[9] = 6;
  return Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]), chunk('IHDR', header), chunk('IDAT', deflateSync(pixels)), chunk('IEND', Buffer.alloc(0))]);
}

function makeGlb(style) {
  const groups=build(style), bin=[], views=[], accessors=[], meshes=[], materials=[], nodes=[];
  const align=()=>{while(bin.length%4)bin.push(0);};
  for (const [name,color] of Object.entries(colors)) {
    const positions=groups[name]; if(!positions.length) continue;
    const v=new Float32Array(positions), normals=new Float32Array(v.length);
    for(let i=0;i<v.length;i+=9){
      const ab=[v[i+3]-v[i],v[i+4]-v[i+1],v[i+5]-v[i+2]], ac=[v[i+6]-v[i],v[i+7]-v[i+1],v[i+8]-v[i+2]];
      let nx=ab[1]*ac[2]-ab[2]*ac[1],ny=ab[2]*ac[0]-ab[0]*ac[2],nz=ab[0]*ac[1]-ab[1]*ac[0];
      const inv=1/(Math.hypot(nx,ny,nz)||1); nx*=inv;ny*=inv;nz*=inv;
      for(let j=0;j<3;j++){normals[i+j*3]=nx;normals[i+j*3+1]=ny;normals[i+j*3+2]=nz;}
    }
    align(); const vo=bin.length; bin.push(...new Uint8Array(v.buffer));
    const count=v.length/3;
    views.push({buffer:0,byteOffset:vo,byteLength:v.byteLength,target:34962});
    const min = [0,1,2].map(c => Math.min(...v.filter((_, i) => i % 3 === c)));
    const max = [0,1,2].map(c => Math.max(...v.filter((_, i) => i % 3 === c)));
    accessors.push({bufferView:views.length-1,componentType:5126,count,type:'VEC3',min,max});
    const p=accessors.length-1;
    align(); const no=bin.length; bin.push(...new Uint8Array(normals.buffer));
    views.push({buffer:0,byteOffset:no,byteLength:normals.byteLength,target:34962});
    accessors.push({bufferView:views.length-1,componentType:5126,count,type:'VEC3'});
    const normal = accessors.length - 1;
    const uv = new Float32Array(count * 2), cell = Object.keys(colors).indexOf(name);
    for (let i = 0; i < count; i++) {
      const axis = Math.abs(normals[i*3]) > .7 ? 2 : 0;
      const vertical = Math.abs(normals[i*3+1]) > .7 ? 2 : 1;
      const u = (v[i*3+axis] - min[axis]) / (max[axis] - min[axis] || 1);
      const t = (v[i*3+vertical] - min[vertical]) / (max[vertical] - min[vertical] || 1);
      uv[i*2] = ((cell % 3) * 64 + 3 + u * 58) / 256;
      uv[i*2+1] = 1 - (Math.floor(cell / 3) * 64 + 3 + t * 58) / 256;
    }
    align(); const uo = bin.length; bin.push(...new Uint8Array(uv.buffer));
    views.push({buffer:0,byteOffset:uo,byteLength:uv.byteLength,target:34962});
    accessors.push({bufferView:views.length-1,componentType:5126,count,type:'VEC2'});
    const uvIndex = accessors.length - 1;
    const indices = new Uint32Array(Array.from({length:count}, (_, i) => i));
    align(); const io = bin.length; bin.push(...new Uint8Array(indices.buffer));
    views.push({buffer:0,byteOffset:io,byteLength:indices.byteLength,target:34963});
    accessors.push({bufferView:views.length-1,componentType:5125,count,type:'SCALAR'});
    meshes.push({name:`${style}-${name}`,primitives:[{attributes:{POSITION:p,NORMAL:normal,TEXCOORD_0:uvIndex},indices:accessors.length-1,material:materials.length,mode:4}]});
    materials.push({name, pbrMetallicRoughness:{baseColorTexture:{index:0},metallicFactor:0,roughnessFactor:name==='glass'?.72:.94},doubleSided:true});
    nodes.push({name:`${style}-${name}`,mesh:meshes.length-1});
  }
  const atlas = makeAtlas(); align(); const atlasOffset = bin.length; bin.push(...atlas);
  views.push({buffer:0,byteOffset:atlasOffset,byteLength:atlas.length});
  const imageView = views.length - 1; align();
  const json={asset:{version:'2.0',generator:'Son Vazife Kuzdağ Village Model Builder'},scene:0,scenes:[{nodes:[nodes.length]}],nodes:[...nodes,{name:style,children:nodes.map((_,i)=>i)}],meshes,materials,accessors,bufferViews:views,images:[{bufferView:imageView,mimeType:'image/png'}],textures:[{source:0}],buffers:[{byteLength:bin.length}]};
  let js=Buffer.from(JSON.stringify(json)); while(js.length%4)js=Buffer.concat([js,Buffer.from(' ')]);
  const binary=Buffer.from(bin); while(binary.length%4) { /* already aligned */ break; }
  const total=12+8+js.length+8+binary.length, head=Buffer.alloc(12); head.write('glTF'); head.writeUInt32LE(2,4);head.writeUInt32LE(total,8);
  const jh=Buffer.alloc(8);jh.writeUInt32LE(js.length);jh.write('JSON',4);
  const bh=Buffer.alloc(8);bh.writeUInt32LE(binary.length);bh.write('BIN\0',4);
  return Buffer.concat([head,jh,js,bh,binary]);
}

await mkdir(out,{recursive:true});
for (const style of ['cumba','himis','tas']) {
  const glb=makeGlb(style);
  await writeFile(join(out,`${style}.glb`),glb);
  // Compact builds reuse the same authored geometry and keep the same named node.
  await mkdir(join(out,'compact'),{recursive:true});
  await writeFile(join(out,'compact',`${style}.glb`),glb);
}
console.log('Generated six named Kuzdağ house GLB assets.');

