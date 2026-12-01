import { useState } from 'react';
import type { DistrictId } from '../game/types';
import {
  CLINIC,
  CORE_HOME_CENTRES,
  CORE_LANES,
  LANDMARKS,
  MAIN_LANES,
  MUHTAR,
  OUTER_HOMES,
  OUTER_LANES,
  OUTPOSTS,
  VALLEY,
} from '../game/valley';
import { ESCAPE_POINT } from '../game/survival';

interface VillageMapProps {
  discoveredDistricts: DistrictId[];
  playerMapPos: { x: number; z: number; yaw: number };
  showEscape: boolean;
}

const SHEET = { width: 760, height: 600 } as const;
const MAP = { x: 20, y: 77, width: 720, height: 480 } as const;
const SCALE_X = MAP.width / (VALLEY.x2 - VALLEY.x1);
const SCALE_Y = MAP.height / (VALLEY.z2 - VALLEY.z1);
const SCALE = (SCALE_X + SCALE_Y) / 2;
const toX = (x: number) => MAP.x + ((x - VALLEY.x1) / (VALLEY.x2 - VALLEY.x1)) * MAP.width;
const toY = (z: number) => MAP.y + ((z - VALLEY.z1) / (VALLEY.z2 - VALLEY.z1)) * MAP.height;

// A fixed scatter keeps the wooded slopes richly drawn without making the map change each render.
const forest: Array<[number, number, number]> = [];
let seed = 199311;
const random = () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
for (let i = 0; i < 190; i++) {
  const x = -70 + random() * 142;
  const z = -75 + random() * 132;
  const outer = Math.hypot(x * 0.78, z * 0.92) > 39;
  const northRidge = z < -51;
  const westRidge = x < -47;
  const eastRidge = x > 47;
  const southRidge = z > 42;
  if ((outer || northRidge || westRidge || eastRidge || southRidge) && random() > 0.18) {
    forest.push([x, z, 0.62 + random() * 0.74]);
  }
}

function Pine({ x, y, scale = 1, tint = 0 }: { x: number; y: number; scale?: number; tint?: number }) {
  const color = ['#354239', '#455044', '#59604d'][tint % 3];
  return (
    <g transform={`translate(${x} ${y}) scale(${scale})`} opacity=".92">
      <path d="M0 8 5 10 0 12 -5 10Z" fill="#302a21" opacity=".25" />
      <path d="M0 -8 -4.8 1.1 -2.7 1.1 -5.5 6.2 5.5 6.2 2.7 1.1 4.8 1.1Z" fill={color} stroke="#292c25" strokeWidth=".65" strokeLinejoin="round" />
      <path d="M0 -5.5V5.5M-2.7 1.1H2.7" stroke="#c8bea2" strokeWidth=".55" opacity=".62" />
      <path d="M0 6v2.4" stroke="#68563f" strokeWidth=".9" />
    </g>
  );
}

function Roof({ x, z, index, width = 12, depth = 8, yaw = 0 }: { x: number; z: number; index: number; width?: number; depth?: number; yaw?: number }) {
  const roofColors = ['#51473c', '#665448', '#79644e', '#8a7258', '#5b5147'];
  const fill = roofColors[index % roofColors.length];
  const halfW = width / 2;
  const halfD = depth / 2;
  return (
    <g transform={`translate(${toX(x)} ${toY(z)}) rotate(${-yaw * 180 / Math.PI})`}>
      <path d={`M${-halfW + 1} 2 0 ${-halfD + 3} ${halfW + 1} 2 ${halfW + 2} ${halfD + 1} 0 ${halfD + 3} ${-halfW} ${halfD + 1}Z`} fill="#30291f" opacity=".28" />
      <path d={`M${-halfW} 0 0 ${-halfD} ${halfW} 0 ${halfW} ${halfD} 0 ${halfD + 2} ${-halfW} ${halfD}Z`} fill={fill} stroke="#332c23" strokeWidth="1.15" strokeLinejoin="round" />
      <path d={`M${-halfW} 0 0 ${-halfD} ${halfW} 0`} fill="none" stroke="#b49a73" strokeWidth="1.25" />
      <path d={`M${-halfW + 2} 2 0 1 ${halfW - 2} 2`} fill="none" stroke="#d0bb95" strokeWidth=".75" opacity=".7" />
      <path d={`M0 ${-halfD + 1}V${halfD + 1}`} stroke="#382d23" strokeWidth=".7" opacity=".8" />
    </g>
  );
}

