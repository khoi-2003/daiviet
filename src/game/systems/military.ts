import { PROVINCE_BY_ID } from '../data/nations';
import { areAtWar, provincesOf, relationKey } from './state';
import type { GameState, NationId } from '../types';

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
  if (!from.neighbors.includes(toProvinceId)) {
    return { success: false, message: 'Hai tỉnh không giáp ranh, không thể điều quân trực tiếp.' };
  }
  if (!Number.isFinite(amount) || amount <= 0 || amount > (state.provinceArmies[fromProvinceId] ?? 0)) {
    return { success: false, message: 'Quân số điều chuyển không hợp lệ hoặc vượt quá quân đồn trú.' };
  }

  state.provinceArmies[fromProvinceId] -= amount;
  state.provinceArmies[toProvinceId] = (state.provinceArmies[toProvinceId] ?? 0) + amount;
  state.history.push({
    year: state.currentYear,
    text: `Điều ${amount} nghìn quân từ ${from.name} đến ${to.name}.`,
  });
  return { success: true, message: `Đã điều ${amount} nghìn quân đến ${to.name}.` };
}

function recalculateArmyTotal(state: GameState, nation: NationId): void {
  state.nations[nation].army = Object.entries(state.provinceArmies)
    .filter(([provinceId]) => state.provinceOwners[provinceId] === nation)
    .reduce((total, [, count]) => total + count, 0);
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

  const defencePower = defendingGarrison * 1.2 + (province.fortLevel + fortressLevel) * 15 + 20;
  const roadLevel = (state.provinceBuildings?.[sourceId] ?? []).filter((building) => building.type === 'road').reduce((sum, building) => sum + building.level, 0);
  const attackPower = attackingGarrison * (1.1 + Math.min(0.12, roadLevel * 0.04)) + 15 + smithyLevels * 2;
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
