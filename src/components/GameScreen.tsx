import { useMemo, useState } from 'react';
import {
  Coins, CircleDollarSign, Wheat, Users, Crown, Shield, Swords, Save, Flag, ChevronRight, ScrollText, Map as MapIcon, EyeOff, Tag, Mountain, ArrowRight,
} from 'lucide-react';
import MapCanvas, { type MapLayerToggles } from './MapCanvas';
import { NATIONS, PROVINCES, PROVINCE_BY_ID } from '@/game/data/nations';
import { computeEconomy } from '@/game/systems/economy';
import { listRelations } from '@/game/systems/diplomacy';
import { saveGame } from '@/game/systems/save';
import { advanceMonth } from '@/game/systems/turnLoop';
import { BUILDING_DEFINITIONS, buildProvinceBuilding } from '@/game/systems/buildings';
import { getProvinceInfo, hexColor, NATION_LABEL, RELATION_LABEL, TERRAIN_LABEL } from '@/game/selectors';
import type { BuildingType, GameState } from '@/game/types';

interface Props {
  state: GameState;
  onStateChange: (next: GameState) => void;
  onExit: () => void;
}

type LeftTab = 'nation' | 'diplomacy' | 'log';

export default function GameScreen({ state, onStateChange, onExit }: Props) {
  const [selectedProvinceId, setSelectedProvinceId] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<LeftTab>('nation');
  const [saveName, setSaveName] = useState('');
  const [showSaveInput, setShowSaveInput] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [layers, setLayers] = useState<MapLayerToggles>({ labels: true, borders: true, terrain: true });

  const player = state.nations[state.playerNation];
  const economy = useMemo(() => computeEconomy(state, state.playerNation), [state]);
  const relations = useMemo(() => listRelations(state, state.playerNation), [state]);
  const provinceInfo = selectedProvinceId ? getProvinceInfo(state, selectedProvinceId) : undefined;
  const selectedProvinceBuildings = selectedProvinceId ? (state.provinceBuildings?.[selectedProvinceId] ?? []) : [];

  const ownedProvinces = PROVINCES.filter((p) => state.provinceOwners[p.id] === state.playerNation);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2500);
  };

  const handleAdvanceMonth = () => {
    // Work on a copy so React receives a new state reference and can re-render safely.
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const previousYear = nextState.currentYear;

    advanceMonth(nextState);

    if (nextState.currentYear !== previousYear) {
      nextState.history.push({
        year: nextState.currentYear,
        text: `Bước sang năm ${nextState.currentYear}. Các nước trong khu vực đã hoàn tất lượt quyết sách.`,
      });
    }

    onStateChange(nextState);
    flash(
      nextState.currentYear !== previousYear
        ? `Năm mới ${nextState.currentYear}. Triều đình đã cập nhật tình hình quốc gia.`
        : `Đã chuyển sang tháng ${nextState.currentMonth}/${nextState.currentYear}.`
    );
  };

  const handleBuild = (type: BuildingType) => {
    if (!selectedProvinceId) return;
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const result = buildProvinceBuilding(nextState, selectedProvinceId, type);
    if (result.success) onStateChange(nextState);
    flash(result.message);
  };

  const handleSave = () => {
    const name = saveName.trim() || `Đại Việt năm ${state.currentYear}`;
    saveGame(state, name);
    setShowSaveInput(false);
    setSaveName('');
    flash(`Đã lưu ván "${name}".`);
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#cdbf9a] text-[#3b2d1c] font-serif overflow-hidden">
      {/* ===== Top resource bar ===== */}
      <header className="flex items-center gap-4 px-4 py-2 bg-[#3b2d1c] text-[#f0e6cf] shadow-md z-10">
        <button
          onClick={onExit}
          className="flex items-center gap-2 text-sm hover:text-white transition-colors"
          title="Về menu chính"
        >
          <Flag size={16} /> Đại Việt 1428
        </button>
        <div className="h-6 w-px bg-[#6b543c]" />
        <div className="flex items-center gap-6 text-sm">
          <span className="flex items-center gap-1.5" title="Tiền đồng">
            <Coins size={16} className="text-amber-200" />
            {Math.floor(player.resources.copperCash)} ({economy.netCopper >= 0 ? '+' : ''}
            {economy.netCopper.toFixed(1)}/th)
          </span>
          <span className="flex items-center gap-1.5" title="Bạc">
            <CircleDollarSign size={16} className="text-slate-200" />
            {Math.floor(player.resources.silver)}
          </span>
          <span className="flex items-center gap-1.5" title="Lúa">
            <Wheat size={16} className="text-green-300" />
            {Math.floor(player.resources.rice)} ({economy.netRice >= 0 ? '+' : ''}
            {economy.netRice.toFixed(1)}/th)
          </span>
          <span className="flex items-center gap-1.5" title="Nhân khẩu">
            <Users size={16} className="text-orange-200" />
            {Math.floor(player.resources.manpower)}
          </span>
          <span className="flex items-center gap-1.5" title="Danh vọng">
            <Crown size={16} className="text-amber-300" />
            {Math.floor(player.resources.prestige)}
          </span>
          <span className="flex items-center gap-1.5" title="Quân đội">
            <Swords size={16} />
            {player.army}
          </span>
          <span className="flex items-center gap-1.5" title="Ổn định">
            <Shield size={16} />
            {Math.floor(player.stability)}%
          </span>
        </div>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span>
            Tháng {state.currentMonth}/{state.currentYear}
          </span>
          <button
            onClick={handleAdvanceMonth}
            className="flex items-center gap-1.5 px-3 py-1 rounded bg-[#7d9b5e] hover:bg-[#6a8550] text-white font-semibold transition-colors"
            title="Thu thuế, sản xuất lương thực, trả quân phí và xử lý lượt các nước"
          >
            Kết thúc tháng <ArrowRight size={15} />
          </button>
          {showSaveInput ? (
            <div className="flex items-center gap-2">
              <input
                autoFocus
                value={saveName}
                onChange={(e) => setSaveName(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSave()}
                placeholder="Tên ván lưu…"
                className="px-2 py-1 rounded bg-[#57432e] text-[#f0e6cf] placeholder-[#a08e6e] outline-none text-sm w-48"
              />
              <button onClick={handleSave} className="px-2 py-1 rounded bg-[#7d9b5e] hover:bg-[#6a8550] text-white text-sm">
                Lưu
              </button>
              <button
                onClick={() => setShowSaveInput(false)}
                className="px-2 py-1 rounded border border-[#8a7355] text-sm hover:bg-[#57432e]"
              >
                Huỷ
              </button>
            </div>
          ) : (
            <button
              onClick={() => setShowSaveInput(true)}
              className="flex items-center gap-1.5 px-3 py-1 rounded border border-[#8a7355] hover:bg-[#57432e] transition-colors"
            >
              <Save size={15} /> Lưu game
            </button>
          )}
        </div>
      </header>

      <div className="flex-1 flex min-h-0">
        {/* ===== Left menu ===== */}
        <aside className="w-72 shrink-0 bg-[#e6d8b5] border-r-2 border-[#b09869] flex flex-col">
          <div className="flex border-b border-[#b09869]">
            {(
              [
                ['nation', 'Quốc gia', Crown],
                ['diplomacy', 'Ngoại giao', ScrollText],
                ['log', 'Sử sách', MapIcon],
              ] as const
            ).map(([id, label, Icon]) => (
              <button
                key={id}
                onClick={() => setLeftTab(id)}
                className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 text-sm transition-colors ${
                  leftTab === id ? 'bg-[#d8c79c] font-semibold' : 'hover:bg-[#eee3c8]'
                }`}
              >
                <Icon size={14} /> {label}
              </button>
            ))}
          </div>

          <div className="flex-1 overflow-y-auto p-4 text-sm space-y-4">
            {leftTab === 'nation' && (
              <>
                <div>
                  <p className="font-semibold text-base">{NATION_LABEL[state.playerNation]}</p>
                  <p className="text-[#6b543c] mt-1">
                    Sở hữu {ownedProvinces.length} tỉnh, quân số {player.army} nghìn, hạm đội{' '}
                    {player.navy} thuyền.
                  </p>
                </div>
                <div>
                  <p className="font-semibold mb-1">Thuế theo tháng</p>
                  <ul className="text-[#6b543c] space-y-0.5">
                    <li>Thu tiền đồng: {economy.copperIncome.toFixed(1)}</li>
                    <li>Quân phí: -{economy.copperUpkeep.toFixed(1)}</li>
                    <li>Lúa thu nhập: {economy.riceIncome.toFixed(1)}</li>
                    <li>Lúa quân ăn: -{economy.riceConsumption.toFixed(1)}</li>
                    <li>Nhân khẩu tăng: +{economy.manpowerGrowth.toFixed(1)}</li>
                  </ul>
                </div>
                <div>
                  <p className="font-semibold mb-1">Các tỉnh</p>
                  <ul className="space-y-1">
                    {ownedProvinces.map((p) => (
                      <li key={p.id} className="flex items-center justify-between text-[#6b543c]">
                        <span>{p.name}</span>
                        <span className="text-xs">{TERRAIN_LABEL[p.terrain]}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </>
            )}

            {leftTab === 'diplomacy' && (
              <ul className="space-y-3">
                {relations.map((rel) => (
                  <li key={rel.other} className="rounded border border-[#c4ab7a] p-3">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block w-3 h-3 rounded-sm border border-[#4a3826]"
                        style={{ backgroundColor: hexColor(rel.other) }}
                      />
                      <span className="font-semibold">{NATION_LABEL[rel.other]}</span>
                      <span
                        className={`ml-auto text-xs px-2 py-0.5 rounded ${
                          rel.relation === 'war' ? 'bg-[#b0492f] text-white' : 'bg-[#c4ab7a] text-[#3b2d1c]'
                        }`}
                      >
                        {RELATION_LABEL[rel.relation]}
                      </span>
                    </div>
                    {rel.relation === 'truce' && rel.truceUntilYear && (
                      <p className="mt-1 text-xs text-[#6b543c]">Hết hạn sau năm {rel.truceUntilYear}.</p>
                    )}
                  </li>
                ))}
              </ul>
            )}

            {leftTab === 'log' && (
              <ul className="space-y-2">
                {state.history
                  .slice(-30)
                  .reverse()
                  .map((entry, i) => (
                    <li key={i} className="border-l-2 border-[#b09869] pl-3">
                      <p className="text-xs text-[#8a7355]">Năm {entry.year}</p>
                      <p className="text-[#4a3826]">{entry.text}</p>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </aside>

        {/* ===== Center map ===== */}
        <main className="flex-1 relative min-w-0">
          <MapCanvas
            getState={() => state}
            onProvinceClick={setSelectedProvinceId}
            selectedProvinceId={selectedProvinceId}
            layers={layers}
          />
          <div className="absolute top-3 left-3 flex flex-col gap-1.5 z-10">
            {(
              [
                ['labels', 'Tên tỉnh', Tag],
                ['borders', 'Biên giới', Flag],
                ['terrain', 'Địa hình', Mountain],
              ] as const
            ).map(([key, label, Icon]) => {
              const on = layers[key];
              return (
                <button
                  key={key}
                  onClick={() => setLayers((prev) => ({ ...prev, [key]: !prev[key] }))}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded text-xs shadow transition-colors border ${
                    on
                      ? 'bg-[#f0e6cf] text-[#3b2d1c] border-[#b09869]'
                      : 'bg-[#3b2d1c]/80 text-[#c4ab7a] border-[#6b543c]'
                  }`}
                >
                  {on ? <Icon size={13} /> : <EyeOff size={13} />}
                  {label}
                </button>
              );
            })}
          </div>
          <p className="absolute bottom-2 left-3 text-xs text-[#6b543c] pointer-events-none">
            Lăn chuột để phóng to · Kéo chuột để di chuyển · Nhấp vào tỉnh để xem chi tiết
          </p>
          {toast && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 px-4 py-2 rounded bg-[#3b2d1c] text-[#f0e6cf] text-sm shadow-lg">
              {toast}
            </div>
          )}
        </main>

        {/* ===== Right info panel ===== */}
        <aside className="w-80 shrink-0 bg-[#e6d8b5] border-l-2 border-[#b09869] overflow-y-auto p-4 text-sm">
          <h2 className="font-semibold text-base mb-3">Thông tin tỉnh</h2>
          {provinceInfo ? (
            <div className="space-y-3">
              <div className="rounded border-2 p-3" style={{ borderColor: provinceInfo.ownerColor }}>
                <p className="text-lg font-semibold">{provinceInfo.province.name}</p>
                <p className="text-[#6b543c]">
                  Sở hữu:{' '}
                  <span className="font-semibold" style={{ color: provinceInfo.ownerColor }}>
                    {provinceInfo.ownerName}
                  </span>
                </p>
              </div>
              <dl className="grid grid-cols-2 gap-2">
                {(
                  [
                    ['Địa hình', provinceInfo.terrain],
                    ['Thuế cơ bản', provinceInfo.province.baseTax],
                    ['Nhân khẩu cơ bản', provinceInfo.province.baseManpower],
                    ['Thành trì', provinceInfo.province.fortLevel],
                    ['Thủ đô', provinceInfo.province.isCapital ? 'Có' : 'Không'],
                  ] as const
                ).map(([label, value]) => (
                  <div key={label} className="rounded bg-[#eee3c8] px-3 py-2">
                    <dt className="text-xs text-[#8a7355]">{label}</dt>
                    <dd className="font-semibold">{value}</dd>
                  </div>
                ))}
              </dl>
              <div>
                <p className="font-semibold mb-1">Giáp láng</p>
                <ul className="space-y-1">
                  {provinceInfo.province.neighbors
                    .map((nid) => PROVINCE_BY_ID[nid])
                    .filter((p): p is NonNullable<typeof p> => Boolean(p))
                    .map((p) => (
                      <li key={p.id}>
                        <button
                          onClick={() => setSelectedProvinceId(p.id)}
                          className="flex items-center justify-between w-full px-2 py-1 rounded hover:bg-[#eee3c8] transition-colors"
                        >
                          <span>{p.name}</span>
                          <span className="flex items-center gap-1 text-xs text-[#6b543c]">
                            {NATION_LABEL[state.provinceOwners[p.id] as keyof typeof NATION_LABEL]}
                            <ChevronRight size={12} />
                          </span>
                        </button>
                      </li>
                    ))}
                </ul>
              </div>
              {provinceInfo.isPlayerOwned && (
                <section className="rounded border border-[#c4ab7a] bg-[#eee3c8] p-3">
                  <div className="flex items-center justify-between mb-2">
                    <p className="font-semibold">Công trình tỉnh</p>
                    <span className="text-xs text-[#8a7355]">Tối đa cấp 3</span>
                  </div>
                  <div className="space-y-2">
                    {(Object.entries(BUILDING_DEFINITIONS) as [BuildingType, (typeof BUILDING_DEFINITIONS)[BuildingType]][]).map(([type, definition]) => {
                      const level = selectedProvinceBuildings.find((building) => building.type === type)?.level ?? 0;
                      const cost = definition.baseCost * (level + 1);
                      return (
                        <div key={type} className="flex items-center gap-2">
                          <div className="min-w-0 flex-1">
                            <p className="font-medium">{definition.icon} {definition.name} · cấp {level}/3</p>
                            <p className="text-[11px] text-[#8a7355]">{definition.description}</p>
                          </div>
                          <button
                            disabled={level >= 3 || player.resources.copperCash < cost}
                            onClick={() => handleBuild(type)}
                            className="shrink-0 rounded bg-[#7d9b5e] px-2 py-1 text-xs text-white hover:bg-[#6a8550] disabled:cursor-not-allowed disabled:bg-[#b7aa8d]"
                          >
                            {level >= 3 ? 'Tối đa' : `Xây · ${cost}`}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-[11px] text-[#8a7355]">Chi phí tăng theo cấp công trình. Tiền xây dựng được trừ ngay khi xác nhận.</p>
                </section>
              )}
            </div>
          ) : (
            <p className="text-[#8a7355]">
              Nhấp vào một tỉnh trên bản đồ để xem chủ sở hữu, thuế, thành trì và các tỉnh giáp láng.
            </p>
          )}
        </aside>
      </div>
    </div>
  );
}
