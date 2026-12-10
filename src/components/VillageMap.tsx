import { useState } from 'react';
import type { DistrictId } from '../game/types';
import { LANDMARKS, MUHTAR, VALLEY } from '../game/valley';
import { ESCAPE_POINT } from '../game/survival';

interface VillageMapProps {
  discoveredDistricts: DistrictId[];
  playerMapPos: { x: number; z: number; yaw: number };
  showEscape: boolean;
}

const SHEET = { width: 760, height: 600 } as const;
const MAP = { x: 20, y: 77, width: 720, height: 480 } as const;
const toX = (x: number) => MAP.x + ((x - VALLEY.x1) / (VALLEY.x2 - VALLEY.x1)) * MAP.width;
const toY = (z: number) => MAP.y + ((z - VALLEY.z1) / (VALLEY.z2 - VALLEY.z1)) * MAP.height;

function MapText({ x, y, children, anchor = 'middle', size = 9 }: {
  x: number; y: number; children: string; anchor?: 'start' | 'middle' | 'end'; size?: number;
}) {
  return (
    <text x={x} y={y} textAnchor={anchor} fontFamily="var(--mono), monospace" fontSize={size} fontWeight="700"
      letterSpacing="1.1" fill="#302920" stroke="#d9cfb9" strokeWidth="3" paintOrder="stroke" strokeLinejoin="round">
      {children}
    </text>
  );
}

function LandmarkStamp({ name, x, z, index, discovered }: {
  name: string; x: number; z: number; index: number; discovered: boolean;
}) {
  const px = toX(x), py = toY(z);
  return (
    <g aria-label={`${name}${discovered ? ', keşfedildi' : ', uzak'}`}>
      <circle cx={px} cy={py} r="11" fill="#e6ddca" stroke="#3a3329" strokeWidth="1.2" />
      <circle cx={px} cy={py} r="7.6" fill={discovered ? '#465346' : '#8a6e51'} stroke="#f3e9d4" strokeWidth=".9" />
      <text x={px} y={py + 2.4} textAnchor="middle" fontFamily="var(--mono),monospace" fontSize="6.1" fontWeight="700" fill="#fff2d7">{String(index + 1).padStart(2, '0')}</text>
      <circle cx={px} cy={py} r="15" fill="none" stroke={discovered ? '#455741' : '#715b40'} strokeWidth=".65" strokeDasharray="1.5 3" opacity=".85" />
    </g>
  );
}

