import { PROVINCE_BY_ID } from '../data/nations';
import { provincesOf, sumResources } from './state';
import type { GameState, NationId } from '../types';

export interface EconomyReport {
  copperIncome: number;
  copperUpkeep: number;
  riceIncome: number;
  riceConsumption: number;
  manpowerGrowth: number;
  netCopper: number;
  netRice: number;
}

const ARMY_UPKEEP_PER_UNIT = 0.6;
const NAVY_UPKEEP_PER_UNIT = 1.0;
const MANPOWER_RECOVERY_RATE = 0.03;

export function computeEconomy(state: GameState, nation: NationId): EconomyReport {
  const provinces = provincesOf(state, nation);
  const base = sumResources(provinces);

  let terrainBonus = 0;
  for (const id of provinces) {
    const p = PROVINCE_BY_ID[id];
    if (!p) continue;
    if (p.terrain === 'river_delta') terrainBonus += 1.5;
    else if (p.terrain === 'coast') terrainBonus += 1;
    else if (p.terrain === 'mountains') terrainBonus -= 0.5;
  }

  const nationState = state.nations[nation];
  const stabilityFactor = 0.6 + nationState.stability / 200;

  const buildings = provinces.flatMap((id) => state.provinceBuildings?.[id] ?? []);
  const levels = (type: string) => buildings
    .filter((building) => building.type === type)
    .reduce((sum, building) => sum + building.level, 0);

  const marketLevels = levels('market');
  const irrigationTech = nation === state.playerNation ? state.technologies?.irrigation ?? 0 : 0;
  const tradeTech = nation === state.playerNation ? state.technologies?.market_routes ?? 0 : 0;
  const granaryTech = nation === state.playerNation ? state.technologies?.granary_network ?? 0 : 0;
  const granaryLevels = levels('granary');
  const copperIncome = Math.max(0, (base.copperCash + terrainBonus * 10 + marketLevels * 25 + tradeTech * 18) * stabilityFactor);
  const copperUpkeep = (nationState.army * ARMY_UPKEEP_PER_UNIT + nationState.navy * NAVY_UPKEEP_PER_UNIT) * 10;
  const riceIncome = (base.rice + levels('farm') * 20 + irrigationTech * 12) * stabilityFactor;
  const riceConsumption = nationState.army * 0.4 * Math.max(0.65, 1 - granaryLevels * 0.05 - granaryTech * 0.03);
  const manpowerGrowth = Math.max(1, base.manpower * MANPOWER_RECOVERY_RATE * stabilityFactor);

  return {
    copperIncome,
    copperUpkeep,
    riceIncome,
    riceConsumption,
    manpowerGrowth,
    netCopper: copperIncome - copperUpkeep,
    netRice: riceIncome - riceConsumption,
  };
}

export function applyMonthlyEconomy(state: GameState, nation: NationId): void {
  const report = computeEconomy(state, nation);
  const ns = state.nations[nation];

  ns.resources.copperCash = Math.max(0, ns.resources.copperCash + report.netCopper);
  ns.resources.rice = Math.max(0, ns.resources.rice + report.netRice);
  ns.resources.manpower += report.manpowerGrowth;

  if (ns.resources.rice <= 0) {
    ns.stability = Math.max(0, ns.stability - 2);
  }
  ns.warExhaustion = Math.max(0, ns.warExhaustion - 0.2);
}
