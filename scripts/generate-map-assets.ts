import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { dirname, resolve } from 'node:path';
import {
  CLINIC,
  CORE_HOME_CENTRES,
  CORE_LANES,
  MAIN_LANES,
  OUTER_HOMES,
  OUTER_LANES,
  OUTPOSTS,
  VALLEY,
} from '../src/game/valley';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outputDir = resolve(root, 'public/assets/maps');
const W = 720, H = 480;
const avgScale = ((W / (VALLEY.x2 - VALLEY.x1)) + (H / (VALLEY.z2 - VALLEY.z1))) / 2;
const x = (metres: number) => ((metres - VALLEY.x1) / (VALLEY.x2 - VALLEY.x1)) * W;
const y = (metres: number) => ((metres - VALLEY.z1) / (VALLEY.z2 - VALLEY.z1)) * H;
const n = (value: number) => Number(value.toFixed(2));
const xy = (a: number, b: number) => `${n(x(a))} ${n(y(b))}`;

function seeded(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function forestMarkup() {
  const random = seeded(199311);
  const trees: string[] = [];
  for (let i = 0; i < 390; i++) {
    const px = -70 + random() * 142;
    const pz = -75 + random() * 132;
    const outside = Math.hypot(px * 0.78, pz * 0.92) > 39;
    if (!(outside || pz < -51 || px < -47 || px > 47 || pz > 42) || random() < 0.18) continue;
    const scale = 0.68 + random() * 0.64;
    const s = n(scale), pxSvg = n(x(px)), pzSvg = n(y(pz));
    const colors = ['#26352e', '#354238', '#46503e', '#58604a'];
    const color = colors[i % colors.length];
    trees.push(`<g transform="translate(${pxSvg} ${pzSvg}) scale(${s})" opacity=".97">
      <path d="M0 7 5.7 10 0 12.5 -5.7 10Z" fill="#30271d" opacity=".34"/>
      <path d="M0-9 -4.2-1.2 -2-1.2 -6 4.2 6 4.2 2-1.2 4.2-1.2Z" fill="${color}" stroke="#202a24" stroke-width=".85" stroke-linejoin="round"/>
      <path d="M0-6.8 -2.4-2.2M0-3.3 -3.4 2.6M0-5.8 2.7-1.9M0-.9 3.5 2.9" stroke="#c8bea2" stroke-width=".48" opacity=".38"/><path d="M0 4v4" stroke="#65523b" stroke-width="1.1"/>
    </g>`);
  }
  return trees.join('\n');
}

const ridge = [[-74,-57],[-66,-63],[-61,-70],[-53,-66],[-47,-75],[-39,-68],[-33,-77],[-25,-65],[-17,-71],[-9,-62],[-2,-75],[6,-66],[14,-72],[22,-61],[31,-69],[39,-62],[47,-72],[55,-64],[63,-68],[72,-57],[80,-61],[80,-82],[-74,-82]] as const;
const ridgeLine = ridge.slice(0, 21).map(([a,b]) => xy(a,b)).join(' L');
const ridgeFill = `M${ridge.map(([a,b])=>xy(a,b)).join(' L')}Z`;
const stream = `M${xy(-26,-80)} C${xy(-20,-55)} ${xy(-30,-34)} ${xy(-25,-18)} C${xy(-21,-2)} ${xy(-30,12)} ${xy(-24,25)} S${xy(-21,48)} ${xy(-26,66)}`;

const terrain = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc">
<title id="title">Kuzdağ dağ köyü arazi görseli</title><desc id="desc">Sisli Anadolu dağları, orman, dere ve köy çevresindeki yamaçlar.</desc>
<defs>
 <linearGradient id="land" x2=".08" y2="1"><stop stop-color="#71776d"/><stop offset=".22" stop-color="#8f8d7b"/><stop offset=".56" stop-color="#aaa087"/><stop offset="1" stop-color="#887d69"/></linearGradient>
 <linearGradient id="peak" x2="0" y2="1"><stop stop-color="#e7e1d1"/><stop offset=".34" stop-color="#b5b2a3"/><stop offset=".7" stop-color="#777d70"/><stop offset="1" stop-color="#545e54"/></linearGradient>
 <linearGradient id="water" x2="1" y2=".2"><stop stop-color="#354b4c"/><stop offset=".5" stop-color="#84988d"/><stop offset="1" stop-color="#435a58"/></linearGradient>
 <pattern id="rock" width="7" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><path d="M0 0v8" stroke="#f0ead9" stroke-width="1" opacity=".31"/></pattern>
 <pattern id="waterLines" width="15" height="9" patternUnits="userSpaceOnUse"><path d="M0 3q4-3 8 0t8 0M-4 8q4-3 8 0t8 0" fill="none" stroke="#d2d9c8" stroke-width=".8" opacity=".55"/></pattern>
 <pattern id="grain" width="31" height="31" patternUnits="userSpaceOnUse"><circle cx="5" cy="7" r=".8" fill="#5e5140" opacity=".22"/><circle cx="24" cy="21" r=".7" fill="#8b7553" opacity=".2"/><path d="M11 29h5M27 4h2" stroke="#fff5df" stroke-width=".8" opacity=".38"/><path d="M3 19h6M19 5h3" stroke="#322d25" stroke-width=".55" opacity=".14"/></pattern>
</defs>
<rect width="${W}" height="${H}" fill="url(#land)"/>
<path d="M${xy(-76,-54)} Q${xy(-53,-65)} ${xy(-30,-55)} T${xy(8,-53)} T${xy(75,-50)} V${H} H0Z" fill="#5c685e" opacity=".48"/>
<path d="${ridgeFill}" fill="url(#peak)"/><path d="${ridgeFill}" fill="url(#rock)" opacity=".94"/>
<path d="M${ridgeLine}" fill="none" stroke="#f3ecda" stroke-width="2" opacity=".82"/>
<path d="M${xy(-76,17)} Q${xy(-55,5)} ${xy(-59,-14)} T${xy(-72,-43)} L${xy(-78,-58)} V${xy(-78,62)}Z" fill="#6d7868" opacity=".56"/>
<path d="M${xy(76,-53)} Q${xy(56,-28)} ${xy(64,-4)} T${xy(58,30)} L${xy(76,58)}Z" fill="#687566" opacity=".52"/>
<path d="M${xy(-68,43)} Q${xy(-43,34)} ${xy(-30,49)} T${xy(4,59)} L${xy(-72,66)}Z" fill="#737962" opacity=".5"/>
${[
  [-61,-10,13,25],[-60,-10,9.5,20],[-59,-10,6,14],[64,1,14,31],[63,1,10.5,24],[62,1,7,16],[-38,-39,14,12],[-38,-39,10,8],[-1,-66,25,8],
].map(([cx,cz,rx,ry],i)=>`<ellipse cx="${n(x(cx!))}" cy="${n(y(cz!))}" rx="${n(rx!*W/(VALLEY.x2-VALLEY.x1))}" ry="${n(ry!*H/(VALLEY.z2-VALLEY.z1))}" fill="none" stroke="#4e5848" stroke-width="1" stroke-dasharray="${i%2?'3 4':'none'}" opacity=".38"/>`).join('\n')}
<path d="M${xy(25,28)} Q${xy(35,25)} ${xy(42,32)} L${xy(39,38)} Q${xy(31,36)} ${xy(25,28)}Z" fill="#c1b18e" opacity=".74" stroke="#71664f" stroke-width="1"/>
<path d="M${xy(-57,40)} Q${xy(-48,34)} ${xy(-39,41)} L${xy(-42,49)} Q${xy(-53,50)} ${xy(-57,40)}Z" fill="#c3b48e" opacity=".72" stroke="#74684f" stroke-width="1"/>
${forestMarkup()}
<path d="${stream}" fill="none" stroke="#354a49" stroke-width="24" opacity=".63"/>
<path d="${stream}" fill="none" stroke="url(#water)" stroke-width="20"/>
<path d="${stream}" fill="none" stroke="url(#waterLines)" stroke-width="16"/>
<rect width="${W}" height="${H}" fill="url(#grain)" opacity=".8"/>
</svg>`;

function road(lane: readonly number[], index: number, main: boolean) {
  const [x1,z1,x2,z2,width] = lane;
  const d = `M${xy(x1,z1)} L${xy(x2,z2)}`;
  const w = width * avgScale;
  return `<g><path d="${d}" fill="none" stroke="#514534" stroke-width="${n(w+3.8)}" stroke-linecap="round" stroke-linejoin="round" opacity=".88"/>
    <path d="${d}" fill="none" stroke="${main?'#bba47c':'#c8b58e'}" stroke-width="${n(w)}" stroke-linecap="round" stroke-linejoin="round"/>
    <path d="${d}" fill="none" stroke="#75644c" stroke-width=".85" stroke-dasharray="1 4" stroke-linecap="round" opacity=".48"/>
  </g>`;
}

function roof(cx: number, cz: number, index: number, width: number, depth: number, yaw = 0) {
  const colors = ['#443b32','#594638','#6c5140','#795d45','#50463c'];
  const w = width * avgScale, d = depth * avgScale, rotation = -yaw * 180 / Math.PI;
  return `<g transform="translate(${n(x(cx))} ${n(y(cz))}) rotate(${n(rotation)})" filter="url(#shadow)">
    <path d="M${n(-w/2+1)} 3 0 ${n(-d/2+3)} ${n(w/2+1)} 3 ${n(w/2+2)} ${n(d/2+1)} 0 ${n(d/2+3)} ${n(-w/2)} ${n(d/2+1)}Z" fill="#30291f" opacity=".27"/>
    <path d="M${n(-w/2)} 0 0 ${n(-d/2)} ${n(w/2)} 0 ${n(w/2)} ${n(d/2)} 0 ${n(d/2+2)} ${n(-w/2)} ${n(d/2)}Z" fill="${colors[index%colors.length]}" stroke="#29251f" stroke-width="1.6" stroke-linejoin="round"/>
    <path d="M${n(-w/2)} 0 0 ${n(-d/2)} ${n(w/2)} 0" fill="none" stroke="#b49a73" stroke-width="1.6"/>
    <path d="M${n(-w/2+2)} 2 0 1 ${n(w/2-2)} 2" fill="none" stroke="#d0bb95" stroke-width=".85" opacity=".76"/>
    ${Array.from({length:5},(_,i)=>`<path d="M${n(-w/2+3)} ${n(4+i*2)} 0 ${n(2+i*2)} ${n(w/2-3)} ${n(4+i*2)}" stroke="#b89c73" stroke-width=".45" opacity=".42"/>`).join('')}
    <path d="M0 ${n(-d/2+1)}V${n(d/2+1)}" stroke="#382d23" stroke-width=".8" opacity=".9"/>
  </g>`;
}

const settlement = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="title desc">
<title id="title">Kuzdağ köy yolları ve yapıları</title><desc id="desc">Köyün kıvrımlı toprak yolları, ev kümeleri, meydanı, camisi ve uzak yapıları.</desc>
<defs><filter id="shadow" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="1.2" stdDeviation="1.1" flood-color="#241f18" flood-opacity=".34"/></filter></defs>
${[...MAIN_LANES.map(a=>({a,main:true})),...CORE_LANES.map(a=>({a,main:false})),...OUTER_LANES.map(a=>({a,main:false}))].map(({a,main},i)=>road(a,i,main)).join('\n')}
${OUTER_HOMES.map(([cx,cz,yaw],i)=>roof(cx,cz,i+8,5.2+(i%3)*.4,4.3+(i%2)*.3,yaw)).join('\n')}
${CORE_HOME_CENTRES.map(([cx,cz],i)=>{
  // Match the street-facing rotations and dimensions of the walk-in houses.
  const [width,depth,yaw] = [
    [6.2,5.4,-Math.PI/2], [5.6,4.8,Math.PI/2], [5.8,5,-Math.PI/2+.08],
    [6,5.2,Math.PI/2-.12], [6.4,5.4,-Math.PI*.6], [5.8,5,Math.PI*.45],
    [6,5.2,-Math.PI*.25], [5.8,5,Math.PI*.35],
  ][i];
  return roof(cx,cz,i,width,depth,yaw);
}).join('\n')}
<g transform="translate(${n(x(0))} ${n(y(4))})" filter="url(#shadow)"><path d="M-18-2 0-13 18-2 15 11-15 11Z" fill="#675544" stroke="#332b23" stroke-width="1.6"/><path d="M-18-2 0-13 18-2M-13 0 0-8 13 0" fill="none" stroke="#c5ac83" stroke-width="1.6"/><circle cy="1" r="3.2" fill="#d0c5a8" stroke="#4a4032"/></g>
<g transform="translate(${n(x(-10.5))} ${n(y(6))})" filter="url(#shadow)"><path d="M-14-6 0-15 14-6V10H-14Z" fill="#55473b" stroke="#302920" stroke-width="1.5"/><path d="M-14-6 0-15 14-6M-9-7 0-12 9-7" fill="none" stroke="#d4bd94" stroke-width="1.6"/><rect x="-3" y="-21" width="6" height="8" fill="#77644d" stroke="#302920"/><path d="M0-26v5m-2.5-2.5h5" stroke="#a44134" stroke-width="1.5"/></g>
<g transform="translate(${n(x(CLINIC.x))} ${n(y(CLINIC.z))})" filter="url(#shadow)"><path d="M-13 6V-5L0-14 13-5V6Z" fill="#b7a889" stroke="#514635" stroke-width="1.4"/><path d="M0-8v10m-5-5h10" stroke="#a13d32" stroke-width="2"/></g>
<g transform="translate(${n(x(-36))} ${n(y(8))})"><circle r="8.5" fill="#b8a781" stroke="#514635" stroke-width="1.25"/><path d="M-5-3h10M-5 0h10M-5 3h10M0-7v14" stroke="#62553f" stroke-width=".8"/></g>
${[OUTPOSTS.school,OUTPOSTS.station,OUTPOSTS.exchange].map((place,i)=>`<g transform="translate(${n(x(place.x))} ${n(y(place.z))})" filter="url(#shadow)"><path d="M-10 2 0-8 10 2V7H-10Z" fill="${i===0?'#72604a':'#675a49'}" stroke="#342c22" stroke-width="1.35"/><path d="M-10 2 0-8 10 2" fill="none" stroke="#d8c49e" stroke-width="1.2"/><path d="M-2 7V2H2V7" fill="none" stroke="#eadbbd" stroke-width=".9"/></g>`).join('\n')}
</svg>`;

const archiveSeal = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" role="img" aria-labelledby="title">
<title id="title">Kuzdağ köy arşivi damgası, 1993</title>
<circle cx="50" cy="50" r="46" fill="#d7cdb7" fill-opacity=".88" stroke="#984438" stroke-width="3.2"/>
<circle cx="50" cy="50" r="37" fill="none" stroke="#984438" stroke-width="1.7" stroke-dasharray="3 3"/>
<path d="M50 18v10m-5-5h10M50 72v10m-5-5h10" stroke="#984438" stroke-width="1.6"/>
<text x="50" y="46" text-anchor="middle" fill="#984438" font-family="monospace" font-size="12" font-weight="700" letter-spacing="1">KUZDAĞ</text>
<text x="50" y="62" text-anchor="middle" fill="#984438" font-family="monospace" font-size="9" letter-spacing=".7">ARŞİV · 1993</text>
</svg>`;

await mkdir(outputDir, { recursive: true });
await Promise.all([
  writeFile(resolve(outputDir, 'kuzdag-terrain-2026.svg'), terrain, 'utf8'),
  writeFile(resolve(outputDir, 'kuzdag-settlement-2026.svg'), settlement, 'utf8'),
  writeFile(resolve(outputDir, 'kuzdag-archive-seal-2026.svg'), archiveSeal, 'utf8'),
]);
console.log(`Generated three original map assets in ${outputDir}`);

