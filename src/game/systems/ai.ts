import { PROVINCE_BY_ID } from '../data/nations';
import { areAtWar, provincesOf } from './state';
import { computeStrength, declareWar, makePeace, resolveBattle, beginSiege, moveArmy, findProvinceRoute } from './military';
import { improveRelations, listRelations } from './diplomacy';
import { recruitArmy } from './recruitment';
import { computeEconomy } from './economy';
import { BUILDING_DEFINITIONS, buildProvinceBuildingForNation, getBuildingRequirement } from './buildings';
import type { BuildingType, CourtMinister, CourtProfile, GameState, NationId, MinisterRole } from '../types';
import { TECHNOLOGIES } from './technology';

function findSafeRouteForAi(state: GameState, nation: NationId, from: string, to: string): boolean {
  return findProvinceRoute(state, nation, from, to) !== null;
}

export type PolicyId = 'farm' | 'granary' | 'market' | 'smithy' | 'fortress' | 'relief' | 'recruit' | 'diplomacy';

interface PolicyOption {
  id: PolicyId;
  title: string;
  reason: string;
  score: number;
  cost?: number;
}

export interface CouncilAdvice {
  id: PolicyId;
  title: string;
  reason: string;
  minister: string;
  score: number;
}

function profileFor(state: GameState, nation: NationId): CourtProfile {
  const saved = state.nations[nation].court;
  if (saved) return saved;
  const traits = { military: 50, politics: 50, economy: 50, wisdom: 50, ambition: 50, benevolence: 50, suspicion: 50, decisiveness: 50 };
  return {
    rulerName: state.nations[nation].name,
    rulerTitle: 'Quốc chủ',
    traits,
    ministers: [
      { id: 'general', name: 'Đại tướng quân', role: 'military', skill: 55, loyalty: 70, ambition: 45, integrity: 65 },
      { id: 'finance', name: 'Quan coi quốc khố', role: 'finance', skill: 55, loyalty: 70, ambition: 40, integrity: 70 },
      { id: 'interior', name: 'Quan nội chính', role: 'interior', skill: 55, loyalty: 70, ambition: 45, integrity: 65 },
      { id: 'envoy', name: 'Sứ thần trưởng', role: 'diplomacy', skill: 55, loyalty: 70, ambition: 40, integrity: 70 },
    ],
    longTermGoal: 'stability',
  };
}

function ministerFor(profile: CourtProfile, role: MinisterRole): CourtMinister {
  return profile.ministers.find((minister) => minister.role === role) ?? profile.ministers[0];
}

function scorePolicy(
  rulerTrait: number,
  minister: CourtMinister,
  urgency: number,
  goalBonus: number,
  randomize = true,
): number {
  const courtAgreement = minister.loyalty * 0.08 + minister.integrity * 0.04 - minister.ambition * 0.035;
  return rulerTrait * 0.55 + minister.skill * 0.45 + urgency + goalBonus + courtAgreement + (randomize ? Math.random() * 16 - 8 : 0);
}

