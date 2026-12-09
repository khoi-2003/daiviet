import { PROVINCE_BY_ID } from '../data/nations';
import { areAtWar, provincesOf, relationKey } from './state';
import type { GameState, NationId } from '../types';


export interface ProvinceSupplyReport {
  score: number;
  label: string;
  connected: boolean;
  granaryLevel: number;
  roadLevel: number;
  dockLevel: number;
  riceReserve: number;
  riceCapacity: number;
}

/** Strategic approximation of local supply: ownership links, granaries and transport works. */
export function getProvinceSupplyReadiness(state: GameState, provinceId: string, nation: NationId): ProvinceSupplyReport {
  const province = PROVINCE_BY_ID[provinceId];
  if (!province || state.provinceOwners[provinceId] !== nation) {
    return { score: 30, label: 'Thiếu tiếp tế', connected: false, granaryLevel: 0, roadLevel: 0, dockLevel: 0, riceReserve: 0, riceCapacity: 0 };
  }
  const levels = (id: string, types: string[]) => (state.provinceBuildings?.[id] ?? [])
    .filter((building) => types.includes(building.type))
    .reduce((sum, building) => sum + building.level, 0);
  const granaryLevel = levels(provinceId, ['granary']);
  const economyProfile = state.provinceEconomy?.[provinceId];
  const riceReserve = economyProfile?.riceReserve ?? 0;
  const riceCapacity = 30 + (economyProfile?.population ?? 0) * 0.012 + granaryLevel * 90;
  const roadLevel = levels(provinceId, ['road']);
  const dockLevel = levels(provinceId, ['river_dock', 'port']);
  const isHub = (id: string) => {
    const p = PROVINCE_BY_ID[id];
    return Boolean(p?.isCapital || levels(id, ['granary', 'port', 'river_dock']) > 0);
  };
  const frontier = [{ id: provinceId, distance: 0 }];
  const best = new Map<string, number>([[provinceId, 0]]);
  let routeDistance: number | null = isHub(provinceId) ? 0 : null;
  while (frontier.length) {
    frontier.sort((a, b) => a.distance - b.distance);
    const current = frontier.shift()!;
    if (current.distance > (best.get(current.id) ?? Infinity)) continue;
    if (current.id !== provinceId && isHub(current.id)) {
      routeDistance = current.distance;
      break;
    }
    const here = levels(current.id, ['road', 'river_dock', 'port']);
    for (const nextId of PROVINCE_BY_ID[current.id]?.neighbors ?? []) {
      if (state.provinceOwners[nextId] !== nation) continue;
      const there = levels(nextId, ['road', 'river_dock', 'port']);
      const nextDistance = current.distance + Math.max(0.45, 1 - Math.min(0.5, (here + there) * 0.1));
      if (nextDistance >= (best.get(nextId) ?? Infinity)) continue;
      best.set(nextId, nextDistance);
      frontier.push({ id: nextId, distance: nextDistance });
    }
  }
  const connected = routeDistance !== null;
  const routeBonus = connected ? Math.max(-12, 14 - routeDistance! * 7) : -20;
  const reserveRatio = riceCapacity > 0 ? riceReserve / riceCapacity : 0;
  const score = Math.max(15, Math.min(100, Math.round(38 + granaryLevel * 8 + roadLevel * 7 + dockLevel * 7 + routeBonus + reserveRatio * 32)));
  return {
    score,
    label: score >= 80 ? 'Tiếp tế tốt' : score >= 60 ? 'Đủ tiếp tế' : score >= 40 ? 'Tiếp tế yếu' : 'Thiếu tiếp tế',
    connected,
    granaryLevel,
    roadLevel,
    dockLevel,
    riceReserve,
    riceCapacity,
  };
}

export interface MilitaryStrength {
  army: number;
  navy: number;
  provinces: number;
  power: number;
}

