import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Coins, CircleDollarSign, Wheat, Users, Crown, Shield, Swords, Save, Flag, ChevronRight, ScrollText, Map as MapIcon, EyeOff, Tag, Mountain, ArrowRight, BookOpen,
} from 'lucide-react';
import MapCanvas, { type MapLayerToggles } from './MapCanvas';
import BattleScreen from './BattleScreen';
import { NATIONS, PROVINCES, PROVINCE_BY_ID, MAP_WIDTH, MAP_HEIGHT } from '@/game/data/nations';
import { RESOURCES_BY_PROVINCE, SETTLEMENTS_BY_PROVINCE } from '@/game/data/settlements';
import { getRulerPortrait } from '@/game/rulerPortraits';
import { appointExamCandidate, conductRoyalExam, performRulerActivity, resolveMajorDecision, interactWithMinister, interactWithGovernor, resolveSocialCrisis } from '@/game/systems/governance';
import { computeEconomy } from '@/game/systems/economy';
import { enactCouncilPolicy, getCouncilAdvice, type PolicyId } from '@/game/systems/ai';
import { improveRelations, listRelations } from '@/game/systems/diplomacy';
import { areAtWar } from '@/game/systems/state';
import { declareWar, makePeace, moveArmy } from '@/game/systems/military';
import { recruitArmy, recruitNavy, ARMY_RECRUITMENT, NAVY_RECRUITMENT } from '@/game/systems/recruitment';
import { applyEventEffects, canChooseEventChoice, markEventResolved, pickEventForYear } from '@/game/systems/events';
import { saveGame } from '@/game/systems/save';
import { advanceMonth } from '@/game/systems/turnLoop';
import { BUILDING_DEFINITIONS, buildProvinceBuilding, getBuildingRequirement, getBuildingDuration } from '@/game/systems/buildings';
import { getProvinceInfo, hexColor, NATION_LABEL, RELATION_LABEL, TERRAIN_LABEL } from '@/game/selectors';
import { commandCapacity, MINISTRY_INFO, TECHNOLOGIES, MINISTRY_POLICIES, POLICY_CHANGE_COST, researchTechnology, adoptMinistryPolicy, type MinistryTrack } from '@/game/systems/technology';
import type { BuildingType, GameEvent, GameState, NationId } from '@/game/types';

interface Props {
  state: GameState;
  onStateChange: (next: GameState) => void;
  onExit: () => void;
}

type LeftTab = 'nation' | 'economy' | 'court' | 'technology' | 'diplomacy' | 'log';
type BattleSetup = { provinceId: string; fromProvinceId: string; attacker: NationId; defender: NationId; attackerForce: number; defenderForce: number; attackerCommandCapacity: number; defenderCommandCapacity: number; fortLevel: number; settlementSize: 'small' | 'medium' | 'large'; attackerGeneral: string; attackerSkill: number; defenderGeneral: string; defenderSkill: number; attackerTemperament?: string; defenderTemperament?: string };