function getPolicyOptions(state: GameState, nation: NationId, randomize = true): PolicyOption[] {
  const ns = state.nations[nation];
  const profile = profileFor(state, nation);
  const rulerAuthority = (profile.traits.politics + profile.traits.wisdom + profile.traits.decisiveness) / 3;
  const traits = rulerAuthority < 45 && profile.chiefMinister
    ? { ...profile.traits, politics: profile.chiefMinister.skill, wisdom: profile.chiefMinister.skill, decisiveness: profile.chiefMinister.skill }
    : profile.traits;
  const economy = computeEconomy(state, nation);
  const owned = provincesOf(state, nation);
  const borderThreat = owned.some((id) => {
    const province = PROVINCE_BY_ID[id];
    return province?.neighbors.some((neighborId) => {
      const owner = state.provinceOwners[neighborId];
      return owner && owner !== nation && areAtWar(state, nation, owner);
    });
  });
  const goal = profile.longTermGoal;
  const finance = ministerFor(profile, 'finance');
  const general = ministerFor(profile, 'military');
  const interior = ministerFor(profile, 'interior');
  const envoy = ministerFor(profile, 'diplomacy');
  const options: PolicyOption[] = [];
  const canBuild = (type: BuildingType) => owned.some((id) => {
    const level = (state.provinceBuildings[id] ?? []).find((building) => building.type === type)?.level ?? 0;
    const definition = BUILDING_DEFINITIONS[type];
    const multiplier = level + 1;
    return !state.provinceConstruction?.[id]
      && level < 3
      && !getBuildingRequirement(id, type)
      && ns.resources.copperCash >= definition.baseCost * multiplier
      && (ns.resources.wood ?? 0) >= definition.woodCost * multiplier
      && (ns.resources.iron ?? 0) >= definition.ironCost * multiplier;
  });

  if (ns.resources.copperCash >= 180 && (ns.resources.wood ?? 0) >= 8 && canBuild('farm')) {
    options.push({
      id: 'farm', title: 'Mở rộng ruộng đất và thủy lợi',
      reason: ns.resources.rice < 180 || economy.netRice < 0 ? 'Kho lương thiếu hụt, cần bảo đảm nguồn lương thực.' : 'Tăng sản lượng để củng cố nền tảng quốc gia.',
      cost: 180, score: scorePolicy(traits.economy, finance, ns.resources.rice < 180 ? 24 : 4, goal === 'prosperity' ? 15 : 0, randomize),
    });
  }
  if ((ns.resources.copperCash >= 160) && (ns.resources.wood ?? 0) >= 12 && canBuild('granary') && (ns.resources.rice < 150 || economy.netRice < 0)) {
    options.push({
      id: 'granary', title: 'Dựng kho lương và tích trữ thóc gạo',
      reason: 'Nguồn lương đang thấp hoặc tiêu hao vượt sản lượng; cần tăng dự trữ và giảm hao hụt.',
      cost: 160, score: scorePolicy(traits.economy, finance, ns.resources.rice < 80 ? 38 : 25, goal === 'prosperity' || goal === 'stability' ? 12 : 0, randomize),
    });
  }
  if (ns.resources.copperCash >= 250 && (ns.resources.wood ?? 0) >= 10 && canBuild('market')) {
    options.push({
      id: 'market', title: 'Khuyến khích thương nghiệp và chợ phiên',
      reason: ns.resources.copperCash < 500 || economy.netCopper < 0 ? 'Quốc khố cần thêm nguồn thu ổn định.' : 'Mở rộng trao đổi hàng hóa và tăng nguồn thu lâu dài.',
      cost: 250, score: scorePolicy(traits.economy, finance, ns.resources.copperCash < 500 || economy.netCopper < 0 ? 22 : 6, goal === 'prosperity' ? 18 : 0, randomize),
    });
  }
  if (ns.resources.copperCash >= 320 && (ns.resources.wood ?? 0) >= 8 && (ns.resources.iron ?? 0) >= 8 && canBuild('smithy') && (ns.resources.iron ?? 0) < 14) {
    options.push({
      id: 'smithy', title: 'Mở rộng lò rèn và sản xuất công cụ',
      reason: 'Kho sắt đang thấp; cần tăng năng lực sản xuất vật tư cho xây dựng và quân đội.',
      cost: 320, score: scorePolicy(traits.economy, finance, 22, goal === 'prosperity' ? 12 : 0, randomize),
    });
  }
  if (ns.resources.copperCash >= 400 && (ns.resources.wood ?? 0) >= 15 && (ns.resources.iron ?? 0) >= 10 && borderThreat && canBuild('fortress')) {
    options.push({
      id: 'fortress', title: 'Củng cố thành lũy biên giới',
      reason: 'Biên giới đang có chiến sự, cần tăng khả năng phòng thủ.',
      cost: 400, score: scorePolicy(traits.military, general, 24, goal === 'security' ? 20 : 0, randomize),
    });
  }
  if (ns.resources.copperCash >= 100 && ns.stability < 72) {
    options.push({
      id: 'relief', title: 'Giảm sưu thuế và cứu tế dân chúng',
      reason: 'Lòng dân và sự ổn định đang suy giảm.',
      cost: 100, score: scorePolicy(traits.benevolence, interior, (72 - ns.stability) * 0.8, goal === 'stability' ? 18 : 0, randomize),
    });
  }
  if (ns.resources.copperCash >= 150 && ns.resources.rice >= 80 && ns.resources.manpower >= 10 && (ns.resources.iron ?? 0) >= 3 && (ns.resources.cloth ?? 0) >= 2) {
    const relativeArmy = ns.army / Math.max(1, owned.length);
    options.push({
      id: 'recruit', title: 'Tuyển thêm quân và bổ sung quân ngũ',
      reason: borderThreat ? 'Cần tăng quân để giữ vững biên cương.' : 'Bổ sung lực lượng dự bị để phòng tình huống bất ngờ.',
      cost: 150, score: scorePolicy(traits.military, general, borderThreat ? 18 : Math.max(0, 18 - relativeArmy), goal === 'security' || goal === 'expansion' ? 12 : 0, randomize),
    });
  }
  const diplomaticTarget = listRelations(state, nation).find((entry) => entry.relation === 'peace');
  if (ns.resources.silver >= 5 && diplomaticTarget) {
    options.push({
      id: 'diplomacy', title: 'Cử sứ thần thăm dò và củng cố bang giao',
      reason: 'Duy trì đối thoại để giảm nguy cơ xung đột và mở rộng ảnh hưởng.',
      cost: 5, score: scorePolicy(traits.politics, envoy, 8, goal === 'influence' ? 20 : 0, randomize),
    });
  }
  return options.sort((a, b) => b.score - a.score);
}