export function computeStrength(state: GameState, nation: NationId): MilitaryStrength {
  const ns = state.nations[nation];
  const provinces = provincesOf(state, nation);
  let fortPower = 0;
  for (const id of provinces) {
    const p = PROVINCE_BY_ID[id];
    if (p) {
      const buildings = state.provinceBuildings?.[id] ?? [];
      const fortress = buildings.filter((building) => building.type === 'fortress').reduce((sum, building) => sum + building.level, 0);
      const smithy = buildings.filter((building) => building.type === 'smithy').reduce((sum, building) => sum + building.level, 0);
      fortPower += p.fortLevel * 2 + fortress * 8 + smithy * 3;
    }
  }
  return {
    army: ns.army,
    navy: ns.navy,
    provinces: provinces.length,
    power: Math.round(ns.army * 2 + ns.navy + fortPower),
  };
}

export function declareWar(state: GameState, attacker: NationId, defender: NationId): void {
  state.diplomacy[relationKey(attacker, defender)] = { relation: 'war' };
  state.history.push({
    year: state.currentYear,
    text: `${state.nations[attacker].name} tuyên chiến với ${state.nations[defender].name}.`,
  });
}

export function makePeace(state: GameState, a: NationId, b: NationId): void {
  state.diplomacy[relationKey(a, b)] = { relation: 'truce', truceUntilYear: state.currentYear + 5 };
  state.history.push({
    year: state.currentYear,
    text: `${state.nations[a].name} và ${state.nations[b].name} ký hoà ước, đình chiến 5 năm.`,
  });
}

export function canAttack(state: GameState, from: NationId, to: NationId): boolean {
  return areAtWar(state, from, to);
}

/** Shortest owned-territory route. Enemy-held provinces sever the land supply corridor. */
export function findProvinceRoute(state: GameState, nation: NationId, fromProvinceId: string, toProvinceId: string): string[] | null {
  if (!PROVINCE_BY_ID[fromProvinceId] || !PROVINCE_BY_ID[toProvinceId]) return null;
  if (state.provinceOwners[fromProvinceId] !== nation || state.provinceOwners[toProvinceId] !== nation) return null;
  const distance = new Map<string, number>([[fromProvinceId, 0]]);
  const previous = new Map<string, string>();
  const pending = new Set<string>([fromProvinceId]);
  while (pending.size) {
    let current: string | null = null;
    for (const id of pending) if (current === null || (distance.get(id) ?? Infinity) < (distance.get(current) ?? Infinity)) current = id;
    if (!current) break;
    pending.delete(current);
    if (current === toProvinceId) break;
    const road = (state.provinceBuildings?.[current] ?? []).filter(b => b.type === 'road').reduce((s,b)=>s+b.level,0);
    const water = (state.provinceBuildings?.[current] ?? []).filter(b => b.type === 'port' || b.type === 'river_dock').reduce((s,b)=>s+b.level,0);
    for (const next of PROVINCE_BY_ID[current]?.neighbors ?? []) {
      if (state.provinceOwners[next] !== nation) continue;
      const nextRoad = (state.provinceBuildings?.[next] ?? []).filter(b => b.type === 'road').reduce((s,b)=>s+b.level,0);
      const nextWater = (state.provinceBuildings?.[next] ?? []).filter(b => b.type === 'port' || b.type === 'river_dock').reduce((s,b)=>s+b.level,0);
      const terrainCost = PROVINCE_BY_ID[next]?.terrain === 'mountains' ? 1.45 : PROVINCE_BY_ID[next]?.terrain === 'hills' ? 1.18 : 1;
      const infrastructureDiscount = Math.min(0.45, (road + nextRoad) * 0.07 + (water + nextWater) * 0.045);
      const candidate = (distance.get(current) ?? 0) + Math.max(0.5, terrainCost - infrastructureDiscount);
      if (candidate >= (distance.get(next) ?? Infinity)) continue;
      distance.set(next, candidate);
      previous.set(next, current);
      pending.add(next);
    }
  }
  if (!distance.has(toProvinceId)) return null;
  const route = [toProvinceId];
  let cursor = toProvinceId;
  while (cursor !== fromProvinceId) {
    const parent = previous.get(cursor);
    if (!parent) return null;
    route.unshift(parent);
    cursor = parent;
  }
  return route;
}

export interface ArmyMovementResult {
  success: boolean;
  message: string;
}