function MapText({ x, y, children, anchor = 'middle', size = 10, className = '' }: {
  x: number; y: number; children: string; anchor?: 'start' | 'middle' | 'end'; size?: number; className?: string;
}) {
  return (
    <text x={x} y={y} textAnchor={anchor} fontFamily="var(--mono), 'IBM Plex Mono', monospace" fontSize={size}
      fontWeight="700" letterSpacing="1.15" className={className} fill="#302920" stroke="#d9cfb9"
      strokeWidth="3.1" paintOrder="stroke" strokeLinejoin="round">{children}</text>
  );
}

function LandmarkStamp({ id, name, x, z, index, discovered }: {
  id: string; name: string; x: number; z: number; index: number; discovered: boolean;
}) {
  const px = toX(x), py = toY(z), number = String(index + 1).padStart(2, '0');
  const isSquare = id === 'square';
  return (
    <g aria-label={`${name}${discovered ? ', keşfedildi' : ', uzak'}`}>
      <circle cx={px} cy={py} r={isSquare ? 13 : 10.5} fill="#e6ddca" stroke="#3a3329" strokeWidth="1.2" />
      <circle cx={px} cy={py} r={isSquare ? 9.2 : 7.5} fill={discovered ? '#465346' : '#8a6e51'} stroke="#f3e9d4" strokeWidth=".9" />
      {isSquare ? <path d={`M${px - 4.6} ${py - 1.8} ${px} ${py - 5.2} ${px + 4.6} ${py - 1.8} ${px + 4.6} ${py + 4.4} ${px - 4.6} ${py + 4.4}Z`} fill="none" stroke="#f1e6d0" strokeWidth="1.05" /> : null}
      <text x={px} y={py + 2.6} textAnchor="middle" fontFamily="var(--mono), monospace" fontSize="6.3" fontWeight="700" fill="#fff2d7">{number}</text>
      <circle cx={px} cy={py} r="15" fill="none" stroke={discovered ? '#455741' : '#715b40'} strokeWidth=".65" strokeDasharray="1.5 3" opacity=".85" />
    </g>
  );
}

function MountainPath({ points, fill, opacity = 1 }: { points: Array<[number, number]>; fill: string; opacity?: number }) {
  const d = `M${points.map(([x, z]) => `${toX(x)} ${toY(z)}`).join(' L')}Z`;
  return <path d={d} fill={fill} opacity={opacity} />;
}