export function getCouncilAdvice(state: GameState, nation: NationId): CouncilAdvice[] {
  const profile = profileFor(state, nation);
  return getPolicyOptions(state, nation, false).slice(0, 3).map((option) => {
    const role: MinisterRole = option.id === 'farm' || option.id === 'granary' || option.id === 'market' || option.id === 'smithy' ? 'finance'
      : option.id === 'fortress' || option.id === 'recruit' ? 'military'
        : option.id === 'relief' ? 'interior' : 'diplomacy';
    return { id: option.id, title: option.title, reason: option.reason, minister: ministerFor(profile, role).name, score: Math.round(option.score) };
  });
}

function buildForNation(state: GameState, nation: NationId, type: BuildingType): boolean {
  const owned = provincesOf(state, nation);
  const candidates = owned
    .filter((provinceId) => !state.provinceConstruction?.[provinceId])
    .sort((a, b) => {
      const score = (provinceId: string) => {
        const province = PROVINCE_BY_ID[provinceId];
        return (province?.isCapital ? 4 : 0)
          + (type === 'farm' && province?.terrain === 'river_delta' ? 3 : 0)
          + (type === 'smithy' && province?.terrain === 'mountains' ? 3 : 0)
          + (type === 'market' && (province?.terrain === 'plains' || province?.terrain === 'river_delta') ? 2 : 0)
          + (type === 'fortress' && province?.neighbors.some((id) => state.provinceOwners[id] !== nation) ? 3 : 0);
      };
      return score(b) - score(a);
    });
  for (const provinceId of candidates) {
    const result = buildProvinceBuildingForNation(state, nation, provinceId, type);
    if (result.success) return true;
  }
  return false;
}

export function enactCouncilPolicy(state: GameState, nation: NationId, policyId: PolicyId): boolean {
  const selected = getPolicyOptions(state, nation).find((option) => option.id === policyId);
  if (!selected) return false;
  const profile = profileFor(state, nation);
  const ns = state.nations[nation];
  const owned = provincesOf(state, nation);
  let enacted = false;

  if (['farm', 'granary', 'market', 'smithy', 'fortress'].includes(selected.id)) {
    enacted = buildForNation(state, nation, selected.id as BuildingType);
  } else if (selected.id === 'relief' && ns.resources.copperCash >= 100) {
    ns.resources.copperCash -= 100;
    ns.stability = Math.min(100, ns.stability + 6 + profile.traits.benevolence * 0.025);
    enacted = true;
  } else if (selected.id === 'recruit') {
    enacted = recruitArmy(state, nation).success;
  } else if (selected.id === 'diplomacy') {
    const target = listRelations(state, nation).find((entry) => entry.relation === 'peace');
    if (target) enacted = improveRelations(state, nation, target.other);
  }

  if (enacted) {
    profile.lastDecision = selected.title;
    state.history.push({
      year: state.currentYear,
      text: `${profile.rulerTitle} ${profile.rulerName} cùng triều thần ${ns.name} quyết định: ${selected.title}. Lý do: ${selected.reason}`,
    });
  }
  return enacted;
}

function enactBestPolicy(state: GameState, nation: NationId): void {
  const best = getPolicyOptions(state, nation)[0];
  if (best) enactCouncilPolicy(state, nation, best.id);
}

interface WarDecision {
  targetProvince?: string;
  fromProvince?: string;
  targetNation?: NationId;
}

