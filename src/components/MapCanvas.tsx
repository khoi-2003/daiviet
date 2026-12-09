import { useEffect, useRef, useState } from 'react';
import { createGame } from '@/game/phaserGame';
import type { PhaserHandle } from '@/game/phaserGame';
import type { MapSceneCallbacks } from '@/game/scenes/StrategicMapScene';
import type { GameState } from '@/game/types';
import { MAP_HEIGHT, MAP_WIDTH, MOUNTAINS, PROVINCES, RIVERS, SEA_AREA } from '@/game/data/nations';
import { SETTLEMENTS_BY_PROVINCE } from '@/game/data/settlements';
import { hexColor } from '@/game/selectors';

export interface MapLayerToggles { labels: boolean; borders: boolean; terrain: boolean; }
interface Props {
  getState: () => GameState;
  onProvinceClick: (provinceId: string) => void;
  selectedProvinceId: string | null;
  layers: MapLayerToggles;
  overlay: 'nation' | 'terrain' | 'order';
  focusProvinceId: string | null;
}
const terrainColors: Record<string, string> = { plains: '#8eaa69', hills: '#b49a64', mountains: '#88847b', coast: '#6e9eaa', river_delta: '#72a77d' };
const formatThousands = (value: number) => value >= 1000 ? (value / 1000).toFixed(value >= 10000 ? 0 : 1).replace(/\.0$/, '') + 'M' : Math.round(value) + 'k';