export function moveArmy(
  state: GameState,
  nation: NationId,
  fromProvinceId: string,
  toProvinceId: string,
  amount: number,
): ArmyMovementResult {
  const from = PROVINCE_BY_ID[fromProvinceId];
  const to = PROVINCE_BY_ID[toProvinceId];
  if (!from || !to || state.provinceOwners[fromProvinceId] !== nation || state.provinceOwners[toProvinceId] !== nation) {
    return { success: false, message: 'Chỉ được điều quân giữa các tỉnh thuộc quyền kiểm soát.' };
  }
  const route = findProvinceRoute(state, nation, fromProvinceId, toProvinceId);
  if (!route || route.length < 2) {
    return { success: false, message: 'Không có tuyến hành quân an toàn: đường đi đã bị đối phương chiếm hoặc bị chia cắt.' };
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > (state.provinceArmies[fromProvinceId] ?? 0)) {
    return { success: false, message: 'Quân số điều chuyển không hợp lệ hoặc vượt quá quân đồn trú.' };
  }

  const routeDistance = route.slice(1).reduce((total, id) => total + (PROVINCE_BY_ID[id]?.terrain === 'mountains' ? 1.45 : PROVINCE_BY_ID[id]?.terrain === 'hills' ? 1.18 : 1), 0);
  const travelCost = amount * (0.08 + routeDistance * 0.035);
  const sourceProfile = state.provinceEconomy?.[fromProvinceId];
  const localGrain = Math.min(sourceProfile?.riceReserve ?? 0, travelCost);
  const treasuryGrain = travelCost - localGrain;
  if ((state.nations[nation].resources.rice ?? 0) < treasuryGrain) {
    return { success: false, message: `Không đủ quân lương cho chuyến điều quân (cần thêm ${treasuryGrain.toFixed(1)} thạch gạo).` };
  }
  if (sourceProfile) sourceProfile.riceReserve = Math.max(0, sourceProfile.riceReserve - localGrain);
  state.nations[nation].resources.rice -= treasuryGrain;
  state.provinceArmies[fromProvinceId] -= amount;
  state.provinceArmies[toProvinceId] = (state.provinceArmies[toProvinceId] ?? 0) + amount;
  state.history.push({
    year: state.currentYear,
    text: `Điều ${amount} nghìn quân từ ${from.name} đến ${to.name} qua ${route.length - 1} chặng; tiêu hao ${travelCost.toFixed(1)} thạch quân lương.`,
  });
  return { success: true, message: `Đã điều ${amount} nghìn quân đến ${to.name} qua ${route.length - 1} chặng; quân lương tiêu hao ${travelCost.toFixed(1)} thạch.` };
}


export interface SiegeActionResult { success: boolean; message: string; }

/** Commit troops to a prolonged blockade instead of immediately storming the settlement. */
export function beginSiege(state: GameState, attacker: NationId, defender: NationId, provinceId: string, fromProvinceId: string, force: number): SiegeActionResult {
  const target = PROVINCE_BY_ID[provinceId];
  if (!target || state.provinceOwners[provinceId] !== defender || attacker === defender || !areAtWar(state, attacker, defender)) {
    return { success: false, message: 'Không thể vây một tỉnh không thuộc đối phương đang giao chiến.' };
  }
  if (!target.neighbors.includes(fromProvinceId) || state.provinceOwners[fromProvinceId] !== attacker) {
    return { success: false, message: 'Quân vây thành phải xuất phát từ một tỉnh ta giáp ranh.' };
  }
  if (state.provinceSieges?.[provinceId]) return { success: false, message: 'Tỉnh này đã bị vây.' };
  const available = state.provinceArmies[fromProvinceId] ?? 0;
  if (!Number.isFinite(force) || force < 1 || force > available) return { success: false, message: 'Quân số vây thành không hợp lệ hoặc vượt quá quân đồn trú.' };
  state.provinceArmies[fromProvinceId] = available - force;
  state.provinceSieges ??= {};
  state.provinceSieges[provinceId] = { attacker, defender, fromProvinceId, force, months: 0, progress: 0 };
  state.history.push({ year: state.currentYear, text: 'Quân ' + state.nations[attacker].name + ' bắt đầu vây hãm ' + target.name + ', cắt đường tiếp tế của thành.' });
  return { success: true, message: 'Đã lập vòng vây ' + target.name + ' với ' + force.toFixed(1) + ' nghìn quân.' };
}

