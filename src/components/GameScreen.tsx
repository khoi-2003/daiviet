import { useMemo, useState } from 'react';
import {
  Coins, CircleDollarSign, Wheat, Users, Crown, Shield, Swords, Save, Flag, ChevronRight, ScrollText, Map as MapIcon, EyeOff, Tag, Mountain, ArrowRight,
} from 'lucide-react';
import MapCanvas, { type MapLayerToggles } from './MapCanvas';
import { NATIONS, PROVINCES, PROVINCE_BY_ID } from '@/game/data/nations';
import { computeEconomy } from '@/game/systems/economy';
import { enactCouncilPolicy, getCouncilAdvice, type PolicyId } from '@/game/systems/ai';
import { improveRelations, listRelations } from '@/game/systems/diplomacy';
import { areAtWar } from '@/game/systems/state';
import { declareWar, makePeace, moveArmy, resolveBattle } from '@/game/systems/military';
import { recruitArmy, recruitNavy, ARMY_RECRUITMENT, NAVY_RECRUITMENT } from '@/game/systems/recruitment';
import { applyEventEffects, canChooseEventChoice, pickEventForYear } from '@/game/systems/events';
import { saveGame } from '@/game/systems/save';
import { advanceMonth } from '@/game/systems/turnLoop';
import { BUILDING_DEFINITIONS, buildProvinceBuilding } from '@/game/systems/buildings';
import { getProvinceInfo, hexColor, NATION_LABEL, RELATION_LABEL, TERRAIN_LABEL } from '@/game/selectors';
import type { BuildingType, GameEvent, GameState, NationId } from '@/game/types';

interface Props {
  state: GameState;
  onStateChange: (next: GameState) => void;
  onExit: () => void;
}

type LeftTab = 'nation' | 'court' | 'diplomacy' | 'log';