/** The map artwork lives in generated, reusable SVG assets; this component only adds live game state. */
export function VillageMap({ discoveredDistricts, playerMapPos, showEscape }: VillageMapProps) {
  const [zoom, setZoom] = useState(1);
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
        <title id="village-map-title">Kuzdağ köyünün yeni harita çizimleri</title>
        <desc id="village-map-description">Sıfırdan üretilmiş arazi ve yerleşim görselleri: sisli dağ sırtları, orman, dere, kıvrımlı köy yolları ve evler. İşaretler oyuncunun konumuna göre güncellenir.</desc>
        <defs>
          <clipPath id="map-clip"><rect x={MAP.x} y={MAP.y} width={MAP.width} height={MAP.height}/></clipPath>
          <filter id="map-shadow" x="-40%" y="-40%" width="180%" height="180%"><feDropShadow dx="0" dy="1.2" stdDeviation="1.1" floodColor="#241f18" floodOpacity=".34"/></filter>
        </defs>
        <g clipPath="url(#map-clip)">
          <image href="/assets/maps/kuzdag-terrain-2026.svg" x={MAP.x} y={MAP.y} width={MAP.width} height={MAP.height} preserveAspectRatio="none"/>
          <image href="/assets/maps/kuzdag-settlement-2026.svg" x={MAP.x} y={MAP.y} width={MAP.width} height={MAP.height} preserveAspectRatio="none"/>

          <MapText x={toX(-49)} y={toY(-48)} size={8.5}>KARAÇAMLIK</MapText>
          <MapText x={toX(62)} y={toY(15)} size={8}>DOĞU SIRTI</MapText>
          <MapText x={toX(-45)} y={toY(-41)} size={7.5}>MEZARLIK TEPESİ</MapText>
          <MapText x={toX(-23)} y={toY(17)} anchor="start" size={7.5}>KÖY DERESİ</MapText>
          <MapText x={toX(1)} y={toY(-18)} size={7.5}>KUZDAĞ</MapText>
          <MapText x={toX(0)} y={toY(12)} size={7}>KÖY MEYDANI</MapText>

          {LANDMARKS.map((landmark, index) => (
            <g key={landmark.id} filter="url(#map-shadow)">
              <LandmarkStamp name={landmark.name} x={landmark.x} z={landmark.z} index={index} discovered={discoveredDistricts.includes(landmark.id)}/>
            </g>
          ))}
          <g transform={`translate(${toX(MUHTAR.x)} ${toY(MUHTAR.z)})`} aria-label="Muhtarlık">
            <rect x="-6.5" y="-6.5" width="13" height="13" fill="#a13d32" stroke="#34281f" strokeWidth="1.4"/>
            <path d="M-4 0h8M0-4v8" stroke="#f4e7ce" strokeWidth="1.2"/>
            <MapText x={9} y={-8} anchor="start" size={7}>MUHTARLIK</MapText>
          </g>
          {showEscape && <g transform={`translate(${toX(ESCAPE_POINT.x)} ${toY(ESCAPE_POINT.z)})`} aria-label="Kaçış noktası">
            <circle r="14" fill="#a13d32" fillOpacity=".12" stroke="#a13d32" strokeWidth="2" strokeDasharray="4 3"/>
            <path d="M0-8 6 6 0 3 -6 6Z" fill="#a13d32" stroke="#f1e3c9" strokeWidth="1.2"/>
            <MapText x={0} y={-20} size={7}>PERON · ÇIKIŞ</MapText>
          </g>}
          <g transform={`translate(${toX(playerMapPos.x)} ${toY(playerMapPos.z)})`} aria-label="Bulunduğunuz yer" filter="url(#map-shadow)">
            <circle r="14" fill="#a33d32" fillOpacity=".17"/>
            <circle r="7.3" fill="#a33d32" stroke="#f1e6d1" strokeWidth="1.2"/>
            <path d="M0-10 6 6 0 3 -6 6Z" transform={`rotate(${-playerMapPos.yaw*180/Math.PI})`} fill="#a33d32" stroke="#fff3dc" strokeWidth="1.6"/>
          </g>
        </g>

        <image href="/assets/maps/kuzdag-archive-seal-2026.svg" x="28" y="539" width="38" height="38"/>
        <g transform={`translate(${SHEET.width-43} 101)`}><text x="0" y="-13" textAnchor="middle" fontFamily="var(--mono), monospace" fontSize="11" fontWeight="700" fill="#382e22">K</text><path d="M0-8 7 9 0 5 -7 9Z" fill="#a23c32" stroke="#3f3025" strokeWidth="1"/><path d="M0 7v18" stroke="#3f3025" strokeWidth="1"/></g>
        <g transform="translate(637 556)"><path d="M0 0h76M0-4v8M76-4v8" stroke="#40372a" strokeWidth="1.4"/><text x="38" y="-7" textAnchor="middle" fontFamily="var(--mono), monospace" fontSize="9" fontWeight="700" fill="#40372a">20 METRE</text></g>
        <text x={SHEET.width/2} y={SHEET.height-13} textAnchor="middle" fontFamily="var(--mono), monospace" fontSize="8" letterSpacing="1.3" fill="#554937">ARŞİV KROKİSİ · KUZEY YUKARIDADIR · KIRMIZI OK YÖNÜNÜZÜ GÖSTERİR</text>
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