/** Lift a blockade and return the field force to its source province when possible. */
export function liftSiege(state: GameState, provinceId: string, nation: NationId): SiegeActionResult {
  const siege = state.provinceSieges?.[provinceId];
  if (!siege || siege.attacker !== nation) return { success: false, message: 'Không có cuộc vây thành của quân ta tại đây.' };
  const returnId = state.provinceOwners[siege.fromProvinceId] === nation
    ? siege.fromProvinceId
    : (PROVINCE_BY_ID[provinceId]?.neighbors ?? []).find(id => state.provinceOwners[id] === nation);
  if (returnId) state.provinceArmies[returnId] = (state.provinceArmies[returnId] ?? 0) + siege.force;
  else state.nations[nation].army = Math.max(0, state.nations[nation].army - siege.force);
  delete state.provinceSieges![provinceId];
  state.history.push({ year: state.currentYear, text: 'Quân ' + state.nations[nation].name + ' giải vây ' + (PROVINCE_BY_ID[provinceId]?.name ?? provinceId) + '.' });
  return { success: true, message: returnId ? 'Đã giải vây và đưa quân về ' + PROVINCE_BY_ID[returnId].name + '.' : 'Đã giải vây; lực lượng không còn đường rút an toàn.' };
}

/** Monthly siege attrition, food pressure and capitulation. Called once per game month. */
export function tickSieges(state: GameState): void {
  for (const [provinceId, siege] of Object.entries(state.provinceSieges ?? {})) {
    if (state.provinceOwners[provinceId] !== siege.defender || state.provinceOwners[siege.fromProvinceId] !== siege.attacker) {
      liftSiege(state, provinceId, siege.attacker);
      continue;
    }
    const attacker = state.nations[siege.attacker];
    const defender = state.nations[siege.defender];
    const target = PROVINCE_BY_ID[provinceId];
    if (!target || siege.force <= 0) {
      delete state.provinceSieges![provinceId];
      continue;
    }
    siege.months += 1;
    const rationNeed = siege.force * 0.3;
    const supplied = (attacker.resources.rice ?? 0) >= rationNeed;
    if (supplied) attacker.resources.rice -= rationNeed;
    else {
      const losses = Math.min(siege.force, Math.max(0.2, siege.force * 0.035));
      siege.force -= losses;
      attacker.army = Math.max(0, attacker.army - losses);
    }

    const reserve = state.provinceEconomy?.[provinceId]?.riceReserve ?? 0;
    const defenders = state.provinceArmies[provinceId] ?? 0;
    const fortress = (state.provinceBuildings?.[provinceId] ?? []).filter(b => b.type === 'fortress').reduce((sum,b)=>sum+b.level,0);
    const defence = Math.max(8, defenders * 1.35 + (target.fortLevel + fortress) * 9 + 8);
    const pressure = Math.max(2, Math.min(24, siege.force / defence * 18));
    siege.progress = Math.min(100, siege.progress + pressure * (supplied ? 1 : 0.45) * (reserve <= 0 ? 1.55 : 0.62));

    if (reserve <= 0 && defenders > 0) {
      const losses = Math.min(defenders, Math.max(0.1, defenders * 0.035));
      state.provinceArmies[provinceId] = defenders - losses;
      defender.army = Math.max(0, defender.army - losses);
    }

    if (siege.progress >= 100 || ((state.provinceArmies[provinceId] ?? 0) <= 0 && reserve <= 0 && siege.months >= 2)) {
      state.provinceOwners[provinceId] = siege.attacker;
      state.provinceArmies[provinceId] = siege.force;
      delete state.provinceSieges![provinceId];
      defender.stability = Math.max(0, defender.stability - 8);
      attacker.resources.prestige += 4;
      attacker.army = Object.entries(state.provinceArmies).filter(([id]) => state.provinceOwners[id] === siege.attacker).reduce((sum,[,count])=>sum+count,0);
      defender.army = Object.entries(state.provinceArmies).filter(([id]) => state.provinceOwners[id] === siege.defender).reduce((sum,[,count])=>sum+count,0);
      state.history.push({ year: state.currentYear, text: target.name + ' đầu hàng sau ' + siege.months + ' tháng bị vây; quân ' + attacker.name + ' tiếp quản thành.' });
    }
  }
}