export default function GameScreen({ state, onStateChange, onExit }: Props) {
  const [selectedProvinceId, setSelectedProvinceId] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<LeftTab>('nation');
  const [saveName, setSaveName] = useState('');
  const [showSaveInput, setShowSaveInput] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [activeEvent, setActiveEvent] = useState<GameEvent | null>(null);
  const [movementAmount, setMovementAmount] = useState('5');
  const [layers, setLayers] = useState<MapLayerToggles>({ labels: true, borders: true, terrain: true });

  const player = state.nations[state.playerNation];
  const economy = useMemo(() => computeEconomy(state, state.playerNation), [state]);
  const relations = useMemo(() => listRelations(state, state.playerNation), [state]);
  const councilAdvice = useMemo(() => getCouncilAdvice(state, state.playerNation), [state]);
  const court = player.court;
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
      setActiveEvent(pickEventForYear(nextState, nextState.playerNation, previousYear) ?? null);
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

  const handleCouncilPolicy = (policyId: PolicyId) => {
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const success = enactCouncilPolicy(nextState, nextState.playerNation, policyId);
    if (success) onStateChange(nextState);
    flash(success ? 'Triều đình đã thi hành quyết sách.' : 'Không thể thi hành quyết sách này với tình hình hiện tại.');
  };

  const handleRecruit = (kind: 'army' | 'navy') => {
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const result = kind === 'army'
      ? recruitArmy(nextState, nextState.playerNation)
      : recruitNavy(nextState, nextState.playerNation);
    if (result.success) onStateChange(nextState);
    flash(result.message);
  };

  const handleDiplomacy = (other: NationId, action: 'war' | 'peace' | 'gift') => {
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    if (action === 'war') declareWar(nextState, nextState.playerNation, other);
    if (action === 'peace') makePeace(nextState, nextState.playerNation, other);
    if (action === 'gift') {
      const success = improveRelations(nextState, nextState.playerNation, other);
      if (!success) {
        flash('Không thể cử sứ giả: cần quan hệ hoà bình và ít nhất 5 bạc.');
        return;
      }
    }
    onStateChange(nextState);
    flash(action === 'war' ? 'Đã tuyên chiến.' : action === 'peace' ? 'Đã ký đình chiến 5 năm.' : 'Đã cử sứ giả, tốn 5 bạc.');
  };

  const handleMoveArmy = (toProvinceId: string) => {
    if (!selectedProvinceId) return;
    const amount = Number(movementAmount);
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const result = moveArmy(nextState, nextState.playerNation, selectedProvinceId, toProvinceId, amount);
    if (result.success) onStateChange(nextState);
    flash(result.message);
  };

  const handleAttack = (fromProvinceId: string) => {
    if (!selectedProvinceId) return;
    const defender = state.provinceOwners[selectedProvinceId];
    if (!defender || defender === state.playerNation || !areAtWar(state, state.playerNation, defender)) return;
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const captured = resolveBattle(nextState, nextState.playerNation, defender, selectedProvinceId, fromProvinceId);
    onStateChange(nextState);
    flash(captured ? 'Chiến thắng! Đã chiếm được tỉnh.' : 'Quân ta bị đẩy lui. Hãy củng cố lực lượng.');
  };

  const handleEventChoice = (choiceId: string) => {
    if (!activeEvent || !canChooseEventChoice(state, state.playerNation, activeEvent, choiceId)) return;
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    applyEventEffects(nextState, nextState.playerNation, activeEvent, choiceId);
    onStateChange(nextState);
    setActiveEvent(null);
  };

  const handleSkipEvent = () => {
    if (!activeEvent) return;
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    nextState.history.push({
      year: nextState.currentYear,
      text: `Triều đình bỏ qua biến cố "${activeEvent.title}".`,
    });
    onStateChange(nextState);
    setActiveEvent(null);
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
                <section className="rounded border border-[#c4ab7a] bg-[#eee3c8] p-3">
                  <p className="font-semibold mb-2">Tuyển mộ quân đội</p>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium">Bộ binh +{ARMY_RECRUITMENT.units} nghìn</p>
                        <p className="text-[11px] text-[#8a7355]">150 đồng · 30 lương · 10 nhân lực</p>
                      </div>
                      <button
                        disabled={player.resources.copperCash < ARMY_RECRUITMENT.copperCash || player.resources.rice < ARMY_RECRUITMENT.rice || player.resources.manpower < ARMY_RECRUITMENT.manpower}
                        onClick={() => handleRecruit('army')}
                        className="rounded bg-[#7d9b5e] px-2 py-1 text-xs text-white disabled:bg-[#b7aa8d]"
                      >Tuyển</button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium">Thuỷ quân +{NAVY_RECRUITMENT.units} thuyền</p>
                        <p className="text-[11px] text-[#8a7355]">250 đồng · 20 lương · 8 nhân lực</p>
                      </div>
                      <button
                        disabled={player.resources.copperCash < NAVY_RECRUITMENT.copperCash || player.resources.rice < NAVY_RECRUITMENT.rice || player.resources.manpower < NAVY_RECRUITMENT.manpower}
                        onClick={() => handleRecruit('navy')}
                        className="rounded bg-[#7d9b5e] px-2 py-1 text-xs text-white disabled:bg-[#b7aa8d]"
                      >Tuyển</button>
                    </div>
                  </div>
                </section>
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

            {leftTab === 'court' && (
              <div className="space-y-4">
                <section className="rounded border border-[#c4ab7a] bg-[#eee3c8] p-3">
                  <p className="text-xs text-[#8a7355]">Người đứng đầu triều đình</p>
                  <p className="mt-1 text-lg font-bold">{court?.rulerTitle ?? 'Quốc chủ'} {court?.rulerName ?? player.name}</p>
                  <p className="mt-1 text-xs text-[#6b543c]">Mục tiêu lâu dài: {{
                    prosperity: 'Phồn vinh kinh tế', expansion: 'Mở rộng bờ cõi', security: 'An ninh quốc gia',
                    influence: 'Mở rộng ảnh hưởng', stability: 'Ổn định trong nước',
                  }[court?.longTermGoal ?? 'stability']}</p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {([
                      ['Quân sự', court?.traits.military],
                      ['Chính trị', court?.traits.politics],
                      ['Kinh tế', court?.traits.economy],
                      ['Trí tuệ', court?.traits.wisdom],
                      ['Tham vọng', court?.traits.ambition],
                      ['Nhân từ', court?.traits.benevolence],
                      ['Đa nghi', court?.traits.suspicion],
                      ['Quyết đoán', court?.traits.decisiveness],
                    ] as const).map(([label, value]) => (
                      <div key={label} className="rounded bg-[#f7efd9] px-2 py-1.5">
                        <div className="flex justify-between text-xs"><span>{label}</span><strong>{value ?? 50}</strong></div>
                        <div className="mt-1 h-1.5 rounded bg-[#d8c79c]">
                          <div className="h-1.5 rounded bg-[#7d9b5e]" style={{ width: `${value ?? 50}%` }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
                <section>
                  <p className="font-semibold mb-2">Các đại thần trong triều</p>
                  <div className="space-y-2">
                    {(court?.ministers ?? []).map((minister) => (
                      <div key={minister.id} className="rounded border border-[#c4ab7a] bg-[#eee3c8] p-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-medium">{minister.name}</span>
                          <span className="text-[11px] text-[#8a7355]">Tài năng {minister.skill}</span>
                        </div>
                        <div className="mt-1 text-[11px] text-[#6b543c]">
                          Trung thành {minister.loyalty} · Tham vọng {minister.ambition} · Liêm chính {minister.integrity}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
                <section>
                  <p className="font-semibold mb-1">Tấu nghị và quyết sách</p>
                  <p className="text-xs text-[#8a7355] mb-2">Đại thần đánh giá tình hình quốc gia và đề xuất phương án. Bạn có quyền chấp thuận hoặc tự điều hành theo ý mình.</p>
                  <div className="space-y-2">
                    {councilAdvice.length ? councilAdvice.map((advice) => (
                      <div key={advice.id} className="rounded border border-[#c4ab7a] bg-[#eee3c8] p-3">
                        <p className="font-semibold">{advice.title}</p>
                        <p className="mt-1 text-xs text-[#6b543c]">{advice.reason}</p>
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="text-[11px] text-[#8a7355]">Đề xuất bởi {advice.minister}</span>
                          <button onClick={() => handleCouncilPolicy(advice.id)} className="rounded bg-[#7d9b5e] px-2 py-1 text-xs text-white">Chấp thuận</button>
                        </div>
                      </div>
                    )) : (
                      <p className="rounded border border-[#c4ab7a] bg-[#eee3c8] p-3 text-xs text-[#6b543c]">Triều đình chưa có đề xuất cấp thiết. Bạn có thể tự xây dựng, tuyển quân hoặc điều chỉnh ngoại giao.</p>
                    )}
                  </div>
                </section>
              </div>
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
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {rel.relation === 'war' ? (
                        <button onClick={() => handleDiplomacy(rel.other, 'peace')} className="rounded bg-[#7d9b5e] px-2 py-1 text-xs text-white">Đề nghị đình chiến</button>
                      ) : (
                        <>
                          <button
                            disabled={rel.relation === 'vassal' || (rel.relation === 'truce' && state.currentYear <= (rel.truceUntilYear ?? state.currentYear))}
                            onClick={() => handleDiplomacy(rel.other, 'war')}
                            className="rounded bg-[#a64c36] px-2 py-1 text-xs text-white disabled:opacity-40"
                          >Tuyên chiến</button>
                          <button
                            disabled={player.resources.silver < 5}
                            onClick={() => handleDiplomacy(rel.other, 'gift')}
                            className="rounded border border-[#9b835e] px-2 py-1 text-xs disabled:opacity-40"
                          >Cử sứ giả · 5 bạc</button>
                        </>
                      )}
                    </div>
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
                <section className="rounded border border-[#9eaf83] bg-[#edf0df] p-3">
                  <p className="font-semibold mb-1">Quân đồn trú: {(state.provinceArmies[provinceInfo.province.id] ?? 0).toFixed(1)} nghìn</p>
                  <label className="block text-xs text-[#6b543c] mb-1" htmlFor="movement-amount">Số quân muốn điều chuyển (nghìn)</label>
                  <input
                    id="movement-amount"
                    type="number"
                    min="0.1"
                    step="0.1"
                    value={movementAmount}
                    onChange={(event) => setMovementAmount(event.target.value)}
                    className="w-full rounded border border-[#b09869] bg-[#f7efd9] px-2 py-1 mb-2"
                  />
                  <div className="space-y-1">
                    {provinceInfo.province.neighbors
                      .filter((id) => state.provinceOwners[id] === state.playerNation)
                      .map((id) => PROVINCE_BY_ID[id])
                      .filter((province): province is NonNullable<typeof province> => Boolean(province))
                      .map((province) => (
                        <div key={province.id} className="flex items-center justify-between gap-2 text-xs">
                          <span>{province.name} · {(state.provinceArmies[province.id] ?? 0).toFixed(1)} nghìn</span>
                          <button
                            disabled={(state.provinceArmies[provinceInfo.province.id] ?? 0) < Number(movementAmount) || Number(movementAmount) <= 0}
                            onClick={() => handleMoveArmy(province.id)}
                            className="rounded bg-[#7d9b5e] px-2 py-1 text-white disabled:bg-[#b7aa8d]"
                          >Điều quân</button>
                        </div>
                      ))}
                  </div>
                </section>
              )}
              {!provinceInfo.isPlayerOwned && (() => {
                const defender = state.provinceOwners[provinceInfo.province.id];
                const sources = provinceInfo.province.neighbors
                  .filter((id) => state.provinceOwners[id] === state.playerNation && (state.provinceArmies[id] ?? 0) > 0)
                  .map((id) => PROVINCE_BY_ID[id])
                  .filter((province): province is NonNullable<typeof province> => Boolean(province));
                const atWar = defender ? areAtWar(state, state.playerNation, defender) : false;
                return atWar && sources.length > 0 ? (
                  <section className="rounded border border-[#c88b6f] bg-[#f1d9c9] p-3">
                    <p className="font-semibold text-[#873b2b] mb-1">Mục tiêu quân sự</p>
                    <p className="text-xs text-[#6b543c] mb-2">Chọn tỉnh giáp ranh làm nơi xuất quân.</p>
                    <div className="space-y-1">
                      {sources.map((source) => (
                        <button key={source.id} onClick={() => handleAttack(source.id)} className="w-full rounded bg-[#a64c36] px-2 py-2 text-left text-xs text-white">
                          Tấn công từ {source.name} · {(state.provinceArmies[source.id] ?? 0).toFixed(1)} nghìn
                        </button>
                      ))}
                    </div>
                  </section>
                ) : null;
              })()}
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
      {activeEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <section className="w-full max-w-xl rounded-lg border-2 border-[#8b6b42] bg-[#eee3c8] p-6 text-[#3b2d1c] shadow-2xl">
            <p className="text-xs uppercase tracking-widest text-[#8a7355]">Biến cố năm {state.currentYear}</p>
            <h2 className="mt-1 text-2xl font-bold">{activeEvent.title}</h2>
            <p className="mt-3 text-sm leading-relaxed">{activeEvent.description}</p>
            <div className="mt-5 space-y-2">
              {activeEvent.choices.map((choice) => {
                const enabled = canChooseEventChoice(state, state.playerNation, activeEvent, choice.id);
                return (
                  <button
                    key={choice.id}
                    disabled={!enabled}
                    onClick={() => handleEventChoice(choice.id)}
                    className="w-full rounded border border-[#b09869] bg-[#f7efd9] p-3 text-left hover:bg-white disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    <span className="font-semibold">{choice.label}</span>
                  </button>
                );
              })}
            </div>
            <div className="mt-4 flex items-center justify-between gap-3">
              <p className="text-xs text-[#8a7355]">Lựa chọn sẽ ảnh hưởng trực tiếp đến tài nguyên và tình hình quốc gia.</p>
              <button onClick={handleSkipEvent} className="shrink-0 rounded border border-[#9b835e] px-3 py-2 text-xs hover:bg-[#e2d3b2]">Bỏ qua</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