function runMilitaryCampaign(state: GameState, nation: NationId, profile: CourtProfile): boolean {
  const owned = provincesOf(state, nation);
  let campaign = state.militaryCampaigns?.[nation];

  if (campaign) {
    const targetOwner = state.provinceOwners[campaign.targetProvinceId];
    if (targetOwner !== campaign.targetNation || !areAtWar(state, nation, campaign.targetNation)
      || state.provinceOwners[campaign.frontProvinceId] !== nation
      || !PROVINCE_BY_ID[campaign.frontProvinceId]?.neighbors.includes(campaign.targetProvinceId)) {
      delete state.militaryCampaigns?.[nation];
      campaign = undefined;
    }
  }

  if (!campaign) {
    const candidates = owned.flatMap((frontId) => (PROVINCE_BY_ID[frontId]?.neighbors ?? [])
      .map((targetId) => ({ frontId, targetId, targetNation: state.provinceOwners[targetId] }))
      .filter((entry): entry is { frontId: string; targetId: string; targetNation: NationId } =>
        Boolean(entry.targetNation && entry.targetNation !== nation && areAtWar(state, nation, entry.targetNation)))
      .map((entry) => {
        const target = PROVINCE_BY_ID[entry.targetId];
        const force = state.provinceArmies[entry.frontId] ?? 0;
        const enemy = state.provinceArmies[entry.targetId] ?? 0;
        const value = (target?.isCapital ? 120 : 0) + (target?.baseTax ?? 0) * 0.1
          + (target?.baseManpower ?? 0) * 0.06 + (target?.fortLevel ?? 0) * 9;
        return { ...entry, score: value + Math.min(20, force - enemy) * 0.4 };
      }))
      .sort((a, b) => b.score - a.score);
    const selected = candidates[0];
    if (!selected) return false;
    campaign = {
      targetNation: selected.targetNation,
      targetProvinceId: selected.targetId,
      frontProvinceId: selected.frontId,
      startedYear: state.currentYear,
      lastActionYear: 0,
      phase: 'mobilizing',
    };
    state.militaryCampaigns ??= {};
    state.militaryCampaigns[nation] = campaign;
    state.history.push({ year: state.currentYear, text: 'Triều đình ' + state.nations[nation].name
      + ' lập chiến dịch tiến công ' + (PROVINCE_BY_ID[selected.targetId]?.name ?? selected.targetId)
      + ', tập trung quân lực theo một hướng chủ công.' });
  }

  if (campaign.lastActionYear === state.currentYear) return true;
  const frontId = campaign.frontProvinceId;
  const targetId = campaign.targetProvinceId;
  const frontForce = state.provinceArmies[frontId] ?? 0;
  const enemyForce = state.provinceArmies[targetId] ?? 0;
  const fort = (PROVINCE_BY_ID[targetId]?.fortLevel ?? 0)
    + (state.provinceBuildings?.[targetId] ?? []).filter((building) => building.type === 'fortress')
      .reduce((sum, building) => sum + building.level, 0);
  const desiredForce = Math.max(14, enemyForce * (1.35 + fort * 0.08) + fort * 5);

  if (frontForce < desiredForce) {
    const donors = owned
      .filter((id) => id !== frontId && !PROVINCE_BY_ID[id]?.isCapital)
      .filter((id) => !PROVINCE_BY_ID[id]?.neighbors.some((neighborId) => {
        const owner = state.provinceOwners[neighborId];
        return owner && owner !== nation && areAtWar(state, nation, owner);
      }))
      .filter((id) => (state.provinceArmies[id] ?? 0) >= 8)
      .filter((id) => findSafeRouteForAi(state, nation, id, frontId))
      .sort((a, b) => (state.provinceArmies[b] ?? 0) - (state.provinceArmies[a] ?? 0));
    const donor = donors[0];
    if (donor) {
      const amount = Math.min((state.provinceArmies[donor] ?? 0) - 3, Math.max(3, Math.min(14, desiredForce - frontForce)));
      if (amount >= 3 && moveArmy(state, nation, donor, frontId, amount).success) {
        campaign.lastActionYear = state.currentYear;
        campaign.phase = 'mobilizing';
        state.history.push({ year: state.currentYear, text: 'Chiến dịch của ' + state.nations[nation].name
          + ' điều ' + amount.toFixed(1) + ' nghìn quân từ ' + (PROVINCE_BY_ID[donor]?.name ?? donor)
          + ' đến tập kết tại ' + (PROVINCE_BY_ID[frontId]?.name ?? frontId) + '.' });
        return true;
      }
    }
    // If no safe reserve can reach this front, abandon it rather than repeatedly draining exposed provinces.
    if (!donors.length) {
      delete state.militaryCampaigns?.[nation];
      state.history.push({ year: state.currentYear, text: 'Chiến dịch của ' + state.nations[nation].name
        + ' bị đình hoãn vì không thể bảo đảm tuyến tiếp vận đến mặt trận.' });
    }
    return true;
  }

  campaign.phase = 'assaulting';
  campaign.lastActionYear = state.currentYear;
  if (campaign.targetNation === state.playerNation) {
    state.pendingBattle = { attacker: nation, defender: campaign.targetNation, provinceId: targetId, fromProvinceId: frontId };
    state.history.push({ year: state.currentYear, text: 'Đạo quân chủ lực ' + state.nations[nation].name
      + ' triển khai chiến dịch đánh vào ' + (PROVINCE_BY_ID[targetId]?.name ?? targetId) + '; triều đình phải tổ chức phòng thủ.' });
    return true;
  }

  const shouldBesiege = !state.provinceSieges?.[targetId] && fort >= 1
    && profile.traits.wisdom + profile.traits.military >= 105;
  if (shouldBesiege) {
    const siege = beginSiege(state, nation, campaign.targetNation, targetId, frontId, Math.min(frontForce * 0.68, Math.max(6, enemyForce * 0.9)));
    if (siege.success) {
      state.history.push({ year: state.currentYear, text: 'Quân chủ lực ' + state.nations[nation].name
        + ' khép vòng vây tại ' + (PROVINCE_BY_ID[targetId]?.name ?? targetId) + ' theo kế hoạch chiến dịch.' });
      return true;
    }
  }
  const captured = resolveBattle(state, nation, campaign.targetNation, targetId, frontId);
  if (captured) {
    delete state.militaryCampaigns?.[nation];
    state.history.push({ year: state.currentYear, text: 'Chiến dịch của ' + state.nations[nation].name
      + ' hoàn thành mục tiêu trước mắt sau khi chiếm được ' + (PROVINCE_BY_ID[targetId]?.name ?? targetId) + '.' });
  } else {
    // Keep the operational plan, but wait until the next annual decision before another assault.
    campaign.phase = 'mobilizing';
  }
  return true;
}