export default function MapCanvas({ getState, onProvinceClick, selectedProvinceId, layers, overlay, focusProvinceId }: Props) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const handleRef = useRef<PhaserHandle | null>(null);
  const clickRef = useRef(onProvinceClick);
  const selectedRef = useRef(selectedProvinceId);
  const dragRef = useRef<{ x: number; y: number; viewX: number; viewY: number; moved: boolean } | null>(null);
  const [view, setView] = useState({ x: 0, y: 0, width: MAP_WIDTH, height: MAP_HEIGHT });
  const [dragging, setDragging] = useState(false);
  clickRef.current = onProvinceClick;
  selectedRef.current = selectedProvinceId;
  const state = getState();

  useEffect(() => {
    if (!containerRef.current || handleRef.current) return;
    const callbacks: MapSceneCallbacks = { onProvinceClick: (id) => clickRef.current(id), onProvinceHover: () => {} };
    const host = containerRef.current;
    host.style.position = 'absolute'; host.style.inset = '0'; host.style.width = '100%'; host.style.height = '100%';
    handleRef.current = createGame(host, getState, callbacks);
    const canvas = handleRef.current.game.canvas;
    canvas.style.display = 'block'; canvas.style.width = '100%'; canvas.style.height = '100%';
    canvas.style.position = 'absolute'; canvas.style.inset = '0';
    // The React SVG layer above is the reliable visible map; Phaser remains available for its camera and future effects.
    canvas.style.opacity = '0';
    return () => { handleRef.current?.destroy(); handleRef.current = null; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { handleRef.current?.scene?.setSelected(selectedProvinceId); }, [selectedProvinceId]);
  useEffect(() => { handleRef.current?.scene?.setLayers(layers); }, [layers]);
  useEffect(() => { handleRef.current?.scene?.setOverlay(overlay); }, [overlay]);
  useEffect(() => {
    if (!focusProvinceId) return;
    const province = PROVINCES.find((item) => item.id === focusProvinceId);
    if (province) {
      const width = Math.min(MAP_WIDTH, view.width);
      const height = Math.min(MAP_HEIGHT, view.height);
      setView({ x: Math.max(0, Math.min(MAP_WIDTH - width, province.center.x - width / 2)), y: Math.max(0, Math.min(MAP_HEIGHT - height, province.center.y - height / 2)), width, height });
    }
    handleRef.current?.scene?.centerOn(focusProvinceId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusProvinceId]);

  const handleWheel = (event: React.WheelEvent<SVGSVGElement>) => {
    event.preventDefault();
    const factor = event.deltaY > 0 ? 1.15 : 0.87;
    setView((old) => {
      const width = Math.max(360, Math.min(MAP_WIDTH, old.width * factor));
      const height = Math.max(240, Math.min(MAP_HEIGHT, old.height * factor));
      const x = Math.max(0, Math.min(MAP_WIDTH - width, old.x + (old.width - width) / 2));
      const y = Math.max(0, Math.min(MAP_HEIGHT - height, old.y + (old.height - height) / 2));
      return { x, y, width, height };
    });
  };
  const handlePointerDown = (event: React.PointerEvent<SVGSVGElement>) => {
    dragRef.current = { x: event.clientX, y: event.clientY, viewX: view.x, viewY: view.y, moved: false };
    event.currentTarget.setPointerCapture(event.pointerId);
  };
  const handlePointerMove = (event: React.PointerEvent<SVGSVGElement>) => {
    const drag = dragRef.current;
    if (!drag || !(event.buttons & 1)) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const dx = (event.clientX - drag.x) * view.width / rect.width;
    const dy = (event.clientY - drag.y) * view.height / rect.height;
    if (Math.abs(dx) + Math.abs(dy) > 4) { drag.moved = true; setDragging(true); }
    if (drag.moved) setView((old) => ({ ...old, x: Math.max(0, Math.min(MAP_WIDTH - old.width, drag.viewX - dx)), y: Math.max(0, Math.min(MAP_HEIGHT - old.height, drag.viewY - dy)) }));
  };
  const handlePointerUp = () => { dragRef.current = null; setDragging(false); };

  return <div className="absolute inset-0 h-full w-full min-h-[320px] min-w-[320px] overflow-hidden bg-[#cdbf9a]" style={{ minHeight: 320 }}>
    <div ref={containerRef} className="absolute inset-0" />
    <svg viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`} preserveAspectRatio="xMidYMid meet" className="absolute inset-0 z-[2] h-full w-full select-none" role="img" aria-label="Bản đồ chiến lược Đại Việt và các nước lân bang" onWheel={handleWheel} onPointerDown={handlePointerDown} onPointerMove={handlePointerMove} onPointerUp={handlePointerUp} onPointerCancel={handlePointerUp} style={{ cursor: dragging ? 'grabbing' : 'grab', touchAction: 'none' }}>
      <rect x="0" y="0" width={MAP_WIDTH} height={MAP_HEIGHT} fill="#e6d8b5" />
      <polygon points={SEA_AREA.polygon.map(p => p.x + ',' + p.y).join(' ')} fill="#9bb8b8" stroke="#5d8b91" strokeWidth="5" />
      {PROVINCES.map((province) => {
        const owner = state.provinceOwners[province.id];
        const order = state.provinceAdministration?.[province.id]?.order ?? 50;
        const fill = overlay === 'terrain' ? terrainColors[province.terrain] : overlay === 'order' ? (order >= 70 ? '#4f8b55' : order >= 45 ? '#c5a94d' : '#b85b49') : owner ? hexColor(owner) : '#b8a987';
        const selected = selectedProvinceId === province.id;
        const population = state.provinceEconomy?.[province.id]?.population ?? 0;
        const army = state.provinceArmies[province.id] ?? 0;
        const settlement = SETTLEMENTS_BY_PROVINCE[province.id]?.find(item => item.kind === 'citadel');
        return <g key={province.id} onClick={(event) => { if (dragRef.current?.moved) { event.stopPropagation(); return; } onProvinceClick(province.id); }} style={{ cursor: 'pointer' }}>
          <polygon points={province.polygon.map(p => p.x + ',' + p.y).join(' ')} fill={fill} fillOpacity="0.88" stroke={selected ? '#fff1a8' : '#554936'} strokeWidth={selected ? 8 : layers.borders ? 3 : 1.2} />
          {layers.labels && <text x={province.center.x} y={province.center.y + 5} textAnchor="middle" fontFamily="Arial, Tahoma, sans-serif" fontSize={Math.max(13, view.width / 95)} fontWeight="700" fill="#30291f" stroke="#f3e7c9" strokeWidth="4" paintOrder="stroke">{province.name}</text>}
          {province.isCapital && <text x={province.center.x} y={province.center.y - 22} textAnchor="middle" fontSize={Math.max(20, view.width / 70)} fill="#8b2f1d" stroke="#fff0c8" strokeWidth="4" paintOrder="stroke">♛</text>}
          {!province.isCapital && settlement && <text x={province.center.x} y={province.center.y - 18} textAnchor="middle" fontSize={Math.max(14, view.width / 95)} fill="#59442d" stroke="#f3e7c9" strokeWidth="3" paintOrder="stroke">▣</text>}
          {army > 0.1 && <text x={province.center.x + 20} y={province.center.y + 23} fontSize={Math.max(11, view.width / 130)} fontWeight="700" fill="#7a241c" stroke="#fff0c8" strokeWidth="3" paintOrder="stroke">⚔ {formatThousands(army)}</text>}
          {population > 0 && view.width < 1050 && <text x={province.center.x} y={province.center.y + 24} textAnchor="middle" fontSize={Math.max(10, view.width / 145)} fill="#36452b" stroke="#f3e7c9" strokeWidth="3" paintOrder="stroke">{formatThousands(population)} dân</text>}
        </g>;
      })}
      {layers.terrain && <>
        {RIVERS.map(river => <polyline key={river.id} points={river.path.map(p => p.x + ',' + p.y).join(' ')} fill="none" stroke="#4c9ba7" strokeWidth={river.width + 2} strokeLinecap="round" opacity="0.85" />)}
        {MOUNTAINS.map(range => <g key={range.id}><polyline points={range.path.map(p => p.x + ',' + p.y).join(' ')} fill="none" stroke="#786c5c" strokeWidth="7" strokeDasharray="4 9" />{range.peaks.map((peak,index) => <path key={index} d={`M ${peak.x-12} ${peak.y+10} L ${peak.x} ${peak.y-14} L ${peak.x+12} ${peak.y+10} Z`} fill="#71695e" stroke="#f0e5cb" strokeWidth="2" />)}</g>)}
      </>}
    </svg>
    <div className="absolute bottom-3 left-3 z-10 rounded border border-[#9b835e] bg-[#f4ead3]/95 px-3 py-1.5 text-[10px] text-[#59442d] shadow">Lăn chuột: phóng to · Kéo: di chuyển · Bấm tỉnh: thanh tra</div>
  </div>;
}