/** Rebuilt illustrated village plan, tied to the same coordinates as the walkable world. */
export function VillageMap({ discoveredDistricts, playerMapPos, showEscape }: VillageMapProps) {
  const [zoom, setZoom] = useState(1);
  const scaleBar = 20 * SCALE_X;
  const viewWidth = SHEET.width / zoom, viewHeight = SHEET.height / zoom;
  const viewX = Math.max(0, Math.min(SHEET.width - viewWidth, toX(playerMapPos.x) - viewWidth / 2));
  const viewY = Math.max(0, Math.min(SHEET.height - viewHeight, toY(playerMapPos.z) - viewHeight / 2));
  const viewBox = zoom === 1 ? `0 0 ${SHEET.width} ${SHEET.height}` : `${viewX} ${viewY} ${viewWidth} ${viewHeight}`;
  const zoomBy = (amount: number) => setZoom((value) => Math.max(1, Math.min(3, Number((value + amount).toFixed(1)))));

  return (
    <figure className="relative isolate w-full overflow-hidden border border-[#514638] bg-[#d9cfb9] p-2.5 shadow-[0_18px_44px_#15110d55] sm:p-3">
      <div className="pointer-events-none absolute inset-[5px] border border-[#81745e]/65" />
      <figcaption className="relative flex flex-wrap items-end justify-between gap-x-4 gap-y-1 border-b border-[#71654f]/60 px-2 pb-2.5">
        <div>
          <p className="font-mono text-[8px] uppercase tracking-[.28em] text-[#8b3d32]">Kuzdağ Köy Arşivi · Kayıt 01</p>
          <p className="mt-1 font-display text-lg font-semibold tracking-[.13em] text-[#302619] sm:text-xl">KUZDAĞ KÖY PLANI</p>
        </div>
        <div className="text-right font-mono text-[8px] uppercase leading-relaxed tracking-[.14em] text-[#514534] sm:text-[9px]">
          <p>Anadolu · Kasım 1993</p><p>Dağ köyü · sisli hava</p>
        </div>
      </figcaption>

      <div className="relative z-10 flex flex-wrap items-center justify-end gap-1 border-b border-[#79684e]/45 px-1 py-1.5 font-mono text-[10px] uppercase tracking-[.1em] text-[#514534] sm:text-[9px]">
        <span className="mr-1">Yakınlık</span>
        <button type="button" aria-label="Haritayı uzaklaştır" onClick={() => zoomBy(-0.5)} disabled={zoom <= 1} className="grid h-11 w-11 place-items-center border border-[#79684e]/70 bg-[#cbbd9d] text-lg disabled:opacity-45">−</button>
        <output aria-live="polite" className="min-w-10 text-center">{zoom.toFixed(1)}×</output>
        <button type="button" aria-label="Haritayı yakınlaştır" onClick={() => zoomBy(0.5)} disabled={zoom >= 3} className="grid h-11 w-11 place-items-center border border-[#79684e]/70 bg-[#cbbd9d] text-lg disabled:opacity-45">+</button>
        <button type="button" aria-label="Tam harita görünümü" onClick={() => setZoom(1)} disabled={zoom === 1} className="h-11 border border-[#79684e]/70 bg-[#cbbd9d] px-3 disabled:opacity-45">Tümü</button>
      </div>

      <svg viewBox={viewBox} className="relative z-0 mt-2 block h-auto w-full border border-[#5f5544]/80" role="img" aria-labelledby="village-map-title village-map-description">
        <title id="village-map-title">Kuzdağ köyünün yeniden çizilmiş arazi planı</title>
        <desc id="village-map-description">Köy arşivindeki dağ evi fotoğraflarından esinlenen, gerçek yürüyüş yolları ve yapı konumlarına göre yeniden çizilmiş sisli dağ köyü planı. Orman, kayalık sırtlar, dere, meydan ve köy yapıları gösterilir.</desc>
        <defs>
          <linearGradient id="map-land" x2=".08" y2="1">
            <stop offset="0" stopColor="#909180"/><stop offset=".25" stopColor="#aaa78f"/><stop offset=".58" stopColor="#b9ae91"/><stop offset="1" stopColor="#a89c80"/>
          </linearGradient>
          <linearGradient id="map-peak" x2="0" y2="1"><stop stopColor="#d8d3c4"/><stop offset=".55" stopColor="#929184"/><stop offset="1" stopColor="#727666"/></linearGradient>
          <linearGradient id="map-stream" x2="1" y2=".2"><stop stopColor="#465e5e"/><stop offset=".5" stopColor="#81958b"/><stop offset="1" stopColor="#526a69"/></linearGradient>
          <pattern id="map-paper-grain" width="31" height="31" patternUnits="userSpaceOnUse">
            <circle cx="5" cy="7" r=".8" fill="#5e5140" opacity=".15"/><circle cx="24" cy="21" r=".7" fill="#8b7553" opacity=".15"/>
            <path d="M11 29h5M27 4h2" stroke="#fff5df" strokeWidth=".8" opacity=".38"/>
          </pattern>
          <pattern id="map-rock-hatch" width="7" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(28)"><path d="M0 0v8" stroke="#e5dfcc" strokeWidth="1" opacity=".27"/></pattern>
          <pattern id="map-water-lines" width="15" height="9" patternUnits="userSpaceOnUse"><path d="M0 3q4-3 8 0t8 0M-4 8q4-3 8 0t8 0" fill="none" stroke="#d2d9c8" strokeWidth=".8" opacity=".55"/></pattern>
          <filter id="map-shadow" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="1.3" stdDeviation="1.2" floodColor="#241f18" floodOpacity=".34"/></filter>
          <clipPath id="map-clip"><rect x={MAP.x} y={MAP.y} width={MAP.width} height={MAP.height}/></clipPath>
        </defs>

        <rect width={SHEET.width} height={SHEET.height} fill="#d7cdb7"/>
        <rect width={SHEET.width} height={SHEET.height} fill="url(#map-paper-grain)"/>
        <rect x="8" y="8" width={SHEET.width - 16} height={SHEET.height - 16} fill="none" stroke="#695b45" strokeWidth="1"/>
        <rect x={MAP.x} y={MAP.y} width={MAP.width} height={MAP.height} fill="url(#map-land)" stroke="#433b2d" strokeWidth="1.7"/>

        <g clipPath="url(#map-clip)">
          {/* A high, broken mountain wall frames the village like the archival photographs. */}
          <MountainPath points={[[-74,-57],[-66,-63],[-61,-70],[-53,-66],[-47,-75],[-39,-68],[-33,-77],[-25,-65],[-17,-71],[-9,-62],[-2,-75],[6,-66],[14,-72],[22,-61],[31,-69],[39,-62],[47,-72],[55,-64],[63,-68],[72,-57],[80,-61],[80,-82],[-74,-82]]} fill="url(#map-peak)"/>
          <MountainPath points={[[-74,-57],[-66,-63],[-61,-70],[-53,-66],[-47,-75],[-39,-68],[-33,-77],[-25,-65],[-17,-71],[-9,-62],[-2,-75],[6,-66],[14,-72],[22,-61],[31,-69],[39,-62],[47,-72],[55,-64],[63,-68],[72,-57],[80,-61],[80,-82],[-74,-82]]} fill="url(#map-rock-hatch)" opacity={0.88}/>
          <path d={`M${toX(-74)} ${toY(-57)}L${toX(-66)} ${toY(-63)} ${toX(-61)} ${toY(-70)} ${toX(-53)} ${toY(-66)} ${toX(-47)} ${toY(-75)} ${toX(-39)} ${toY(-68)} ${toX(-33)} ${toY(-77)} ${toX(-25)} ${toY(-65)} ${toX(-17)} ${toY(-71)} ${toX(-9)} ${toY(-62)} ${toX(-2)} ${toY(-75)} ${toX(6)} ${toY(-66)} ${toX(14)} ${toY(-72)} ${toX(22)} ${toY(-61)} ${toX(31)} ${toY(-69)} ${toX(39)} ${toY(-62)} ${toX(47)} ${toY(-72)} ${toX(55)} ${toY(-64)} ${toX(63)} ${toY(-68)} ${toX(72)} ${toY(-57)}`} fill="none" stroke="#eee7d4" strokeWidth="1.8" opacity=".78"/>

          {/* Irregular ridges and soft contour rings replace the old square survey grid. */}
          <path d={`M${toX(-76)} ${toY(17)} Q${toX(-55)} ${toY(5)} ${toX(-59)} ${toY(-14)} T${toX(-72)} ${toY(-43)} L${toX(-78)} ${toY(-58)} V${toY(62)}Z`} fill="#6d7868" opacity=".55"/>
          <path d={`M${toX(76)} ${toY(-53)} Q${toX(56)} ${toY(-28)} ${toX(64)} ${toY(-4)} T${toX(58)} ${toY(30)} L${toX(76)} ${toY(58)}Z`} fill="#687566" opacity=".5"/>
          <path d={`M${toX(-68)} ${toY(43)} Q${toX(-43)} ${toY(34)} ${toX(-30)} ${toY(49)} T${toX(4)} ${toY(59)} L${toX(-72)} ${toY(66)}Z`} fill="#737962" opacity=".48"/>
          {[
            [-61,-10,13,25],[-60,-10,9.5,20],[-59,-10,6,14],
            [64,1,14,31],[63,1,10.5,24],[62,1,7,16],
            [-38,-39,14,12],[-38,-39,10,8],[-1,-66,25,8],
          ].map(([x,z,rx,ry],i)=><ellipse key={`contour-${i}`} cx={toX(x)} cy={toY(z)} rx={rx*SCALE_X} ry={ry*SCALE_Y} fill="none" stroke="#4e5848" strokeWidth="1.1" strokeDasharray={i%2?'3 4':'none'} opacity=".38"/>)}

          {/* Small terraces and clearings break up the open ground around the hamlets. */}
          <path d={`M${toX(25)} ${toY(28)} Q${toX(35)} ${toY(25)} ${toX(42)} ${toY(32)} L${toX(39)} ${toY(38)} Q${toX(31)} ${toY(36)} ${toX(25)} ${toY(28)}Z`} fill="#c1b18e" opacity=".72" stroke="#71664f" strokeWidth=".8"/>
          <path d={`M${toX(-57)} ${toY(40)} Q${toX(-48)} ${toY(34)} ${toX(-39)} ${toY(41)} L${toX(-42)} ${toY(49)} Q${toX(-53)} ${toY(50)} ${toX(-57)} ${toY(40)}Z`} fill="#c3b48e" opacity=".7" stroke="#74684f" strokeWidth=".8"/>

          {forest.map(([x,z,s],i)=><Pine key={`forest-${i}`} x={toX(x)} y={toY(z)} scale={s} tint={i}/>) }

          {/* The stream curves through the settlement and passes the mill at its real crossing. */}
          <path d={`M${toX(-26)} ${toY(-80)} C${toX(-20)} ${toY(-55)} ${toX(-30)} ${toY(-34)} ${toX(-25)} ${toY(-18)} C${toX(-21)} ${toY(-2)} ${toX(-30)} ${toY(12)} ${toX(-24)} ${toY(25)} S${toX(-21)} ${toY(48)} ${toX(-26)} ${toY(66)}`} fill="none" stroke="#354a49" strokeWidth={5.2*SCALE+4} opacity=".65"/>
          <path d={`M${toX(-26)} ${toY(-80)} C${toX(-20)} ${toY(-55)} ${toX(-30)} ${toY(-34)} ${toX(-25)} ${toY(-18)} C${toX(-21)} ${toY(-2)} ${toX(-30)} ${toY(12)} ${toX(-24)} ${toY(25)} S${toX(-21)} ${toY(48)} ${toX(-26)} ${toY(66)}`} fill="none" stroke="url(#map-stream)" strokeWidth={5.2*SCALE}/>
          <path d={`M${toX(-26)} ${toY(-80)} C${toX(-20)} ${toY(-55)} ${toX(-30)} ${toY(-34)} ${toX(-25)} ${toY(-18)} C${toX(-21)} ${toY(-2)} ${toX(-30)} ${toY(12)} ${toX(-24)} ${toY(25)} S${toX(-21)} ${toY(48)} ${toX(-26)} ${toY(66)}`} fill="none" stroke="url(#map-water-lines)" strokeWidth={4.3*SCALE}/>

          {/* Hand-inked dirt roads have a soft shoulder and two wheel-worn tracks. */}
          {[...MAIN_LANES,...CORE_LANES,...OUTER_LANES].map(([x1,z1,x2,z2,width],i)=>{
            const w=width*SCALE, d=`M${toX(x1)} ${toY(z1)}L${toX(x2)} ${toY(z2)}`;
            const main=i<MAIN_LANES.length;
            return <g key={`road-${i}`}>
              <path d={d} fill="none" stroke="#554733" strokeWidth={w+3.4} strokeLinecap="round" strokeLinejoin="round" opacity=".86"/>
              <path d={d} fill="none" stroke={main?'#bea981':'#c9b58c'} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round"/>
              <path d={d} fill="none" stroke="#75644c" strokeWidth=".8" strokeDasharray="1 4" strokeLinecap="round" opacity=".52"/>
            </g>;
          })}

          {/* Roofs sit on the exact foundations used in the playable village. */}
          {OUTER_HOMES.map(([x,z,yaw],i)=><Roof key={`outer-roof-${i}`} x={x} z={z} yaw={yaw} index={i+8} width={10+(i%3)} depth={7+(i%2)}/>)}
          {CORE_HOME_CENTRES.map(([x,z],i)=><Roof key={`core-roof-${i}`} x={x} z={z} index={i} width={12+(i%2)*1.4} depth={9+(i%3)}/>)}

          {/* Civic roofs, courtyard walls and the square’s shared well give the centre a readable silhouette. */}
          <g transform={`translate(${toX(0)} ${toY(4)})`} filter="url(#map-shadow)">
            <path d="M-17 -2 0 -12 17 -2 14 11 -14 11Z" fill="#675544" stroke="#332b23" strokeWidth="1.5"/>
            <path d="M-17 -2 0 -12 17 -2M-13 0 0 -8 13 0" fill="none" stroke="#c5ac83" strokeWidth="1.5"/>
            <circle cx="0" cy="1" r="3.3" fill="#d0c5a8" stroke="#4a4032" strokeWidth="1"/>
          </g>
          <g transform={`translate(${toX(-10.5)} ${toY(6)})`} filter="url(#map-shadow)">
            <path d="M-13 -6 0 -14 13 -6 13 9 -13 9Z" fill="#55473b" stroke="#302920" strokeWidth="1.5"/>
            <path d="M-13 -6 0 -14 13 -6M-9 -7 0 -12 9 -7" fill="none" stroke="#d4bd94" strokeWidth="1.5"/>
            <rect x="-3" y="-19" width="6" height="7" fill="#77644d" stroke="#302920" strokeWidth="1"/>
            <path d="M0 -24v5m-2.5-2.5h5" stroke="#a44134" strokeWidth="1.4"/>
          </g>
          <g transform={`translate(${toX(CLINIC.x)} ${toY(CLINIC.z)})`} filter="url(#map-shadow)">
            <path d="M-12 5V-5L0-13 12-5V5Z" fill="#b7a889" stroke="#514635" strokeWidth="1.35"/>
            <path d="M0 -7v9m-4.5-4.5h9" stroke="#a13d32" strokeWidth="2"/>
          </g>
          <g transform={`translate(${toX(-36)} ${toY(8)})`}>
            <circle r="8.2" fill="#b8a781" stroke="#514635" strokeWidth="1.2"/><path d="M-5-3h10M-5 0h10M-5 3h10M0-7v14" stroke="#62553f" strokeWidth=".8"/>
          </g>
          {[OUTPOSTS.school,OUTPOSTS.station,OUTPOSTS.exchange].map((place,i)=><g key={place.name} transform={`translate(${toX(place.x)} ${toY(place.z)})`} filter="url(#map-shadow)">
            <path d="M-10 2 0-7 10 2V7H-10Z" fill={i===0?'#72604a':'#675a49'} stroke="#342c22" strokeWidth="1.3"/>
            <path d="M-10 2 0-7 10 2" fill="none" stroke="#d8c49e" strokeWidth="1.2"/><path d="M-2 7V2H2V7" fill="none" stroke="#eadbbd" strokeWidth=".9"/>
          </g>)}

          {/* Inked labels live beside the real structures, not on top of every road. */}
          <MapText x={toX(-49)} y={toY(-48)} size={9}>KARAÇAMLIK</MapText>
          <MapText x={toX(62)} y={toY(15)} size={8.5}>DOĞU SIRTI</MapText>
          <MapText x={toX(-45)} y={toY(-41)} size={8}>MEZARLIK TEPESİ</MapText>
          <MapText x={toX(-23)} y={toY(17)} anchor="start" size={8}>KÖY DERESİ</MapText>
          <MapText x={toX(1)} y={toY(-18)} size={8}>KUZDAĞ</MapText>
          <MapText x={toX(0)} y={toY(12)} size={7.5}>KÖY MEYDANI</MapText>

          {LANDMARKS.map((landmark,index)=><g key={landmark.id} filter="url(#map-shadow)"><LandmarkStamp id={landmark.id} name={landmark.name} x={landmark.x} z={landmark.z} index={index} discovered={discoveredDistricts.includes(landmark.id)}/></g>)}
          <g transform={`translate(${toX(MUHTAR.x)} ${toY(MUHTAR.z)})`} aria-label="Muhtarlık">
            <rect x="-6.5" y="-6.5" width="13" height="13" fill="#a13d32" stroke="#34281f" strokeWidth="1.4"/><path d="M-4 0h8M0-4v8" stroke="#f4e7ce" strokeWidth="1.2"/>
            <MapText x={9} y={-8} anchor="start" size={7.5}>MUHTARLIK</MapText>
          </g>
          {showEscape&&<g transform={`translate(${toX(ESCAPE_POINT.x)} ${toY(ESCAPE_POINT.z)})`} aria-label="Kaçış noktası">
            <circle r="14" fill="#a13d32" fillOpacity=".12" stroke="#a13d32" strokeWidth="2" strokeDasharray="4 3"/><path d="M0-8 6 6 0 3 -6 6Z" fill="#a13d32" stroke="#f1e3c9" strokeWidth="1.2"/><MapText x={0} y={-20} size={7.5}>PERON · ÇIKIŞ</MapText>
          </g>}
          <g transform={`translate(${toX(playerMapPos.x)} ${toY(playerMapPos.z)})`} aria-label="Bulunduğunuz yer" filter="url(#map-shadow)">
            <circle r="14" fill="#a33d32" fillOpacity=".17"/><circle r="7.3" fill="#a33d32" stroke="#f1e6d1" strokeWidth="1.2"/><path d="M0-10 6 6 0 3 -6 6Z" transform={`rotate(${-playerMapPos.yaw*180/Math.PI})`} fill="#a33d32" stroke="#fff3dc" strokeWidth="1.6"/>
          </g>
        </g>

        <g transform={`translate(${SHEET.width-43} 101)`}><text x="0" y="-13" textAnchor="middle" fontFamily="var(--mono), monospace" fontSize="11" fontWeight="700" fill="#382e22">K</text><path d="M0-8 7 9 0 5 -7 9Z" fill="#a23c32" stroke="#3f3025" strokeWidth="1"/><path d="M0 7v18" stroke="#3f3025" strokeWidth="1"/></g>
        <g transform={`translate(${SHEET.width-125} ${SHEET.height-39})`}><path d={`M0 0h${scaleBar}M0-4v8M${scaleBar}-4v8`} stroke="#40372a" strokeWidth="1.4"/><text x={scaleBar/2} y="-7" textAnchor="middle" fontFamily="var(--mono), monospace" fontSize="9" fontWeight="700" fill="#40372a">20 METRE</text></g>
        <g transform="translate(46 541) rotate(-9)"><circle r="18" fill="none" stroke="#9a4438" strokeWidth="1.25" opacity=".88"/><circle r="14" fill="none" stroke="#9a4438" strokeWidth=".7" strokeDasharray="2 2" opacity=".84"/><text x="0" y="-1" textAnchor="middle" fontFamily="var(--mono), monospace" fontSize="5.5" fontWeight="700" letterSpacing=".5" fill="#984438">KUZDAĞ</text><text x="0" y="6" textAnchor="middle" fontFamily="var(--mono), monospace" fontSize="4.5" fill="#984438">ARŞİV · 1993</text></g>
        <text x={SHEET.width/2} y={SHEET.height-13} textAnchor="middle" fontFamily="var(--mono), monospace" fontSize="8" letterSpacing="1.35" fill="#554937">ARŞİV KROKİSİ · KUZEY YUKARIDADIR · KIRMIZI OK YÖNÜNÜZÜ GÖSTERİR</text>
      </svg>

      <div className="relative mt-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-[#79684e]/55 px-1 pt-2 font-mono text-[8px] uppercase tracking-[.12em] text-[#493d2d] sm:text-[9px]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
          <span className="inline-flex items-center gap-1.5"><i className="inline-block h-[3px] w-5 bg-[#c1ad88] ring-1 ring-[#554733]"/>Toprak yol</span>
          <span className="inline-flex items-center gap-1.5"><i className="inline-block h-[3px] w-5 bg-[#81958b] ring-1 ring-[#394f50]"/>Köy deresi</span>
          <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-full border border-[#4a3c2c] bg-[#465346]"/>Bilinen</span>
          <span className="inline-flex items-center gap-1.5"><i className="inline-block h-2.5 w-2.5 rounded-full border border-[#4a3c2c] bg-[#8a6e51]"/>Uzak bölge</span>
        </div>
        <span className="tracking-[.09em]">{discoveredDistricts.length} / {LANDMARKS.length} bölge kaydedildi</span>
      </div>
    </figure>
  );
}