export default function GameScreen({ state, onStateChange, onExit }: Props) {
  const [selectedProvinceId, setSelectedProvinceId] = useState<string | null>(null);
  const [leftTab, setLeftTab] = useState<LeftTab>('nation');
  const [activePanel, setActivePanel] = useState<LeftTab | null>(null);
  const [movementMode, setMovementMode] = useState(false);
  const [showProvinceInspector, setShowProvinceInspector] = useState(false);
  const [saveName, setSaveName] = useState('');
  const [showSaveInput, setShowSaveInput] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [activeEvent, setActiveEvent] = useState<GameEvent | null>(null);
  const [movementAmount, setMovementAmount] = useState('5');
  const [journeyDestination, setJourneyDestination] = useState('');
  const [selectedCourtNpcId, setSelectedCourtNpcId] = useState<string | null>(null);
  const [layers, setLayers] = useState<MapLayerToggles>({ labels: true, borders: true, terrain: true });
  const [showLayerMenu, setShowLayerMenu] = useState(false);
  const [mapOverlay, setMapOverlay] = useState<'nation' | 'terrain' | 'order'>('nation');
  const [mapFocusProvinceId, setMapFocusProvinceId] = useState<string | null>(null);
  const [activeBattle, setActiveBattle] = useState<BattleSetup | null>(null);
  const actionLockRef = useRef(false);
  const beginAction = () => {
    if (actionLockRef.current) return false;
    actionLockRef.current = true;
    window.setTimeout(() => { actionLockRef.current = false; }, 450);
    return true;
  };

  useEffect(() => {
    const pending = state.pendingBattle;
    if (!pending || activeBattle) return;
    const attackerGeneral = state.nations[pending.attacker].court?.ministers.find(m => m.role === 'military' && !m.office?.startsWith('Đã '));
    const defenderGeneral = state.nations[pending.defender].court?.ministers.find(m => m.role === 'military' && !m.office?.startsWith('Đã '));
    const province = PROVINCE_BY_ID[pending.provinceId];
    const fortress = (state.provinceBuildings?.[pending.provinceId] ?? []).filter(b => b.type === 'fortress').reduce((sum, b) => sum + b.level, 0);
    const attackerSkill = attackerGeneral?.skill ?? 55;
    const defenderSkill = defenderGeneral?.skill ?? state.localGovernors?.[pending.provinceId]?.militarySkill ?? 50;
    const attackerCapacity = commandCapacity(state, attackerSkill, pending.attacker);
    const defenderCapacity = commandCapacity(state, defenderSkill, pending.defender) + (province?.fortLevel ?? 0) * 4;
    setActiveBattle({ provinceId: pending.provinceId, fromProvinceId: pending.fromProvinceId, attacker: pending.attacker, defender: pending.defender, attackerForce: state.provinceArmies[pending.fromProvinceId] ?? 0, defenderForce: state.provinceArmies[pending.provinceId] ?? 0, attackerCommandCapacity: attackerCapacity, defenderCommandCapacity: defenderCapacity, fortLevel: (province?.fortLevel ?? 0) + fortress, settlementSize: SETTLEMENTS_BY_PROVINCE[pending.provinceId]?.find(item => item.kind === 'citadel')?.scale ?? 'small', attackerGeneral: attackerGeneral?.name ?? 'Chủ tướng quân địch', attackerSkill, defenderGeneral: defenderGeneral?.name ?? state.localGovernors?.[pending.provinceId]?.name ?? 'Tướng trấn thủ', defenderSkill, attackerTemperament: attackerGeneral?.social?.temperament, defenderTemperament: defenderGeneral?.social?.temperament });
  }, [state.pendingBattle, activeBattle, state]);

  const player = state.nations[state.playerNation];
  const economy = useMemo(() => computeEconomy(state, state.playerNation), [state]);
  const relations = useMemo(() => listRelations(state, state.playerNation), [state]);
  const councilAdvice = useMemo(() => getCouncilAdvice(state, state.playerNation), [state]);
  const court = player.court;
  const rulerAuthority = court ? (court.traits.politics + court.traits.wisdom + court.traits.decisiveness) / 3 : 50;
  const rulerCanDecide = rulerAuthority >= 45;
  const rulerPortrait = getRulerPortrait(state, state.playerNation);
  const usesSixMinistries = state.courtModel === 'six-ministries' || (state.courtModel === 'auto' && state.mode === 'historical' && state.playerNation === 'daiviet' && state.currentYear >= 1466);
  const courtMinisters = court?.ministers ?? [];
  const sixMinistryRoles = ['personnel', 'finance', 'rites', 'military', 'justice', 'works'];
  const sixMinistryOfficials = courtMinisters.filter((minister) => sixMinistryRoles.includes(minister.role) && !minister.office?.startsWith('Đã '));
  const preReformOfficials = courtMinisters.filter((minister) => ['finance', 'military', 'interior', 'diplomacy'].includes(minister.role) && !minister.office?.startsWith('Đã '));
  const provinceInfo = selectedProvinceId ? getProvinceInfo(state, selectedProvinceId) : undefined;
  const selectedProvinceBuildings = selectedProvinceId ? (state.provinceBuildings?.[selectedProvinceId] ?? []) : [];
  const selectedConstruction = selectedProvinceId ? state.provinceConstruction?.[selectedProvinceId] : undefined;

  const ownedProvinces = PROVINCES.filter((p) => state.provinceOwners[p.id] === state.playerNation);

  const flash = (msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2500);
  };

  const handleAdvanceMonth = () => {
    if (!beginAction()) return;
    // Work on a copy so React receives a new state reference and can re-render safely.
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const previousYear = nextState.currentYear;

    advanceMonth(nextState);

    if (nextState.rulerJourney && nextState.rulerStatus !== 'assassinated') {
      nextState.rulerJourney.monthsRemaining -= 1;
      const ruler = nextState.nations[nextState.playerNation];
      const danger = nextState.rulerJourney.purpose === 'campaign' ? 0.055 : 0.035;
      if (Math.random() < danger) {
        if (Math.random() < 0.35) {
          nextState.rulerStatus = 'assassinated';
          ruler.stability = Math.max(0, ruler.stability - 28);
          nextState.history.push({ year: nextState.currentYear, text: `Biến cố nghiêm trọng: ${ruler.court?.rulerName ?? 'Quốc chủ'} bị ám sát trong chuyến ${nextState.rulerJourney.purpose === 'campaign' ? 'xuất chinh' : 'vi hành'}. Triều đình rơi vào khủng hoảng kế vị.` });
        } else {
          nextState.rulerStatus = 'wounded';
          nextState.history.push({ year: nextState.currentYear, text: `Đoàn tùy giá bị tập kích tại ${PROVINCE_BY_ID[nextState.rulerJourney.destinationProvinceId]?.name ?? 'địa phương'}. Nhà vua bị thương nhưng thoát nạn.` });
        }
        nextState.rulerJourney = undefined;
      } else if (nextState.rulerJourney.monthsRemaining <= 0) {
        const destination = PROVINCE_BY_ID[nextState.rulerJourney.destinationProvinceId];
        const purpose = nextState.rulerJourney.purpose;
        ruler.resources.prestige += purpose === 'campaign' ? 4 : 2;
        if (purpose === 'inspection') ruler.stability = Math.min(100, ruler.stability + 2);
        nextState.history.push({ year: nextState.currentYear, text: `${ruler.court?.rulerName ?? 'Quốc chủ'} hoàn tất chuyến ${purpose === 'campaign' ? 'thị sát tiền tuyến' : purpose === 'pilgrimage' ? 'tuần du' : 'vi hành'} tại ${destination?.name ?? 'địa phương'}.` });
        nextState.rulerJourney = undefined;
        nextState.rulerStatus = 'healthy';
      }
    }

    if (nextState.currentYear !== previousYear) {
      nextState.history.push({
        year: nextState.currentYear,
        text: `Bước sang năm ${nextState.currentYear}. Các nước trong khu vực đã hoàn tất lượt quyết sách.`,
      });
      setActiveEvent(pickEventForYear(nextState, nextState.playerNation, nextState.currentYear) ?? null);
    }

    onStateChange(nextState);
    flash(
      nextState.currentYear !== previousYear
        ? `Năm mới ${nextState.currentYear}. Triều đình đã cập nhật tình hình quốc gia.`
        : `Đã chuyển sang tháng ${nextState.currentMonth}/${nextState.currentYear}.`
    );
  };

  const handleBuild = (type: BuildingType) => {
    if (!beginAction()) return;
    if (!selectedProvinceId) return;
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const result = buildProvinceBuilding(nextState, selectedProvinceId, type);
    if (result.success) onStateChange(nextState);
    flash(result.message);
  };

  const handleRulerJourney = (purpose: 'inspection' | 'pilgrimage' | 'campaign') => {
    if (!beginAction()) return;
    if (!journeyDestination || state.rulerStatus === 'assassinated' || state.rulerJourney) return;
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const destination = PROVINCE_BY_ID[journeyDestination];
    if (!destination) return;
    nextState.rulerJourney = { destinationProvinceId: journeyDestination, purpose, monthsRemaining: purpose === 'campaign' ? 2 : 1 };
    nextState.history.push({ year: nextState.currentYear, text: `${nextState.nations[nextState.playerNation].court?.rulerName ?? 'Quốc chủ'} rời kinh thành, lên đường ${purpose === 'campaign' ? 'xuất chinh và thị sát quân đội' : purpose === 'pilgrimage' ? 'tuần du' : 'vi hành'} đến ${destination.name}.` });
    onStateChange(nextState);
    flash('Đoàn tùy giá đã khởi hành. Chuyến đi có rủi ro phục kích và biến cố.');
  };

  const handleCourtModelChange = (model: 'chief-minister' | 'six-ministries') => {
    if (!beginAction()) return;
    if (!rulerCanDecide) {
      flash(`Nhà vua thiếu tư chất tự quyết. Tể tướng ${court?.chiefMinister?.name ?? 'đại thần phụ chính'} đang nắm quyền điều hành.`);
      return;
    }
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    nextState.courtModel = model;
    nextState.history.push({
      year: nextState.currentYear,
      text: model === 'six-ministries'
        ? 'Hoàng đế quyết định tổ chức triều chính theo mô hình Lục bộ.'
        : 'Hoàng đế quyết định khôi phục quyền điều hành của Tể tướng.',
    });
    onStateChange(nextState);
    flash(model === 'six-ministries' ? 'Đã cải tổ triều đình theo Lục bộ.' : 'Đã chuyển quyền điều hành về Tể tướng.');
  };

  const handleCouncilPolicy = (policyId: PolicyId) => {
    if (!beginAction()) return;
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const success = enactCouncilPolicy(nextState, nextState.playerNation, policyId);
    if (success) onStateChange(nextState);
    flash(success ? 'Triều đình đã thi hành quyết sách.' : 'Không thể thi hành quyết sách này với tình hình hiện tại.');
  };



  const handleGovernorInteraction = (provinceId: string, action: 'audience' | 'reward' | 'investigate' | 'dismiss') => {
    if (!beginAction()) return;
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const success = interactWithGovernor(nextState, provinceId, action);
    if (success) onStateChange(nextState);
    flash(success ? 'Đã ban hành chỉ dụ đối với quan địa phương.' : 'Không thể thực hiện quyết định này.');
  };

  const handleMinisterInteraction = (ministerId: string, action: 'audience' | 'reward' | 'reprimand' | 'dismiss') => {
    if (!beginAction()) return;
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const success = interactWithMinister(nextState, ministerId, action);
    if (success) onStateChange(nextState);
    flash(success ? ({ audience: 'Đã triệu kiến đại thần.', reward: 'Đã ban thưởng đại thần.', reprimand: 'Đã khiển trách đại thần.', dismiss: 'Đã bãi chức quan này.' } as Record<string,string>)[action] : 'Không thể thực hiện; hãy kiểm tra quốc khố hoặc chức vụ.');
  };

  const handleCrisisChoice = (choiceId: string) => {
    if (!beginAction()) return;
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const success = resolveSocialCrisis(nextState, choiceId);
    if (success) onStateChange(nextState);
    flash(success ? 'Đã ban quyết định xử lý biến cố địa phương.' : 'Không thể xử lý biến cố.');
  };

  const handleMajorDecision = (edictId: string, approve: boolean) => {
    if (!beginAction()) return;
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const success = resolveMajorDecision(nextState, edictId, approve);
    if (success) onStateChange(nextState);
    flash(success ? (approve ? 'Đã chuẩn y quyết sách trọng đại.' : 'Đã bác tấu trình.') : 'Không thể thực hiện quyết định này.');
  };

  const handleAppointChancellor = (ministerId: string) => {
    if (!beginAction()) return;
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const nextCourt = nextState.nations[nextState.playerNation].court;
    const chosen = nextCourt?.ministers.find((minister) => minister.id === ministerId);
    if (!nextCourt || !chosen) return;
    nextCourt.chiefMinister = { ...chosen, office: 'Tể tướng / Tả tướng quốc' };
    nextCourt.chancellorId = chosen.id;
    nextState.courtModel = 'chief-minister';
    onStateChange(nextState);
    flash(`Đã chọn ${chosen.name} làm Tể tướng.`);
  };

  const handleRoyalExam = () => {
    if (!beginAction()) return;
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const candidates = conductRoyalExam(nextState);
    if (candidates.length) onStateChange(nextState);
    flash(candidates.length ? 'Đã tổ chức khoa thi, có 5 sĩ tử vào danh sách chờ khảo xét.' : 'Không đủ kinh phí hoặc chưa thể mở khoa thi.');
  };

  const handleAppointCandidate = (candidateId: string) => {
    if (!beginAction()) return;
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const success = appointExamCandidate(nextState, candidateId);
    if (success) onStateChange(nextState);
    flash(success ? 'Đã bổ nhiệm nhân tài vào triều đình.' : 'Không thể bổ nhiệm ứng viên này.');
  };

  const handleRulerActivity = (activity: 'retreat' | 'martial' | 'strategy' | 'statecraft') => {
    if (!beginAction()) return;
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const success = performRulerActivity(nextState, activity);
    if (success) onStateChange(nextState);
    flash(success ? 'Nhà vua bắt đầu thời gian tu dưỡng.' : 'Nhà vua đang bận hoặc quốc khố không đủ chi phí.');
  };

  const handleRecruit = (kind: 'army' | 'navy') => {
    if (!beginAction()) return;
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const result = kind === 'army'
      ? recruitArmy(nextState, nextState.playerNation)
      : recruitNavy(nextState, nextState.playerNation);
    if (result.success) onStateChange(nextState);
    flash(result.message);
  };

  const handleDiplomacy = (other: NationId, action: 'war' | 'peace' | 'gift') => {
    if (!beginAction()) return;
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
    if (!beginAction()) return;
    if (!selectedProvinceId) return false;
    const amount = Number(movementAmount);
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const result = moveArmy(nextState, nextState.playerNation, selectedProvinceId, toProvinceId, amount);
    if (result.success) onStateChange(nextState);
    flash(result.message);
    return result.success;
  };

  const handleMapProvinceClick = (provinceId: string) => {
    if (movementMode && selectedProvinceId && provinceId !== selectedProvinceId) {
      const moved = handleMoveArmy(provinceId);
      setMovementMode(false);
      if (moved) setSelectedProvinceId(provinceId);
      setShowProvinceInspector(true);
      return;
    }
    setMovementMode(false);
    setSelectedProvinceId(provinceId);
    setShowProvinceInspector(true);
  };

  const handleAttack = (fromProvinceId: string) => {
    if (!beginAction()) return;
    if (!selectedProvinceId) return;
    const defender = state.provinceOwners[selectedProvinceId];
    if (!defender || defender === state.playerNation || !areAtWar(state, state.playerNation, defender)) return;
    const attackerForce = state.provinceArmies[fromProvinceId] ?? 0;
    const defenderForce = state.provinceArmies[selectedProvinceId] ?? 0;
    if (attackerForce <= 0) { flash('Tỉnh xuất quân không còn quân đồn trú.'); return; }
    const attackerGeneral = state.nations[state.playerNation].court?.ministers.find(m => m.role === 'military' && !m.office?.startsWith('Đã '));
    const defenderGeneral = state.nations[defender].court?.ministers.find(m => m.role === 'military' && !m.office?.startsWith('Đã '));
    const province = PROVINCE_BY_ID[selectedProvinceId];
    const fortress = (state.provinceBuildings?.[selectedProvinceId] ?? []).filter(b => b.type === 'fortress').reduce((sum, b) => sum + b.level, 0);
    const attackerSkill = attackerGeneral?.skill ?? 55;
    const defenderSkill = defenderGeneral?.skill ?? state.localGovernors?.[selectedProvinceId]?.militarySkill ?? 50;
    const attackerCapacity = commandCapacity(state, attackerSkill, state.playerNation);
    const defenderCapacity = commandCapacity(state, defenderSkill, defender) + (province?.fortLevel ?? 0) * 4;
    setActiveBattle({
      provinceId: selectedProvinceId, fromProvinceId, attacker: state.playerNation, defender,
      attackerForce, defenderForce, attackerCommandCapacity: attackerCapacity, defenderCommandCapacity: defenderCapacity, fortLevel: (province?.fortLevel ?? 0) + fortress, settlementSize: SETTLEMENTS_BY_PROVINCE[selectedProvinceId]?.find(item => item.kind === 'citadel')?.scale ?? 'small',
      attackerGeneral: attackerGeneral?.name ?? 'Chủ tướng quân ta', attackerSkill,
      defenderGeneral: defenderGeneral?.name ?? state.localGovernors?.[selectedProvinceId]?.name ?? 'Tướng trấn thủ', defenderSkill, attackerTemperament: attackerGeneral?.social?.temperament, defenderTemperament: defenderGeneral?.social?.temperament,
    });
  };

  const handleBattleFinish = (result: { outcome: 'victory' | 'defeat' | 'retreat'; attackerLosses: number; defenderLosses: number }) => {
    if (!beginAction()) return;
    if (!activeBattle) return;
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    const { provinceId, fromProvinceId, attacker, defender, attackerForce, defenderForce } = activeBattle;
    const attackerCommitted = Math.min(attackerForce, activeBattle.attackerCommandCapacity);
    const defenderCommitted = Math.min(defenderForce, activeBattle.defenderCommandCapacity);
    const attackerReserve = Math.max(0, attackerForce - attackerCommitted);
    const defenderReserve = Math.max(0, defenderForce - defenderCommitted);
    const attackerSurvivors = Math.max(0, attackerCommitted - result.attackerLosses);
    const defenderSurvivors = Math.max(0, defenderCommitted - result.defenderLosses);
    const playerIsAttacker = attacker === nextState.playerNation;
    const playerWon = result.outcome === 'victory';
    const playerRetreated = result.outcome === 'retreat';
    const attackersCapture = playerIsAttacker ? playerWon : !playerWon;
    nextState.pendingBattle = undefined;
    if (attackersCapture) {
      nextState.provinceOwners[provinceId] = attacker;
      nextState.provinceArmies[fromProvinceId] = attackerReserve;
      nextState.provinceArmies[provinceId] = attackerSurvivors;
      nextState.nations[defender].stability = Math.max(0, nextState.nations[defender].stability - 5);
      if (playerIsAttacker) nextState.nations[attacker].resources.prestige += 5;
      if (!playerIsAttacker && playerRetreated) {
        const retreatTo = (PROVINCE_BY_ID[provinceId]?.neighbors ?? []).find(id => nextState.provinceOwners[id] === defender);
        if (retreatTo) nextState.provinceArmies[retreatTo] = (nextState.provinceArmies[retreatTo] ?? 0) + defenderSurvivors + defenderReserve;
      }
      nextState.history.push({ year: nextState.currentYear, text: `${PROVINCE_BY_ID[provinceId]?.name ?? provinceId} thất thủ sau trận đánh chiến thuật; quân ${nextState.nations[attacker].name} kiểm soát địa bàn.` });
    } else {
      nextState.provinceArmies[fromProvinceId] = attackerSurvivors + attackerReserve;
      nextState.provinceArmies[provinceId] = defenderSurvivors + defenderReserve;
      nextState.history.push({ year: nextState.currentYear, text: playerRetreated ? `Quân ${nextState.nations[state.playerNation].name} rút khỏi chiến trường tại ${PROVINCE_BY_ID[provinceId]?.name ?? provinceId}.` : `Quân ${nextState.nations[defender].name} giữ được ${PROVINCE_BY_ID[provinceId]?.name ?? provinceId} sau trận phòng thủ.` });
    }
    for (const nationId of [attacker, defender]) {
      nextState.nations[nationId].army = Object.entries(nextState.provinceArmies).filter(([id]) => nextState.provinceOwners[id] === nationId).reduce((sum, [, count]) => sum + count, 0);
    }
    onStateChange(nextState);
    setActiveBattle(null);
    flash(result.outcome === 'victory' ? 'Đại thắng! Đã chiếm được địa bàn.' : result.outcome === 'retreat' ? 'Quân ta đã rút khỏi chiến trường.' : 'Quân ta thất bại; cần củng cố lực lượng.');
  };

  const handleEventChoice = (choiceId: string) => {
    if (!beginAction()) return;
    if (!activeEvent || !canChooseEventChoice(state, state.playerNation, activeEvent, choiceId)) return;
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    applyEventEffects(nextState, nextState.playerNation, activeEvent, choiceId);
    onStateChange(nextState);
    setActiveEvent(null);
  };

  const handleSkipEvent = () => {
    if (!beginAction()) return;
    if (!activeEvent) return;
    const nextState = JSON.parse(JSON.stringify(state)) as GameState;
    nextState.history.push({
      year: nextState.currentYear,
      text: `Triều đình bỏ qua biến cố "${activeEvent.title}".`,
    });
    markEventResolved(nextState, activeEvent);
    onStateChange(nextState);
    setActiveEvent(null);
  };

  const handleSave = () => {
    if (!beginAction()) return;
    const name = saveName.trim() || `Đại Việt năm ${state.currentYear}`;
    try {
      saveGame(state, name);
      setShowSaveInput(false);
      setSaveName('');
      flash(`Đã lưu ván "${name}".`);
    } catch (error) {
      flash(error instanceof Error ? error.message : 'Không thể lưu game. Hãy thử lại.');
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#cdbf9a] text-[#3b2d1c] font-sans overflow-hidden">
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
        <button onClick={() => { setLeftTab("court"); setActivePanel("court"); }} className="flex items-center gap-1.5 rounded border border-[#b18a4e] bg-[#5a3822] px-3 py-2 text-xs font-semibold text-[#f7e5bd] hover:bg-[#70482b]" title="Vào chính điện"><Crown size={15} /> Điện triều</button>
        <div className="ml-auto flex items-center gap-3 text-sm">
          <span className="text-xs text-[#e5c982]">{state.mode === 'historical' ? '📜 Lịch sử' : '🌏 Tự do'}</span>
          <span className="text-xs text-[#e5c982]">Khởi đầu {state.campaignEra} · {state.difficulty === 'easy' ? 'Dễ' : state.difficulty === 'hard' ? 'Khó' : 'Thường'}</span>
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

      <div className="flex-1 relative min-h-0 h-full">
        {activePanel && <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <button aria-label="Đóng bảng chức năng" onClick={() => setActivePanel(null)} className="absolute inset-0 cursor-default" />
          <aside className="relative z-10 flex w-[min(96vw,1100px)] max-h-[92vh] flex-col overflow-hidden rounded-xl border-2 border-[#9b835e] bg-[#e6d8b5] shadow-2xl text-sm">
            <div className="flex items-center justify-between border-b border-[#b09869] px-4 py-2"><span className="font-semibold text-base">Sổ điều hành triều đình</span><button onClick={() => setActivePanel(null)} className="rounded px-3 py-1 text-lg hover:bg-[#d8c79c]" aria-label="Đóng">×</button></div>
          <div className="flex border-b border-[#b09869]">
            {(
              [
                ['nation', 'Quốc gia', Crown],
                ['economy', 'Kinh tế', Coins],
                ['court', 'Triều đình', Users],
                ['technology', 'Công nghệ', BookOpen],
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
                        <p className="text-[11px] text-[#8a7355]">150 đồng · 30 lương · 10 nhân lực · 3 sắt · 2 vải</p>
                      </div>
                      <button
                        disabled={player.resources.copperCash < ARMY_RECRUITMENT.copperCash || player.resources.rice < ARMY_RECRUITMENT.rice || player.resources.manpower < ARMY_RECRUITMENT.manpower || (player.resources.iron ?? 0) < ARMY_RECRUITMENT.iron || (player.resources.cloth ?? 0) < ARMY_RECRUITMENT.cloth}
                        onClick={() => handleRecruit('army')}
                        className="rounded bg-[#7d9b5e] px-2 py-1 text-xs text-white disabled:bg-[#b7aa8d]"
                      >Tuyển</button>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="font-medium">Thuỷ quân +{NAVY_RECRUITMENT.units} thuyền</p>
                        <p className="text-[11px] text-[#8a7355]">250 đồng · 20 lương · 8 nhân lực · 8 gỗ · 3 sắt</p>
                      </div>
                      <button
                        disabled={player.resources.copperCash < NAVY_RECRUITMENT.copperCash || player.resources.rice < NAVY_RECRUITMENT.rice || player.resources.manpower < NAVY_RECRUITMENT.manpower || (player.resources.iron ?? 0) < NAVY_RECRUITMENT.iron || (player.resources.wood ?? 0) < NAVY_RECRUITMENT.wood}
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

            {leftTab === 'economy' && (
              <section className="space-y-3">
                <div>
                  <p className="font-semibold text-base">Quốc khố và sản xuất</p>
                  <p className="mt-1 text-[11px] text-[#6b543c]">Sổ thu chi mô phỏng theo tháng. Sản lượng được tính từ đất đai, địa hình, công trình và tình trạng cai trị từng tỉnh.</p>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    ['Tiền đồng', player.resources.copperCash.toFixed(0) + ' đồng'],
                    ['Bạc', (player.resources.silver ?? 0).toFixed(1)],
                    ['Lương thực', player.resources.rice.toFixed(1) + ' đơn vị'],
                    ['Nhân lực', player.resources.manpower.toFixed(1) + ' nghìn'],
                    ['Gỗ', (player.resources.wood ?? 0).toFixed(1)],
                    ['Sắt', (player.resources.iron ?? 0).toFixed(1)],
                    ['Ngựa', (player.resources.horses ?? 0).toFixed(1)],
                    ['Vải', (player.resources.cloth ?? 0).toFixed(1)],
                    ['Thủy sản', (player.resources.fish ?? 0).toFixed(1)],
                    ['Uy danh', player.resources.prestige.toFixed(0)],
                  ].map(([label, value]) => <div key={label} className="rounded border border-[#c4ab7a] bg-[#eee3c8] px-2.5 py-2"><p className="text-[10px] text-[#8a7355]">{label}</p><p className="font-semibold">{value}</p></div>)}
                </div>
                <section className="rounded border border-[#c4ab7a] bg-[#eee3c8] p-3">
                  <p className="font-semibold">Thu chi dự kiến mỗi tháng</p>
                  <div className="mt-2 space-y-1 text-[11px] text-[#6b543c]">
                    <div className="flex justify-between"><span>Thu thuế và chợ</span><b>+{economy.copperIncome.toFixed(1)} đồng</b></div>
                    <div className="flex justify-between"><span>Quân phí</span><b>-{economy.copperUpkeep.toFixed(1)} đồng</b></div>
                    <div className="flex justify-between"><span>Hành chính địa phương</span><b>-{economy.administrationCost.toFixed(1)} đồng</b></div>
                    <div className="flex justify-between border-t border-[#d0bd96] pt-1 font-bold"><span>Thặng dư tiền đồng</span><b>{economy.netCopper >= 0 ? '+' : ''}{economy.netCopper.toFixed(1)}</b></div>
                    <div className="flex justify-between"><span>Lúa sản xuất</span><b>+{economy.riceIncome.toFixed(1)}</b></div>
                    <div className="flex justify-between"><span>Lương quân đội và thủy quân</span><b>-{economy.riceConsumption.toFixed(1)}</b></div>
                    <div className="flex justify-between border-t border-[#d0bd96] pt-1 font-bold"><span>Thặng dư lương thực</span><b>{economy.netRice >= 0 ? '+' : ''}{economy.netRice.toFixed(1)}</b></div>
                  </div>
                  <p className="mt-2 text-[10px] text-[#8a7355]">Sản lượng vật tư mỗi tháng: gỗ +{economy.woodIncome.toFixed(1)} · sắt +{economy.ironIncome.toFixed(1)} · ngựa +{economy.horseIncome.toFixed(2)} · vải +{economy.clothIncome.toFixed(1)} · thủy sản +{economy.fishIncome.toFixed(1)}.</p>
                </section>
                <section className="rounded border border-[#c4ab7a] bg-[#eee3c8] p-3">
                  <p className="font-semibold">Sản lượng theo tỉnh</p>
                  <div className="mt-2 space-y-2">
                    {economy.provinces.map((entry) => {
                      const province = PROVINCE_BY_ID[entry.provinceId];
                      return <div key={entry.provinceId} className="border-t border-[#d0bd96] pt-2">
                        <div className="flex items-center justify-between gap-2"><b>{province?.name ?? entry.provinceId}</b><span className="text-[10px] text-[#8a7355]">{entry.population.toLocaleString('vi-VN')} dân (mô hình)</span></div>
                        <div className="mt-1 grid grid-cols-2 gap-x-2 text-[10px] text-[#6b543c]">
                          <span>Thuế: {entry.taxIncome.toFixed(1)} đồng</span><span>Lúa: {entry.riceProduction.toFixed(1)}</span>
                          <span>Gỗ: {entry.woodProduction.toFixed(1)}</span><span>Sắt: {entry.ironProduction.toFixed(1)}</span>
                          <span>Ngựa: {entry.horseProduction.toFixed(2)}</span><span>Vải: {entry.clothProduction.toFixed(1)}</span>
                          <span>Thủy sản: {entry.fishProduction.toFixed(1)}</span>
                        </div>
                      </div>;
                    })}
                  </div>
                </section>
              </section>
            )}

            {leftTab === 'court' && (
              <div className="space-y-4">
                {state.rulerJourney ? (
                  <section className="rounded-lg border-2 border-[#9b713a] bg-[#e8d5ad] p-4 shadow-lg">
                    <p className="text-[10px] tracking-[0.2em] text-[#8a5d32]">HÀNH CUNG · ĐOÀN TÙY GIÁ</p>
                    <div className="mt-2 flex items-center gap-3">
                      <img src={rulerPortrait} alt={court?.rulerName ?? 'Nhà vua'} className="h-24 w-20 rounded border-2 border-[#b28a4c] object-cover object-top"/>
                      <div><h2 className="text-xl font-bold text-[#4b2e1c]">{court?.rulerName} đang ở {PROVINCE_BY_ID[state.rulerJourney.destinationProvinceId]?.name}</h2>
                      <p className="text-xs text-[#6b543c]">Nhà vua đang {state.rulerJourney.purpose === 'campaign' ? 'thân chinh ngoài mặt trận' : state.rulerJourney.purpose === 'inspection' ? 'vi hành, xem xét dân tình' : 'tuần du'} · còn {state.rulerJourney.monthsRemaining} tháng.</p></div>
                    </div>
                    <p className="mt-3 rounded border border-[#c4ab7a] bg-[#f7efd9] p-3 text-sm text-[#573c27]">Tấu chương dâng từ kinh thành. Tể tướng và Lục bộ đang chờ chỉ dụ của hoàng đế.</p>
                  </section>
                ) : (
                  <section className="relative min-h-[190px] overflow-hidden rounded-lg border-2 border-[#9b713a] shadow-lg">
                    <img src="/assets/court-hall.svg" alt="Chính điện Đại Việt, ngai vàng và bá quan văn võ" className="absolute inset-0 h-full w-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#1b100c]/95 via-[#1b100c]/35 to-transparent" />
                    <div className="relative flex min-h-[190px] items-end justify-between p-4 text-[#fff0c5]">
                      <div className="max-w-[65%]"><p className="text-[10px] tracking-[0.22em] text-[#f3d28a]">CHÍNH ĐIỆN THĂNG LONG</p><h2 className="mt-1 text-2xl font-bold">{court?.rulerTitle ?? 'Quốc chủ'} {court?.rulerName ?? player.name}</h2><p className="mt-1 text-xs text-[#f4dfb3]">{usesSixMinistries ? 'Lục bộ · Vua trực tiếp điều hành triều chính' : 'Tể tướng đứng đầu bá quan, quyền dưới vua'}</p></div>
                      <img src={rulerPortrait} alt={`Chân dung ${court?.rulerName ?? player.name}`} className="h-36 w-28 shrink-0 rounded-t-full border-2 border-[#d6b36d] bg-[#c9a777] object-cover object-top shadow-xl" />
                    </div>
                  </section>
                )}
                {state.pendingCrisis && (
                  <section className="rounded border-2 border-[#a64c36] bg-[#f1d9c9] p-3">
                    <p className="text-xs font-bold text-[#8b3f2d]">TẤU BÁO KHẨN · {PROVINCE_BY_ID[state.pendingCrisis.provinceId]?.name}</p>
                    <p className="mt-1 font-bold">{state.pendingCrisis.title}</p>
                    <p className="mt-1 text-xs text-[#6b3c2b]">{state.pendingCrisis.description}</p>
                    <div className="mt-2 flex flex-wrap gap-2">{state.pendingCrisis.choices.map((choice) => <button key={choice.id} onClick={() => handleCrisisChoice(choice.id)} className="rounded bg-[#8b4935] px-2 py-1.5 text-[10px] text-white">{choice.label}</button>)}</div>
                  </section>
                )}
                {selectedCourtNpcId && (() => {
                  const npc = courtMinisters.find((item) => item.id === selectedCourtNpcId) ?? (court?.chiefMinister?.id === selectedCourtNpcId ? court.chiefMinister : undefined);
                  if (!npc) return null;
                  const social = npc.social;
                  const disposition = social?.temperament === 'upright' ? 'ngay thẳng, trọng liêm sỉ' : social?.temperament === 'ambitious' ? 'tham vọng, cầu tiến' : social?.temperament === 'cautious' ? 'thận trọng, sợ rủi ro' : social?.temperament === 'hot_blooded' ? 'nóng nảy, trọng danh dự' : social?.temperament === 'benevolent' ? 'nhân hậu, thương dân' : social?.temperament === 'scheming' ? 'mưu lược, thích kết bè' : 'cần cù, trọng công việc';
                  const lifestyle = social?.lifestyle === 'frugal' ? 'tiết kiệm' : social?.lifestyle === 'scholarly' ? 'ham học' : social?.lifestyle === 'martial' ? 'ưa võ nghệ' : social?.lifestyle === 'luxurious' ? 'xa hoa' : social?.lifestyle === 'religious' ? 'chuộng tín ngưỡng' : 'ưa giao du';
                  return <section className="rounded border-2 border-[#a77c43] bg-[#f1e5c8] p-3">
                    <div className="flex items-center justify-between"><p className="font-bold">Đối thoại cùng {npc.name}</p><button onClick={() => setSelectedCourtNpcId(null)} className="text-xs">Đóng ×</button></div>
                    <div className="mt-2 rounded border border-[#c4ab7a] bg-[#f7efd9] p-3 text-sm text-[#573c27]">
                      <p className="text-[10px] font-bold text-[#8a7355]">{npc.office} · {npc.historical ? 'Nhân vật lịch sử' : 'Nhân vật mô phỏng'}</p>
                      “Muôn tâu bệ hạ, thần xin trình việc triều chính. Xin người xét tài năng và lòng trung thành của thần.”
                    </div>
                    <p className="mt-2 text-xs">Tính cách: <b>{disposition}</b> · Lối sống: <b>{lifestyle}</b></p>
                    <div className="mt-2 grid grid-cols-2 gap-2 text-[10px]">
                      <span>Tuổi {social?.age ?? '—'} · Sức khỏe {social?.health ?? '—'}</span><span>Uy tín {social?.reputation ?? '—'} · Kinh nghiệm {social?.experience ?? '—'}</span>
                      <span>Hạnh phúc {social?.happiness ?? '—'} · Sợ hãi {social?.fear ?? '—'}</span><span>Hào cảm {social?.affinity ?? '—'}/100</span><span>Phe phái {social?.faction ?? 'Chưa rõ'}</span>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <button onClick={() => handleMinisterInteraction(npc.id,'audience')} className="rounded bg-[#536d83] px-2 py-1.5 text-[10px] text-white">Nghe tấu</button>
                      <button onClick={() => handleMinisterInteraction(npc.id,'reward')} className="rounded bg-[#7d9b5e] px-2 py-1.5 text-[10px] text-white">Ban thưởng · 40 đồng</button>
                      <button onClick={() => handleMinisterInteraction(npc.id,'reprimand')} className="rounded bg-[#8b6b42] px-2 py-1.5 text-[10px] text-white">Khiển trách</button>
                      <button onClick={() => handleMinisterInteraction(npc.id,'dismiss')} className="rounded bg-[#9b4938] px-2 py-1.5 text-[10px] text-white">Bãi chức</button>
                    </div>
                  </section>;
                })()}
                <section className="rounded border border-[#c4ab7a] bg-[#eee3c8] p-3">
                  <p className="font-semibold text-sm">Thể chế triều đình</p>
                  <p className="mt-1 text-[11px] text-[#8a7355]">{state.mode === 'historical' ? 'Trong chế độ lịch sử, cải cách triều chính xuất hiện theo niên đại và quyết định của bạn.' : 'Trong chế độ tự do, bạn tự quyết định khi nào thay đổi cơ cấu quyền lực.'}</p>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <button onClick={() => handleCourtModelChange('chief-minister')} className={!usesSixMinistries ? 'rounded bg-[#7d9b5e] px-2 py-2 text-xs font-semibold text-white' : 'rounded border border-[#b09869] bg-[#f7efd9] px-2 py-2 text-xs'}>Tể tướng</button>
                    <button onClick={() => handleCourtModelChange('six-ministries')} className={usesSixMinistries ? 'rounded bg-[#7d9b5e] px-2 py-2 text-xs font-semibold text-white' : 'rounded border border-[#b09869] bg-[#f7efd9] px-2 py-2 text-xs'}>Lục bộ</button>
                  </div>
                </section>
                <section className="rounded border border-[#c4ab7a] bg-[#eee3c8] p-3">
                  <p className="font-semibold">Sinh hoạt và tu dưỡng của nhà vua</p>
                  <p className="mt-1 text-[11px] text-[#8a7355]">Mỗi hoạt động tiêu hao 60 tiền đồng. Kết quả hoàn tất sau 1–2 tháng; trong thời gian đó triều đình vẫn tự điều hành.</p>
                  {court?.rulerActivity ? <p className="mt-2 rounded bg-[#f7efd9] p-2 text-xs">Đang thực hiện: {({retreat:'Tĩnh dưỡng',martial:'Luyện võ',strategy:'Học binh pháp',statecraft:'Nghiên cứu chính vụ'} as Record<string,string>)[court.rulerActivity.activity]} · còn {court.rulerActivity.monthsRemaining} tháng</p> : (
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      <button onClick={() => handleRulerActivity('retreat')} className="rounded bg-[#7d9b5e] p-2 text-xs text-white">Nghỉ dưỡng tâm tính</button>
                      <button onClick={() => handleRulerActivity('martial')} className="rounded bg-[#9b4938] p-2 text-xs text-white">Luyện võ</button>
                      <button onClick={() => handleRulerActivity('strategy')} className="rounded bg-[#8b6b42] p-2 text-xs text-white">Học binh pháp</button>
                      <button onClick={() => handleRulerActivity('statecraft')} className="rounded bg-[#536d83] p-2 text-xs text-white">Học trị quốc</button>
                    </div>
                  )}
                </section>
                <section className="rounded border border-[#c4ab7a] bg-[#eee3c8] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-semibold">Khoa thi và tuyển chọn hiền tài</p>
                    <button onClick={handleRoyalExam} disabled={player.resources.copperCash < 120} className="rounded bg-[#7d9b5e] px-2 py-1 text-xs text-white disabled:opacity-40">Mở khoa thi · 120 đồng</button>
                  </div>
                  <p className="mt-1 text-[11px] text-[#8a7355]">Ứng viên có tài năng, liêm chính, trung thành, tham vọng và sở trường riêng. Vua trực tiếp khảo xét rồi quyết định bổ nhiệm.</p>
                  <div className="mt-2 space-y-2">
                    {(court?.examCandidates ?? []).map((candidate) => (
                      <div key={candidate.id} className="rounded bg-[#f7efd9] p-2">
                        <div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold">{candidate.name}</span><span className="text-[10px] text-[#8a7355]">Tài năng {candidate.talent}</span></div>
                        <p className="text-[10px] text-[#6b543c]">Liêm chính {candidate.integrity} · Trung thành {candidate.loyalty} · Tham vọng {candidate.ambition} · Sở trường {candidate.specialty}</p>
                        <button onClick={() => handleAppointCandidate(candidate.id)} className="mt-1 rounded border border-[#9b835e] px-2 py-1 text-[10px]">Khảo xét và bổ nhiệm</button>
                      </div>
                    ))}
                    {!(court?.examCandidates?.length) && <p className="text-xs text-[#8a7355]">Chưa có sĩ tử chờ khảo xét.</p>}
                  </div>
                </section>
                <section className="rounded border border-[#c4ab7a] bg-[#eee3c8] p-3">
                  <p className="font-semibold">Bộ máy quản trị địa phương</p>
                  <p className="mt-1 text-[11px] text-[#8a7355]">{state.currentYear < 1466 ? 'Mô hình đầu Lê: 5 đạo; lộ, phủ, trấn, châu; dưới nữa là huyện, xã và thôn.' : state.currentYear < 1471 ? 'Từ 1466: 12 đạo thừa tuyên và phủ Trung Đô; ba ty cùng phụ trách hành chính, quân sự và giám sát.' : 'Từ 1471: 13 đạo thừa tuyên và phủ Trung Đô; ba ty cùng phụ trách hành chính, quân sự và giám sát.'}</p>
                  <p className="mt-1 text-[11px] text-[#6b543c]">Quan địa phương tự quản việc thường nhật theo năng lực và phẩm chất. Triều đình có thể thanh tra, thay quan hoặc điều chỉnh chính sách.</p>
                </section>
                <section className="rounded border border-[#c4ab7a] bg-[#eee3c8] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs text-[#8a7355]">Tư chất và mục tiêu của hoàng đế</p>
                    <span className="rounded bg-[#7d9b5e] px-2 py-0.5 text-[10px] text-white">{state.mode === 'historical' ? 'Lịch sử' : 'Tự do'}</span>
                  </div>
                  {!rulerCanDecide && <p className="mt-2 rounded bg-[#f1d9c9] p-2 text-xs text-[#8b3f2d]">Vua không đủ năng lực tự quyết (điểm {rulerAuthority.toFixed(0)}/100). Tể tướng và hội đồng đại thần thay mặt triều đình định đoạt quốc sự.</p>}
                  <p className="mt-1 text-sm font-semibold">Mục tiêu: {{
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
                          <div className="h-1.5 rounded bg-[#7d9b5e]" style={{ width: String(value ?? 50) + '%' }} />
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
                {usesSixMinistries ? (
                  <section className="space-y-2">
                    <div>
                      <p className="font-bold">Lục bộ triều đình</p>
                      <p className="text-[11px] text-[#8a7355]">Sáu cơ quan văn trị và quân sự dưới quyền điều hành trực tiếp của hoàng đế.</p>
                    </div>
                    <div className="grid grid-cols-1 gap-2">
                      {sixMinistryOfficials.map((minister) => (
                        <div key={minister.id} className="flex items-center gap-3 rounded border border-[#c4ab7a] bg-[#eee3c8] p-3">
                          <div className={minister.branch === 'military' ? 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#a64c36] bg-[#6e2b20] text-sm font-bold text-[#f6dfaa]' : 'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border-2 border-[#b28a4c] bg-[#5a3a25] text-sm font-bold text-[#f6dfaa]'}>
                            {minister.office?.replace('Thượng thư ', '').slice(0, 1) ?? '官'}
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-bold">{minister.office}</p>
                            <p className="text-sm">{minister.name}</p>
                            <p className="text-[10px] text-[#8a7355]">Tài năng {minister.skill} · Trung thành {minister.loyalty} · Liêm chính {minister.integrity}</p>
                          </div>
                          <div className="flex flex-col gap-1"><span className="text-[10px] text-[#8a7355]">{minister.branch === 'military' ? 'Võ ban' : 'Văn ban'}</span><button onClick={() => setSelectedCourtNpcId(minister.id)} className="rounded border border-[#9b835e] px-2 py-1 text-[10px]">Tương tác</button></div>
                        </div>
                      ))}
                    </div>
                  </section>
                ) : (
                  <section className="space-y-3">
                    <div className="rounded border-2 border-[#a77c43] bg-[#eee3c8] p-3">
                      <p className="text-[10px] uppercase tracking-widest text-[#8a7355]">Đứng đầu bá quan</p>
                      <p className="mt-1 text-base font-bold">{court?.chiefMinister?.office ?? 'Tể tướng'}</p>
                      <p className="text-sm">{court?.chiefMinister?.name ?? 'Đại thần phụ chính'}</p><button onClick={() => setSelectedCourtNpcId(court?.chiefMinister?.id ?? '')} className="mt-2 rounded border border-[#9b835e] px-2 py-1 text-[10px]">Triệu kiến Tể tướng</button>
                      <div className="mt-2 grid grid-cols-3 gap-2 text-[10px] text-[#6b543c]">
                        <span>Tài năng {court?.chiefMinister?.skill ?? 70}</span>
                        <span>Uy tín {court?.chiefMinister?.loyalty ?? 70}</span>
                        <span>Tham vọng {court?.chiefMinister?.ambition ?? 50}</span>
                      </div>
                    </div>
                    <div>
                      <p className="font-semibold text-sm">Văn quan</p>
                      <div className="mt-1 space-y-1">
                        {preReformOfficials.filter((minister) => minister.branch !== 'military').map((minister) => (
                          <div key={minister.id} className="rounded border border-[#c4ab7a] bg-[#eee3c8] px-3 py-2">
                            <p className="text-xs font-semibold">{minister.office ?? 'Quan văn'} · {minister.name}</p>
                            <p className="text-[10px] text-[#8a7355]">Tài năng {minister.skill} · Trung thành {minister.loyalty} · Tham vọng {minister.ambition}</p><button onClick={() => setSelectedCourtNpcId(minister.id)} className="mt-1 rounded border border-[#9b835e] px-2 py-1 text-[10px]">Triệu kiến / tương tác</button>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div>
                      <p className="font-semibold text-sm">Võ quan</p>
                      <div className="mt-1 space-y-1">
                        {preReformOfficials.filter((minister) => minister.branch === 'military').map((minister) => (
                          <div key={minister.id} className="rounded border border-[#c88b6f] bg-[#f1d9c9] px-3 py-2">
                            <p className="text-xs font-semibold">{minister.office ?? 'Quan võ'} · {minister.name}</p>
                            <p className="text-[10px] text-[#8a7355]">Tài năng {minister.skill} · Trung thành {minister.loyalty} · Tham vọng {minister.ambition}</p>
                          </div>
                        ))}
                      </div>
                    </div>
                  </section>
                )}
                <section className="rounded border border-[#c4ab7a] bg-[#eee3c8] p-3">
                  <p className="font-semibold text-sm">Nhà vua rời kinh thành</p>
                  <p className="mt-1 text-[11px] text-[#8a7355]">Vi hành, tuần du hoặc thân chinh. Đoàn tùy giá có thể gặp phục kích, ám sát hay biến cố địa phương.</p>
                  <select value={journeyDestination} onChange={(event) => setJourneyDestination(event.target.value)} className="mt-2 w-full rounded border border-[#b09869] bg-[#f7efd9] p-2 text-xs">
                    <option value="">Chọn tỉnh/thành đến...</option>
                    {PROVINCES.filter((province) => state.provinceOwners[province.id] === state.playerNation).map((province) => <option key={province.id} value={province.id}>{province.name}</option>)}
                  </select>
                  {state.rulerJourney ? (
                    <p className="mt-2 text-xs text-[#8a4b32]">Đang đi đến {PROVINCE_BY_ID[state.rulerJourney.destinationProvinceId]?.name} · còn {state.rulerJourney.monthsRemaining} tháng</p>
                  ) : state.rulerStatus === 'assassinated' ? (
                    <p className="mt-2 text-xs font-semibold text-red-800">Nhà vua đã bị ám sát. Triều đình cần giải quyết khủng hoảng kế vị.</p>
                  ) : (
                    <div className="mt-2 grid grid-cols-3 gap-1">
                      <button disabled={!journeyDestination} onClick={() => handleRulerJourney('inspection')} className="rounded bg-[#7d9b5e] px-1 py-2 text-[10px] text-white disabled:opacity-40">Vi hành</button>
                      <button disabled={!journeyDestination} onClick={() => handleRulerJourney('pilgrimage')} className="rounded bg-[#8b6b42] px-1 py-2 text-[10px] text-white disabled:opacity-40">Tuần du</button>
                      <button disabled={!journeyDestination} onClick={() => handleRulerJourney('campaign')} className="rounded bg-[#9b4938] px-1 py-2 text-[10px] text-white disabled:opacity-40">Xuất chinh</button>
                    </div>
                  )}
                  {state.rulerStatus === 'wounded' && <p className="mt-2 text-xs text-[#9b4938]">Nhà vua đang dưỡng thương sau biến cố.</p>}
                </section>
                <section className="rounded border-2 border-[#a77c43] bg-[#f1e5c8] p-3">
                  <p className="font-semibold">Đại sự chờ hoàng đế chuẩn y</p>
                  <p className="mt-1 text-[11px] text-[#8a7355]">NPC được tự quyết việc thường nhật. Chiến tranh, nghị hòa và cải cách lớn phải do người chơi phê chuẩn.</p>
                  <div className="mt-2 space-y-2">
                    {(court?.pendingEdicts ?? []).map((edict) => (
                      <div key={edict.id} className="rounded border border-[#c4ab7a] bg-[#f7efd9] p-2">
                        <p className="text-xs font-bold">{edict.title}</p>
                        <p className="mt-1 text-[11px] text-[#6b543c]">{edict.description}</p>
                        <p className="mt-1 text-[10px] text-[#8a7355]">Tấu trình: {edict.proposedBy} · Rủi ro {edict.risk}/100</p>
                        <div className="mt-2 flex gap-2">
                          <button onClick={() => handleMajorDecision(edict.id, true)} className="rounded bg-[#7d9b5e] px-2 py-1 text-[10px] text-white">Chuẩn y</button>
                          <button onClick={() => handleMajorDecision(edict.id, false)} className="rounded border border-[#9b835e] px-2 py-1 text-[10px]">Bác bỏ</button>
                        </div>
                      </div>
                    ))}
                    {!(court?.pendingEdicts?.length) && <p className="text-xs text-[#8a7355]">Hiện không có đại sự chờ phê chuẩn.</p>}
                  </div>
                </section>
                <section>
                  <p className="font-semibold mb-1">Tấu nghị và quyết sách</p>
                  <p className="mb-2 text-xs text-[#8a7355]">Các đại thần tự đánh giá tình hình và đưa ra đề xuất. Bạn có thể chấp thuận hoặc tự điều hành bằng các mục khác.</p>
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
                      <p className="rounded border border-[#c4ab7a] bg-[#eee3c8] p-3 text-xs text-[#6b543c]">Triều đình chưa có đề xuất cấp thiết.</p>
                    )}
                  </div>
                </section>
              </div>
            )}


            {leftTab === 'technology' && (
              <section className="space-y-3">
                <div className="rounded border border-[#b49a69] bg-[#f7efd9] p-3">
                  <p className="font-semibold text-base">Lục bộ và phép trị nước</p>
                  <p className="mt-1 text-xs text-[#6b543c]">Cây phát triển được mở dần theo thời cuộc. Các hạng mục dưới đây là mô hình gameplay dựa trên tiến trình cải cách Lê sơ, không khẳng định toàn bộ cơ cấu Lục bộ đã hoàn chỉnh ngay từ năm 1428.</p>
                  <div className="mt-3 grid grid-cols-2 gap-2 text-[10px]">
                    {[
                      {year:1428,label:'1428–1433',name:'Khôi phục triều chính'},
                      {year:1433,label:'1433–1460',name:'Củng cố bộ máy'},
                      {year:1460,label:'1460–1466',name:'Cải cách triều chính'},
                      {year:1466,label:'1466–1471',name:'Hoàn thiện quan chế'},
                      {year:1471,label:'1471 trở đi',name:'Củng cố và mở rộng'},
                    ].map(era => (
                      <div key={era.year} className={state.currentYear >= era.year ? 'rounded border border-[#82915e] bg-[#e5e9d3] p-2' : 'rounded border border-[#d2c19a] bg-[#eee3c8] p-2 opacity-60'}>
                        <strong>{era.label}</strong>
                        <p>{era.name}</p>
                        <span>{state.currentYear >= era.year ? 'Đã mở' : 'Chưa đến giai đoạn'}</span>
                      </div>
                    ))}
                  </div>
                </div>
                {(['personnel', 'finance', 'rites', 'military', 'justice', 'works'] as MinistryTrack[]).map((ministry) => (
                  <section key={ministry} className="rounded border border-[#c4ab7a] bg-[#eee3c8] p-3">
                    <div className="flex items-start gap-2">
                      <span className="text-xl">{MINISTRY_INFO[ministry].icon}</span>
                      <div>
                        <h3 className="font-bold text-[#4a3826]">{MINISTRY_INFO[ministry].name}</h3>
                        <p className="mb-2 text-[11px] text-[#8a7355]">{MINISTRY_INFO[ministry].focus}</p>
                      </div>
                    </div>
                    <div className="space-y-2">
                      {TECHNOLOGIES.filter(tech => tech.ministry === ministry).map(tech => {
                        const level = state.technologies?.[tech.id] ?? 0;
                        const copperCost = 180 + level * 140;
                        const riceCost = 25 + level * 15;
                        const eraLocked = state.currentYear < tech.unlockYear;
                        const prerequisiteLocked = tech.prerequisites?.some(id => (state.technologies?.[id] ?? 0) < 1) ?? false;
                        const locked = eraLocked || prerequisiteLocked;
                        const progress = level / tech.maxLevel * 100;
                        return <div key={tech.id} className="border-t border-[#d2c19a] pt-2">
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p className="text-xs font-semibold">{tech.name}</p>
                                <span className="rounded bg-[#d8c9a8] px-1.5 py-0.5 text-[9px]">Mở từ {tech.unlockYear}</span>
                                <span className="text-[9px] text-[#8a7355]">{tech.phase}</span>
                              </div>
                              <p className="mt-0.5 text-[11px] text-[#6b543c]">{tech.description}</p>
                              <div className="mt-1.5 h-1.5 overflow-hidden rounded bg-[#d8c9a8]">
                                <div className="h-full bg-[#718653]" style={{width: `${progress}%`}} />
                              </div>
                              <p className="mt-0.5 text-[10px] text-[#806b4b]">Cấp {level}/{tech.maxLevel} · {level >= tech.maxLevel ? 'Đã hoàn tất' : eraLocked ? `Chưa đến năm ${tech.unlockYear}` : prerequisiteLocked ? 'Thiếu nghiên cứu tiền đề' : `Kinh phí: ${copperCost} đồng, ${riceCost} lúa`}</p>
                            </div>
                            <button disabled={level >= tech.maxLevel || locked || player.resources.copperCash < copperCost || player.resources.rice < riceCost} onClick={() => {
                              const next = JSON.parse(JSON.stringify(state)) as GameState;
                              const result = researchTechnology(next, tech.id);
                              if (result.success) onStateChange(next);
                              flash(result.message);
                            }} className="shrink-0 rounded bg-[#6d7f4d] px-2 py-1 text-[10px] text-white disabled:cursor-not-allowed disabled:bg-[#b7aa8d]">
                              {level >= tech.maxLevel ? 'Hoàn tất' : eraLocked ? 'Chưa mở' : prerequisiteLocked ? 'Khóa' : 'Nghiên cứu'}
                            </button>
                          </div>
                        </div>;
                      })}
                    </div>
                    <div className="mt-3 border-t border-[#c7b58e] pt-2">
                      <p className="text-[11px] font-semibold text-[#4a3826]">Chính sách {MINISTRY_INFO[ministry].name}</p>
                      {MINISTRY_POLICIES.filter(policy => policy.ministry === ministry).map(policy => {
                        const active = state.ministryPolicies?.[ministry] === policy.id;
                        const canAfford = player.resources.copperCash >= POLICY_CHANGE_COST.copper && player.resources.rice >= POLICY_CHANGE_COST.rice;
                        return <div key={policy.id} className="mt-1 flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-medium">{policy.name} {active ? '· Đang áp dụng' : ''}</p>
                            <p className="text-[10px] text-[#6b543c]">{policy.description}</p>
                            <p className="text-[10px] text-[#718653]">{policy.effect}</p>
                          </div>
                          <button disabled={active || state.currentYear < 1433 || !canAfford} onClick={() => {
                            const next = JSON.parse(JSON.stringify(state)) as GameState;
                            const result = adoptMinistryPolicy(next, policy.id);
                            if (result.success) onStateChange(next);
                            flash(result.message);
                          }} className="shrink-0 rounded border border-[#9b835e] px-2 py-1 text-[10px] disabled:opacity-40">
                            {active ? 'Đang dùng' : state.currentYear < 1433 ? 'Chưa mở' : 'Ban hành'}
                          </button>
                        </div>;
                      })}
                      <p className="mt-1 text-[9px] text-[#8a7355]">Đổi chính sách cần {POLICY_CHANGE_COST.copper} đồng và {POLICY_CHANGE_COST.rice} lúa.</p>
                    </div>
                  </section>
                ))}
              </section>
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
        </div>}

        {/* ===== Center map ===== */}
        <main className="absolute inset-0 h-full w-full min-w-0 overflow-hidden">
          <MapCanvas
            getState={() => state}
            onProvinceClick={handleMapProvinceClick}
            selectedProvinceId={selectedProvinceId}
            layers={layers}
            overlay={mapOverlay}
            focusProvinceId={mapFocusProvinceId}
          />
          <div className="absolute top-3 left-3 z-10">
            <button
              onClick={() => setShowLayerMenu((open) => !open)}
              className="flex items-center gap-2 rounded border border-[#b09869] bg-[#f0e6cf]/95 px-3 py-2 text-xs font-semibold text-[#3b2d1c] shadow hover:bg-white"
              aria-expanded={showLayerMenu}
            >
              <MapIcon size={14} /> Lớp bản đồ <ChevronRight size={13} className={showLayerMenu ? 'rotate-90 transition-transform' : 'transition-transform'} />
            </button>
            {showLayerMenu && <div className="mt-2 min-w-40 rounded-lg border border-[#b09869] bg-[#f0e6cf]/98 p-2 shadow-xl">
              {([
                ['labels', 'Tên tỉnh', Tag],
                ['borders', 'Biên giới tỉnh', Flag],
                ['terrain', 'Địa hình', Mountain],
              ] as const).map(([key, label, Icon]) => (
                <label key={key} className="flex cursor-pointer items-center gap-2 rounded px-2 py-2 text-xs text-[#3b2d1c] hover:bg-[#e2d3b2]">
                  <input type="checkbox" checked={layers[key]} onChange={() => setLayers((prev) => ({ ...prev, [key]: !prev[key] }))} />
                  <Icon size={13} /> {label}
                </label>
              ))}
            </div>}
          </div>
          <div className="absolute right-3 top-3 z-20 flex flex-col gap-2">
            <div className="rounded-lg border border-[#b09869] bg-[#f4ead3]/95 p-2 shadow-lg">
              <p className="mb-1 text-[10px] font-bold tracking-wider text-[#715536]">LỚP HIỂN THỊ</p>
              {([["nation","Quốc gia"],["terrain","Địa hình"],["order","Trị an"]] as const).map(([key,label]) => <button key={key} onClick={() => setMapOverlay(key)} className={"mb-1 block w-full rounded px-2 py-1 text-left text-[11px] " + (mapOverlay===key ? "bg-[#526d45] text-white" : "text-[#4c3926] hover:bg-[#e4d5b5]")}>{label}</button>)}
            </div>
            <div className="w-52 rounded-lg border-2 border-[#9b835e] bg-[#f4ead3]/95 p-2 shadow-xl">
              <div className="mb-1 flex items-center justify-between"><span className="text-[10px] font-bold tracking-wider text-[#715536]">ĐỊNH VỊ TOÀN CÕI</span><span className="text-[9px] text-[#8a7355]">Bấm để tới tỉnh</span></div>
              <svg viewBox={"0 0 " + MAP_WIDTH + " " + MAP_HEIGHT} className="h-36 w-full rounded bg-[#d9cba9]" role="img" aria-label="Bản đồ thu nhỏ toàn cõi">
                {PROVINCES.map(province => {
                  const owner = state.provinceOwners[province.id];
                  const order = state.provinceAdministration?.[province.id]?.order ?? 50;
                  const terrainColors: Record<string,string> = {plains:"#8eaa69",hills:"#b49a64",mountains:"#88847b",coast:"#6e9eaa",river_delta:"#72a77d"};
                  const fill = mapOverlay === "terrain" ? terrainColors[province.terrain] : mapOverlay === "order" ? (order >= 70 ? "#4f8b55" : order >= 45 ? "#c5a94d" : "#b85b49") : owner ? hexColor(owner) : "#b8a987";
                  return <polygon key={province.id} points={province.polygon.map(point => point.x+","+point.y).join(" ")} fill={fill} stroke={selectedProvinceId===province.id?"#fff4bf":"#5a4935"} strokeWidth={selectedProvinceId===province.id?7:2} onClick={() => {setSelectedProvinceId(province.id);setMapFocusProvinceId(province.id);setShowProvinceInspector(true);}} style={{cursor:"pointer"}} />;
                })}
              </svg>
              <div className="mt-1 flex justify-between text-[9px] text-[#715536]"><span>{mapOverlay==="order"?"Xanh: yên ổn":"Màu theo lớp đang chọn"}</span><span>{PROVINCES.length} tỉnh</span></div>
            </div>
          </div>
          <div className={`absolute bottom-3 left-1/2 -translate-x-1/2 rounded-full border px-4 py-2 text-center text-xs shadow pointer-events-none ${movementMode ? 'border-[#526d45] bg-[#e7f0dc] text-[#35512e]' : 'border-[#b09869] bg-[#f6f0e2]/95 text-[#5b4931]'}`}>
            {movementMode ? 'ĐANG ĐIỀU QUÂN · Bấm tỉnh liền kề để chọn đích hành quân' : 'Lăn chuột: phóng to · Kéo chuột: di chuyển bản đồ · Bấm tỉnh/thành: mở thanh tra'}
          </div>
          {toast && (
            <div className="absolute top-3 left-1/2 -translate-x-1/2 px-4 py-2 rounded bg-[#3b2d1c] text-[#f0e6cf] text-sm shadow-lg">
              {toast}
            </div>
          )}
        </main>

        {showProvinceInspector && provinceInfo && <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4" onClick={() => { setShowProvinceInspector(false); setMovementMode(false); }}>
        <aside onClick={(event) => event.stopPropagation()} className="relative flex w-[min(94vw,680px)] max-h-[88vh] flex-col overflow-y-auto rounded-xl border-2 border-[#9b835e] bg-[#e6d8b5] p-4 text-sm shadow-2xl">
          <div className="mb-3 flex items-center justify-between border-b border-[#c4ab7a] pb-2"><div><p className="text-[10px] uppercase tracking-widest text-[#8a7355]">Thanh tra địa phương</p><h2 className="font-semibold text-xl">Thông tin tỉnh · {provinceInfo.province.name}</h2></div><button onClick={() => { setShowProvinceInspector(false); setMovementMode(false); }} className="rounded px-3 py-1 text-xl hover:bg-[#d8c79c]" aria-label="Đóng">×</button></div>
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
              {state.localGovernors?.[provinceInfo.province.id] && (() => {
                const governor = state.localGovernors[provinceInfo.province.id];
                const admin = state.provinceAdministration?.[provinceInfo.province.id];
                return <section className="rounded border border-[#c4ab7a] bg-[#eee3c8] p-3">
                  <p className="font-semibold">Quan cai quản địa phương</p>
                  <p className="mt-1 text-sm font-semibold">{governor.office}: {governor.name}</p>
                  <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                    <span>Tài chính trị {governor.civilSkill}</span><span>Quân sự {governor.militarySkill}</span>
                    <span>Liêm chính {governor.integrity}</span><span>Trung thành {governor.loyalty}</span>
                  </div>
                  {state.currentYear >= 1466 && governor.threeTy && <div className="mt-2 border-t border-[#d0bd96] pt-2 text-[10px]">
                    <p className="font-semibold">Ba ty địa phương</p>
                    <p>Thừa tuyên ty · {governor.threeTy.thuaTuyen.name} · năng lực {governor.threeTy.thuaTuyen.skill}</p>
                    <p>Đô tổng binh sứ ty · {governor.threeTy.doTongBinh.name} · năng lực {governor.threeTy.doTongBinh.skill}</p>
                    <p>Hiến sát ty · {governor.threeTy.hienSat.name} · năng lực {governor.threeTy.hienSat.skill}</p>
                  </div>}
                  {admin && <div className="mt-2 grid grid-cols-2 gap-2 text-[11px]">
                    <span>Trật tự {admin.order.toFixed(0)}</span><span>Phồn vinh {admin.prosperity.toFixed(0)}</span>
                    <span>Tham nhũng {admin.corruption.toFixed(0)}</span><span>Thuế {admin.taxRate}%</span>
                  </div>}
                  <p className="mt-2 text-[10px] text-[#6b543c]">Tính cách: {governor.social?.temperament ?? 'đang đánh giá'} · Hào cảm: {governor.social?.affinity ?? '—'} · Sức khỏe: {governor.social?.health ?? '—'}</p>
                  <div className="mt-2 flex flex-wrap gap-1">
                    <button onClick={() => handleGovernorInteraction(provinceInfo.province.id,'audience')} className="rounded border border-[#9b835e] px-2 py-1 text-[10px]">Triệu kiến</button>
                    <button onClick={() => handleGovernorInteraction(provinceInfo.province.id,'reward')} className="rounded border border-[#9b835e] px-2 py-1 text-[10px]">Ban thưởng · 30</button>
                    <button onClick={() => handleGovernorInteraction(provinceInfo.province.id,'investigate')} className="rounded border border-[#9b835e] px-2 py-1 text-[10px]">Thanh tra</button>
                    <button onClick={() => handleGovernorInteraction(provinceInfo.province.id,'dismiss')} className="rounded border border-[#9b4938] px-2 py-1 text-[10px] text-[#9b4938]">Cách chức</button>
                  </div>
                </section>;
              })()}
              <section className="rounded border border-[#c4ab7a] bg-[#eee3c8] p-3">
                <p className="font-semibold mb-2">Thành, trấn và thôn</p>
                <div className="space-y-2">
                  {(SETTLEMENTS_BY_PROVINCE[provinceInfo.province.id] ?? []).map((settlement) => (
                    <div key={settlement.id} className="rounded bg-[#f7efd9] px-2 py-2">
                      <div className="flex items-center justify-between gap-2"><span className="text-xs font-semibold">{settlement.name}</span><span className="text-[10px] text-[#8a7355]">{settlement.scale === 'large' ? 'Lớn' : settlement.scale === 'medium' ? 'Vừa' : 'Nhỏ'}</span></div>
                      <p className="text-[10px] text-[#6b543c]">{settlement.kind === 'citadel' ? 'Thành chính' : settlement.kind === 'fortified-town' ? 'Trấn thủ' : settlement.kind === 'market-town' ? 'Thị trấn / chợ' : 'Thôn' } · {settlement.note}</p>
                      {settlement.evidence === 'gameplay-placeholder' && <p className="text-[9px] italic text-[#9b7955]">Địa điểm mô phỏng, không khẳng định là tên làng lịch sử.</p>}
                    </div>
                  ))}
                </div>
                <p className="mt-2 text-xs font-semibold">Tài nguyên và sản vật tiềm năng</p>
                {(RESOURCES_BY_PROVINCE[provinceInfo.province.id] ?? []).map((resource) => <p key={resource.name} className="mt-1 text-[10px] text-[#6b543c]">• {resource.name} ({resource.abundance === 'high' ? 'cao' : resource.abundance === 'medium' ? 'vừa' : 'thấp'}) — {resource.note}</p>)}
              </section>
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
                  <button onClick={() => { setMovementMode(true); setShowProvinceInspector(false); }} className="mb-3 w-full rounded bg-[#526d45] px-3 py-2 text-xs font-semibold text-white hover:bg-[#3d5635]">Chọn đích di chuyển trực tiếp trên bản đồ</button>
                  {movementMode && <p className="mb-2 rounded border border-[#9eaf83] bg-white/70 p-2 text-xs font-semibold text-[#3d5635]">Đang chọn đường hành quân: hãy bấm một tỉnh liền kề trên bản đồ để điều quân từ tỉnh này.</p>}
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
                  {selectedConstruction && (
                    <div className="mb-3 rounded border border-[#b49a69] bg-[#f7efd9] p-2">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <strong>Đang thi công: {BUILDING_DEFINITIONS[selectedConstruction.type].name} cấp {selectedConstruction.targetLevel}</strong>
                        <span>{selectedConstruction.monthsRemaining}/{selectedConstruction.monthsTotal} tháng</span>
                      </div>
                      <div className="mt-2 h-2 overflow-hidden rounded bg-[#d8c9a8]">
                        <div className="h-full bg-[#718653]" style={{ width: `${((selectedConstruction.monthsTotal - selectedConstruction.monthsRemaining) / selectedConstruction.monthsTotal) * 100}%` }} />
                      </div>
                      <p className="mt-1 text-[10px] text-[#806b4b]">Công trình chỉ phát huy tác dụng sau khi hoàn thành.</p>
                    </div>
                  )}
                  <div className="space-y-2">
                    {(Object.entries(BUILDING_DEFINITIONS) as [BuildingType, (typeof BUILDING_DEFINITIONS)[BuildingType]][]).map(([type, definition]) => {
                      const level = selectedProvinceBuildings.find((building) => building.type === type)?.level ?? 0;
                      const targetLevel = level + 1;
                      const cost = definition.baseCost * targetLevel;
                      const woodCost = definition.woodCost * targetLevel;
                      const ironCost = definition.ironCost * targetLevel;
                      const requirement = getBuildingRequirement(provinceInfo.province.id, type);
                      const duration = getBuildingDuration(type, targetLevel);
                      const blocked = level >= 3 || Boolean(selectedConstruction) || Boolean(requirement)
                        || player.resources.copperCash < cost || (player.resources.wood ?? 0) < woodCost || (player.resources.iron ?? 0) < ironCost;
                      return (
                        <div key={type} className="flex items-start gap-2 border-b border-[#d2c3a2] pb-2 last:border-0">
                          <div className="min-w-0 flex-1">
                            <p className="font-medium">{definition.icon} {definition.name} · cấp {level}/3</p>
                            <p className="text-[11px] text-[#8a7355]">{definition.description}</p>
                            <p className="mt-1 text-[10px] text-[#806b4b]">
                              {level >= 3 ? 'Đã đạt cấp tối đa' : requirement ?? `Thi công ${duration} tháng · ${cost} đồng · ${woodCost} gỗ · ${ironCost} sắt`}
                            </p>
                          </div>
                          <button
                            disabled={blocked}
                            onClick={() => handleBuild(type)}
                            className="shrink-0 rounded bg-[#7d9b5e] px-2 py-1 text-xs text-white hover:bg-[#6a8550] disabled:cursor-not-allowed disabled:bg-[#b7aa8d]"
                          >
                            {level >= 3 ? 'Tối đa' : selectedConstruction ? 'Đang thi công' : requirement ? 'Chưa phù hợp' : 'Khởi công'}
                          </button>
                        </div>
                      );
                    })}
                  </div>
                  <p className="mt-2 text-[11px] text-[#8a7355]">Mỗi tỉnh chỉ thi công một công trình tại một thời điểm. Chi phí được trừ khi khởi công; tiến độ tăng theo từng tháng trong game.</p>
                </section>
              )}
            </div>
          ) : (
            <p className="text-[#8a7355]">
              Nhấp vào một tỉnh trên bản đồ để xem chủ sở hữu, thuế, thành trì và các tỉnh giáp láng.
            </p>
          )}
        </aside>
        </div>}
      </div>
      {activeBattle && (
        <BattleScreen
          currentMonth={state.currentMonth}
          currentYear={state.currentYear}
          provinceId={activeBattle.provinceId}
          provinceName={PROVINCE_BY_ID[activeBattle.provinceId]?.name ?? activeBattle.provinceId}
          provinceTerrain={PROVINCE_BY_ID[activeBattle.provinceId]?.terrain ?? 'plains'}
          playerName={state.nations[state.playerNation].name}
          enemyName={state.nations[state.playerNation === activeBattle.attacker ? activeBattle.defender : activeBattle.attacker].name}
          playerForce={Math.min(state.playerNation === activeBattle.attacker ? activeBattle.attackerForce : activeBattle.defenderForce, state.playerNation === activeBattle.attacker ? activeBattle.attackerCommandCapacity : activeBattle.defenderCommandCapacity)}
          enemyForce={Math.min(state.playerNation === activeBattle.attacker ? activeBattle.defenderForce : activeBattle.attackerForce, state.playerNation === activeBattle.attacker ? activeBattle.defenderCommandCapacity : activeBattle.attackerCommandCapacity)}
          fortLevel={activeBattle.fortLevel}
          settlementSize={activeBattle.settlementSize}
          playerIsAttacker={state.playerNation === activeBattle.attacker}
          playerGeneral={state.playerNation === activeBattle.attacker ? activeBattle.attackerGeneral : activeBattle.defenderGeneral}
          playerSkill={state.playerNation === activeBattle.attacker ? activeBattle.attackerSkill : activeBattle.defenderSkill}
          enemyGeneral={state.playerNation === activeBattle.attacker ? activeBattle.defenderGeneral : activeBattle.attackerGeneral}
          enemySkill={state.playerNation === activeBattle.attacker ? activeBattle.defenderSkill : activeBattle.attackerSkill}
          playerTemperament={state.playerNation === activeBattle.attacker ? activeBattle.attackerTemperament : activeBattle.defenderTemperament}
          enemyTemperament={state.playerNation === activeBattle.attacker ? activeBattle.defenderTemperament : activeBattle.attackerTemperament}
          playerCommandCapacity={state.playerNation === activeBattle.attacker ? activeBattle.attackerCommandCapacity : activeBattle.defenderCommandCapacity}
          enemyCommandCapacity={state.playerNation === activeBattle.attacker ? activeBattle.defenderCommandCapacity : activeBattle.attackerCommandCapacity}
          technologies={state.technologies}
          onFinish={handleBattleFinish}
        />
      )}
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