function recalculateArmyTotal(state: GameState, nation: NationId): void {
  const garrisons = Object.entries(state.provinceArmies)
    .filter(([provinceId]) => state.provinceOwners[provinceId] === nation)
    .reduce((total, [, count]) => total + count, 0);
  const besiegingForces = Object.values(state.provinceSieges ?? {})
    .filter((siege) => siege.attacker === nation)
    .reduce((total, siege) => total + siege.force, 0);
  state.nations[nation].army = garrisons + besiegingForces;
}

/** Resolve a battle at an enemy province using the attacking border province's local garrison. */
export function resolveBattle(
  state: GameState,
  attacker: NationId,
  defender: NationId,
  provinceId: string,
  fromProvinceId?: string,
): boolean {
  const province = PROVINCE_BY_ID[provinceId];
  if (!province || attacker === defender || state.provinceOwners[provinceId] !== defender) return false;
  if (!areAtWar(state, attacker, defender)) return false;

  const sourceId = fromProvinceId ?? province.neighbors
    .filter((id) => state.provinceOwners[id] === attacker)
    .sort((a, b) => (state.provinceArmies[b] ?? 0) - (state.provinceArmies[a] ?? 0))[0];
  if (!sourceId || !province.neighbors.includes(sourceId) || state.provinceOwners[sourceId] !== attacker) return false;

  const attackingGarrison = state.provinceArmies[sourceId] ?? 0;
  const defendingGarrison = state.provinceArmies[provinceId] ?? 0;
  if (attackingGarrison <= 0) return false;

  const atk = state.nations[attacker];
  const def = state.nations[defender];
  const fortressLevel = (state.provinceBuildings?.[provinceId] ?? [])
    .filter((building) => building.type === 'fortress')
    .reduce((sum, building) => sum + building.level, 0);
  const smithyLevels = provincesOf(state, attacker).reduce((sum, id) =>
    sum + (state.provinceBuildings?.[id] ?? [])
      .filter((building) => building.type === 'smithy')
      .reduce((levelSum, building) => levelSum + building.level, 0), 0);

  const attackerSupply = getProvinceSupplyReadiness(state, sourceId, attacker).score / 100;
  const defenderSupply = getProvinceSupplyReadiness(state, provinceId, defender).score / 100;
  const defencePower = defendingGarrison * (1.2 * (0.82 + defenderSupply * 0.36)) + (province.fortLevel + fortressLevel) * 15 + 20;
  const roadLevel = (state.provinceBuildings?.[sourceId] ?? []).filter((building) => building.type === 'road').reduce((sum, building) => sum + building.level, 0);
  const attackPower = attackingGarrison * (1.1 + Math.min(0.12, roadLevel * 0.04)) * (0.78 + attackerSupply * 0.44) + 15 + smithyLevels * 2;
  const attackerLosses = defendingGarrison > 0
    ? Math.min(attackingGarrison, Math.max(1, Math.round(defendingGarrison * 0.12)))
    : 0;
  const defenderLosses = Math.min(defendingGarrison, Math.round(attackingGarrison * 0.1));

  state.provinceArmies[sourceId] = attackingGarrison - attackerLosses;
  state.provinceArmies[provinceId] = defendingGarrison - defenderLosses;

  if (attackPower > defencePower) {
    const survivors = Math.max(0, state.provinceArmies[sourceId]);
    state.provinceArmies[sourceId] = 0;
    state.provinceOwners[provinceId] = attacker;
    state.provinceArmies[provinceId] = survivors;
    atk.warExhaustion += 2;
    def.warExhaustion += 3;
    def.stability = Math.max(0, def.stability - 5);
    atk.resources.prestige += 5;
    state.history.push({
      year: state.currentYear,
      text: `${province.name} rơi vào tay ${atk.name}; quân chiến thắng tiến vào trấn giữ.`,
    });
    recalculateArmyTotal(state, attacker);
    recalculateArmyTotal(state, defender);
    return true;
  }

  def.resources.prestige += 3;
  state.history.push({
    year: state.currentYear,
    text: `Quân ${def.name} đẩy lùi cuộc tấn công vào ${province.name}.`,
  });
  recalculateArmyTotal(state, attacker);
  recalculateArmyTotal(state, defender);
  return false;
}