/** Each independent court weighs domestic needs, ministerial advice and strategic risk once per year. */
export function runAiTurn(state: GameState, nation: NationId): void {
  if (state.pendingBattle) return;
  if (nation === state.playerNation) return;
  const ns = state.nations[nation];
  const profile = profileFor(state, nation);
  const owned = provincesOf(state, nation);
  if (owned.length === 0) return;

  // A ruler with very low political judgment, wisdom and decisiveness cannot govern personally.
  // The chief minister/regent's ability temporarily substitutes for the ruler's judgment.
  const rulerAuthority = (profile.traits.politics + profile.traits.wisdom + profile.traits.decisiveness) / 3;
  if (rulerAuthority < 45 && profile.chiefMinister) {
    state.history.push({ year: state.currentYear, text: `${profile.rulerName} thiếu năng lực tự quyết; Tể tướng ${profile.chiefMinister.name} thay mặt triều đình điều hành và định đoạt quốc sự.` });
  }
  // The court makes one domestic decision before considering external threats.
  enactBestPolicy(state, nation);

  // Independent kingdoms also fund a single long-term research project at a time.
  ns.technologies ??= {};
  if (!ns.researchProject) {
    const candidate = TECHNOLOGIES
      .filter((tech) => state.currentYear >= tech.unlockYear)
      .filter((tech) => (ns.technologies?.[tech.id] ?? 0) < tech.maxLevel)
      .filter((tech) => !tech.prerequisites?.some((id) => (ns.technologies?.[id] ?? 0) < 1))
      .sort((a, b) => (a.unlockYear - b.unlockYear) || a.name.localeCompare(b.name))[0];
    if (candidate) {
      const level = ns.technologies[candidate.id] ?? 0;
      const copperCost = 180 + level * 140;
      const riceCost = 25 + level * 15;
      if (ns.resources.copperCash >= copperCost && ns.resources.rice >= riceCost) {
        ns.resources.copperCash -= copperCost;
        ns.resources.rice -= riceCost;
        const monthsTotal = 3 + level * 2 + Math.ceil((candidate.unlockYear - 1428) / 20);
        ns.researchProject = { technologyId: candidate.id, targetLevel: level + 1, monthsTotal, monthsRemaining: monthsTotal, startedYear: state.currentYear, startedMonth: state.currentMonth };
        state.history.push({ year: state.currentYear, text: `Triều đình ${ns.name} cấp kinh phí nghiên cứu “${candidate.name}”.` });
      }
    }
  }

  const strength = computeStrength(state, nation);
  const warTargets: WarDecision[] = [];
  const borderingNations = new Set<NationId>();
  for (const provinceId of owned) {
    const province = PROVINCE_BY_ID[provinceId];
    if (!province) continue;
    for (const neighborId of province.neighbors) {
      const target = PROVINCE_BY_ID[neighborId];
      const owner = state.provinceOwners[neighborId];
      if (!target || !owner || owner === nation) continue;
      borderingNations.add(owner);
      if (!areAtWar(state, nation, owner)) continue;
      const localGarrison = state.provinceArmies[provinceId] ?? 0;
      const enemyGarrison = state.provinceArmies[neighborId] ?? 0;
      const militaryConfidence = profile.traits.military * 0.006 + profile.traits.decisiveness * 0.003;
      if (localGarrison > enemyGarrison * (1.05 + (1 - militaryConfidence) * 0.25)) {
        warTargets.push({ targetProvince: neighborId, fromProvince: provinceId, targetNation: owner });
      }
    }
  }

  // Relieve besieged territory first: attack the enemy's field camp from a neighboring province.
  for (const [besiegedId, siege] of Object.entries(state.provinceSieges ?? {})) {
    if (siege.defender !== nation || state.provinceOwners[besiegedId] !== nation) continue;
    const campId = siege.fromProvinceId;
    const reliefForces = (PROVINCE_BY_ID[campId]?.neighbors ?? [])
      .filter((id) => id !== besiegedId && state.provinceOwners[id] === nation)
      .sort((a, b) => (state.provinceArmies[b] ?? 0) - (state.provinceArmies[a] ?? 0));
    const reliefFrom = reliefForces.find((id) => (state.provinceArmies[id] ?? 0) >= Math.max(4, siege.force * 0.45));
    if (!reliefFrom || !areAtWar(state, nation, siege.attacker)) continue;
    const relieved = resolveBattle(state, nation, siege.attacker, campId, reliefFrom);
    if (relieved) {
      state.provinceArmies[campId] = (state.provinceArmies[campId] ?? 0) + siege.force * 0.7;
      state.nations[nation].army += siege.force * 0.7;
      state.nations[siege.attacker].army = Math.max(0, state.nations[siege.attacker].army - siege.force);
      delete state.provinceSieges![besiegedId];
      state.history.push({ year: state.currentYear, text: 'Quân cứu viện ' + ns.name + ' đánh tan vòng vây tại ' + (PROVINCE_BY_ID[besiegedId]?.name ?? besiegedId) + ', giải cứu thành bị cô lập.' });
    } else {
      state.history.push({ year: state.currentYear, text: 'Đạo quân cứu viện của ' + ns.name + ' bị chặn đánh khi tìm cách phá vòng vây tại ' + (PROVINCE_BY_ID[besiegedId]?.name ?? besiegedId) + '.' });
    }
    return;
  }

  // A court may exploit an enemy already fighting another neighbor, creating an opportunistic second front.
  const coalitionTarget = [...borderingNations]
    .filter((other) => !areAtWar(state, nation, other))
    .filter((other) => listRelations(state, other).some((entry) => entry.relation === 'war' && entry.other !== nation))
    .map((other) => ({ other, power: computeStrength(state, other).power }))
    .filter((entry) => strength.power > entry.power * 0.92)
    .sort((a, b) => a.power - b.power)[0];
  const coordinationChance = Math.max(0.02, Math.min(0.42,
    0.08 + profile.traits.politics * 0.002 + profile.traits.ambition * 0.0015
    - profile.traits.suspicion * 0.001));
  if (coalitionTarget && Math.random() < coordinationChance) {
    const existingEnemy = listRelations(state, coalitionTarget.other).find((entry) => entry.relation === 'war');
    if (existingEnemy && borderingNations.has(existingEnemy.other)) {
      declareWar(state, nation, existingEnemy.other);
      state.history.push({
        year: state.currentYear,
        text: 'Hội đồng cơ mật ' + ns.name + ' nhận thấy đối phương đang sa lầy ở mặt trận khác và quyết định phối hợp gây sức ép từ hướng mới.',
      });
      return;
    }
  }

  // Exhausted or cautious rulers seek peace; ambitious rulers may prolong a costly war.
  if (ns.warExhaustion > 35) {
    const peaceChance = Math.min(0.92, 0.25 + profile.traits.wisdom * 0.004 + profile.traits.politics * 0.002 - profile.traits.ambition * 0.002);
    if (Math.random() < peaceChance) {
      for (const enemy of borderingNations) {
        if (areAtWar(state, nation, enemy)) makePeace(state, nation, enemy);
      }
      ns.warExhaustion = Math.max(0, ns.warExhaustion * 0.55);
      state.history.push({ year: state.currentYear, text: `Triều đình ${ns.name} chủ trương đình chiến vì chiến phí và tổn thất đã quá lớn.` });
      return;
    }
  }

  // Capital defense takes precedence over opportunistic expansion.
  const capitalId = owned.find((id) => PROVINCE_BY_ID[id]?.isCapital);
  if (capitalId) {
    const capitalThreat = (PROVINCE_BY_ID[capitalId]?.neighbors ?? [])
      .filter((id) => {
        const owner = state.provinceOwners[id];
        return owner && owner !== nation && areAtWar(state, nation, owner);
      })
      .reduce((strongest, id) => Math.max(strongest, state.provinceArmies[id] ?? 0), 0);
    const capitalForce = state.provinceArmies[capitalId] ?? 0;
    if (capitalThreat > 0 && capitalForce < capitalThreat * 1.2) {
      const donors = owned
        .filter((id) => id !== capitalId && !PROVINCE_BY_ID[id]?.isCapital)
        .filter((id) => (state.provinceArmies[id] ?? 0) >= 7)
        .filter((id) => findSafeRouteForAi(state, nation, id, capitalId))
        .sort((a, b) => (state.provinceArmies[b] ?? 0) - (state.provinceArmies[a] ?? 0));
      const donor = donors[0];
      if (donor) {
        const reinforcement = Math.min((state.provinceArmies[donor] ?? 0) - 3, Math.max(3, Math.min(10, capitalThreat * 0.35)));
        const moved = moveArmy(state, nation, donor, capitalId, reinforcement);
        if (moved.success) {
          state.history.push({ year: state.currentYear, text: 'Triều đình ' + ns.name + ' điều quân về bảo vệ kinh đô trước nguy cơ bị uy hiếp.' });
          return;
        }
      }
    }
  }

  // Continue a persistent campaign before falling back to isolated border skirmishes.\n  if (runMilitaryCampaign(state, nation, profile)) return;\n\n  if (warTargets.length > 0) {
    const strategicValue = (provinceId: string) => {
      const province = PROVINCE_BY_ID[provinceId];
      if (!province) return 0;
      return (province.isCapital ? 100 : 0)
        + province.baseTax * 0.08
        + province.baseManpower * 0.05
        + province.fortLevel * 8;
    };
    warTargets.sort((a, b) => {
      const aForce = state.provinceArmies[a.fromProvince ?? ''] ?? 0;
      const bForce = state.provinceArmies[b.fromProvince ?? ''] ?? 0;
      const aEnemy = state.provinceArmies[a.targetProvince ?? ''] ?? 0;
      const bEnemy = state.provinceArmies[b.targetProvince ?? ''] ?? 0;
      const aScore = strategicValue(a.targetProvince ?? '') + Math.min(30, aForce - aEnemy) * 0.6;
      const bScore = strategicValue(b.targetProvince ?? '') + Math.min(30, bForce - bEnemy) * 0.6;
      return bScore - aScore;
    });
    const chosen = warTargets[0];

    // Concentrate reserves on the most valuable front before committing to battle.
    // Keep capitals and exposed border garrisons intact; only draw from safe rear provinces.
    if (chosen.fromProvince && chosen.targetProvince) {
      const frontId = chosen.fromProvince;
      const frontForce = state.provinceArmies[frontId] ?? 0;
      const targetForce = state.provinceArmies[chosen.targetProvince] ?? 0;
      const rearDonors = owned
        .filter((id) => id !== frontId && !PROVINCE_BY_ID[id]?.isCapital)
        .filter((id) => !PROVINCE_BY_ID[id]?.neighbors.some((neighborId) => {
          const owner = state.provinceOwners[neighborId];
          return owner && owner !== nation && areAtWar(state, nation, owner);
        }))
        .filter((id) => (state.provinceArmies[id] ?? 0) >= 9)
        .sort((a, b) => (state.provinceArmies[b] ?? 0) - (state.provinceArmies[a] ?? 0));
      const donor = rearDonors.find((id) => findProvinceRoute(state, nation, id, frontId) !== null);
      if (donor && frontForce < Math.max(12, targetForce * 1.35)) {
        const reserve = state.provinceArmies[donor] ?? 0;
        const reinforcement = Math.min(reserve - 3, Math.max(3, Math.min(12, targetForce * 0.45)));
        if (reinforcement >= 3) {
          const moved = moveArmy(state, nation, donor, frontId, reinforcement);
          if (moved.success) {
            state.history.push({ year: state.currentYear, text: 'Bộ chỉ huy ' + ns.name + ' điều viện binh từ ' + (PROVINCE_BY_ID[donor]?.name ?? donor) + ' đến ' + (PROVINCE_BY_ID[frontId]?.name ?? frontId) + ', tập trung binh lực cho hướng tiến công trọng yếu.' });
            return;
          }
        }
      }
    }
    if (chosen.targetNation && chosen.targetProvince && chosen.fromProvince) {
      if (chosen.targetNation === state.playerNation) {
        state.pendingBattle = { attacker: nation, defender: chosen.targetNation, provinceId: chosen.targetProvince, fromProvinceId: chosen.fromProvince };
        state.history.push({ year: state.currentYear, text: `Quân ${state.nations[nation].name} tiến công ${PROVINCE_BY_ID[chosen.targetProvince]?.name ?? chosen.targetProvince}; triều đình phải tổ chức phòng thủ.` });
      } else {
        const targetFort = (state.provinceBuildings?.[chosen.targetProvince] ?? [])
          .filter((building) => building.type === 'fortress')
          .reduce((sum, building) => sum + building.level, 0);
        const localForce = state.provinceArmies[chosen.fromProvince] ?? 0;
        const enemyForce = state.provinceArmies[chosen.targetProvince] ?? 0;
        const shouldBesiege = !state.provinceSieges?.[chosen.targetProvince]
          && localForce >= 8
          && (targetFort + (PROVINCE_BY_ID[chosen.targetProvince]?.fortLevel ?? 0) >= 1 || enemyForce >= localForce * 0.55)
          && (profile.traits.wisdom + profile.traits.military) >= 105;
        if (shouldBesiege) {
          const committed = Math.min(localForce * 0.62, Math.max(5, enemyForce * 0.85));
          const siege = beginSiege(state, nation, chosen.targetNation, chosen.targetProvince, chosen.fromProvince, committed);
          if (siege.success) {
            state.history.push({ year: state.currentYear, text: 'Hội đồng quân cơ ' + ns.name + ' chọn vây hãm ' + (PROVINCE_BY_ID[chosen.targetProvince]?.name ?? chosen.targetProvince) + ' thay vì công thành trực diện.' });
          } else {
            resolveBattle(state, nation, chosen.targetNation, chosen.targetProvince, chosen.fromProvince);
          }
        } else {
          resolveBattle(state, nation, chosen.targetNation, chosen.targetProvince, chosen.fromProvince);
        }
      }
    }
    return;
  }

  // A declaration requires military confidence, ambition and a clear advantage.
  const canConsiderWar = profile.traits.ambition > 58 && profile.traits.military > 55 && profile.traits.suspicion < 88 && ns.stability > 48 && ns.warExhaustion < 25;
  const difficultyMultiplier = state.difficulty === 'hard' ? 1.22 : state.difficulty === 'easy' ? 0.78 : 1;
  if (canConsiderWar && Math.random() < (profile.traits.ambition / 100) * (profile.traits.decisiveness / 100) * (1 - profile.traits.suspicion / 160) * 0.55 * difficultyMultiplier) {
    const target = [...borderingNations]
      .filter((other) => !areAtWar(state, nation, other))
      .map((other) => ({ other, power: computeStrength(state, other).power }))
      .filter((entry) => strength.power > entry.power * (1.45 + profile.traits.wisdom / 200))
      .sort((a, b) => a.power - b.power)[0];
    if (target) {
      declareWar(state, nation, target.other);
      state.history.push({ year: state.currentYear, text: `Hội đồng quân cơ ${ns.name} nhận định thời cơ thuận lợi và đề nghị phát binh.` });
    }
  }
}
