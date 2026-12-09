import { PROVINCE_BY_ID } from '../data/nations';
import { PORTS_BY_PROVINCE, RESOURCES_BY_PROVINCE } from '../data/settlements';
import { provincesOf } from './state';
import type { GameState, NationId, ProvinceEconomyState } from '../types';

export interface ProvinceEconomyReport {
  provinceId: string;
  taxIncome: number;
  riceProduction: number;
  woodProduction: number;
  ironProduction: number;
  horseProduction: number;
  clothProduction: number;
  fishProduction: number;
  silverProduction: number;
  portTradeIncome: number;
  tradeGoodsIncome: number;
  tradeAccess: number;
  waterwayAccess: number;
  waterTransportIncome: number;
  riceReserve: number;
  riceReserveCapacity: number;
  population: number;
}

export interface EconomyReport {
  copperIncome: number;
  copperUpkeep: number;
  administrationCost: number;
  riceIncome: number;
  riceConsumption: number;
  manpowerGrowth: number;
  woodIncome: number;
  ironIncome: number;
  horseIncome: number;
  clothIncome: number;
  fishIncome: number;
  silverIncome: number;
  portTradeIncome: number;
  tradeGoodsIncome: number;
  waterTransportIncome: number;
  netCopper: number;
  netRice: number;
  provinces: ProvinceEconomyReport[];
}

const ARMY_UPKEEP_PER_UNIT = 0.6;
const NAVY_UPKEEP_PER_UNIT = 1;
const MANPOWER_RECOVERY_RATE = 0.003;

function provinceProfile(state: GameState, provinceId: string): ProvinceEconomyState {
  const province = PROVINCE_BY_ID[provinceId];
  const stored = state.provinceEconomy?.[provinceId];
  if (stored) return stored;
  return {
    population: Math.round((province?.baseManpower ?? 1) * 18 + (province?.baseTax ?? 1) * 35),
    arableLand: Math.round((province?.baseTax ?? 1) + (province?.baseManpower ?? 1) * 0.7),
    fertility: province?.terrain === 'river_delta' ? 88 : province?.terrain === 'plains' ? 76 : 55,
    riceReserve: 0,
  };
}


function tradeDistance(state: GameState, nation: NationId, startId: string, ownedSet: Set<string>): number | null {
  const frontier: Array<{ id: string; distance: number }> = [{ id: startId, distance: 0 }];
  const best = new Map<string, number>([[startId, 0]]);
  while (frontier.length) {
    frontier.sort((a, b) => a.distance - b.distance);
    const current = frontier.shift()!;
    if (current.distance > (best.get(current.id) ?? Infinity)) continue;
    const buildings = state.provinceBuildings?.[current.id] ?? [];
    const marketLevel = buildings.filter((building) => building.type === 'market').reduce((sum, building) => sum + building.level, 0);
    const portLevel = buildings.filter((building) => building.type === 'port').reduce((sum, building) => sum + building.level, 0);
    const hasTradeHub = marketLevel > 0 || portLevel > 0 || Boolean(PORTS_BY_PROVINCE[current.id]);
    if (hasTradeHub) return current.distance;
    for (const neighborId of PROVINCE_BY_ID[current.id]?.neighbors ?? []) {
      if (!ownedSet.has(neighborId)) continue;
      const roadHere = buildings.filter((building) => building.type === 'road').reduce((sum, building) => sum + building.level, 0);
      const roadThere = (state.provinceBuildings?.[neighborId] ?? []).filter((building) => building.type === 'road').reduce((sum, building) => sum + building.level, 0);
      const edgeCost = Math.max(0.45, 1 - Math.min(0.28, roadHere * 0.09) - Math.min(0.28, roadThere * 0.09));
      const nextDistance = current.distance + edgeCost;
      if (nextDistance >= (best.get(neighborId) ?? Infinity)) continue;
      best.set(neighborId, nextDistance);
      frontier.push({ id: neighborId, distance: nextDistance });
    }
  }
  return null;
}

function waterwayDistance(state: GameState, startId: string, ownedSet: Set<string>): number | null {
  const isNavigable = (id: string) => {
    const province = PROVINCE_BY_ID[id];
    return Boolean(province && (
      province.terrain === 'coast' ||
      province.terrain === 'river_delta' ||
      PORTS_BY_PROVINCE[id] ||
      (state.provinceBuildings?.[id] ?? []).some((building) => building.type === 'river_dock' || building.type === 'port')
    ));
  };
  if (!isNavigable(startId)) return null;
  const frontier: Array<{ id: string; distance: number }> = [{ id: startId, distance: 0 }];
  const best = new Map<string, number>([[startId, 0]]);
  while (frontier.length) {
    frontier.sort((a, b) => a.distance - b.distance);
    const current = frontier.shift()!;
    if (current.distance > (best.get(current.id) ?? Infinity)) continue;
    const buildings = state.provinceBuildings?.[current.id] ?? [];
    const dockLevel = buildings.filter((building) => building.type === 'river_dock' || building.type === 'port')
      .reduce((sum, building) => sum + building.level, 0);
    if (dockLevel > 0 || Boolean(PORTS_BY_PROVINCE[current.id])) return current.distance;
    for (const neighborId of PROVINCE_BY_ID[current.id]?.neighbors ?? []) {
      if (!ownedSet.has(neighborId) || !isNavigable(neighborId)) continue;
      const nextDockLevel = (state.provinceBuildings?.[neighborId] ?? [])
        .filter((building) => building.type === 'river_dock' || building.type === 'port')
        .reduce((sum, building) => sum + building.level, 0);
      const edgeCost = Math.max(0.35, 0.8 - Math.min(0.35, (dockLevel + nextDockLevel) * 0.12));
      const nextDistance = current.distance + edgeCost;
      if (nextDistance >= (best.get(neighborId) ?? Infinity)) continue;
      best.set(neighborId, nextDistance);
      frontier.push({ id: neighborId, distance: nextDistance });
    }
  }
  return null;
}

function abundanceFactor(provinceId: string, kind: string): number {
  const deposits = RESOURCES_BY_PROVINCE[provinceId] ?? [];
  const abundance = deposits.filter((deposit) => deposit.kind === kind).reduce((best, deposit) => {
    const value = deposit.abundance === 'high' ? 1.35 : deposit.abundance === 'medium' ? 1.15 : 1.05;
    return Math.max(best, value);
  }, 1);
  return abundance;
}

/** Monthly output is a gameplay model, not a claim of exact 15th-century tax records. */
export function computeEconomy(state: GameState, nation: NationId): EconomyReport {
  const owned = provincesOf(state, nation);
  const ownedSet = new Set(owned);
  const ns = state.nations[nation];
  const stabilityFactor = 0.65 + ns.stability / 285;
  const policies = nation === state.playerNation ? state.ministryPolicies ?? {} : {};
  const taxPolicyFactor = policies.finance === 'land_register' ? 1.05 : 1;
  const worksPolicyFactor = policies.works === 'public_works' ? 1.08 : 1;
  const buildings = owned.flatMap((id) => state.provinceBuildings?.[id] ?? []);
  const levelAt = (provinceId: string, type: string) => (state.provinceBuildings?.[provinceId] ?? [])
    .filter((building) => building.type === type).reduce((sum, building) => sum + building.level, 0);
  const irrigation = nation === state.playerNation ? state.technologies?.irrigation ?? 0 : 0;
  const trade = nation === state.playerNation ? state.technologies?.market_routes ?? 0 : 0;
  const granaryTech = nation === state.playerNation ? state.technologies?.granary_network ?? 0 : 0;
  const financeMinister = ns.court?.ministers.find((minister) => minister.role === 'finance' && !minister.office?.startsWith('Đã '));
  const financeSkill = financeMinister?.skill ?? 55;
  const provinces: ProvinceEconomyReport[] = owned.map((provinceId) => {
    const province = PROVINCE_BY_ID[provinceId];
    if (!province) return { provinceId, taxIncome: 0, riceProduction: 0, woodProduction: 0, ironProduction: 0, horseProduction: 0, clothProduction: 0, fishProduction: 0, silverProduction: 0, portTradeIncome: 0, tradeGoodsIncome: 0, tradeAccess: 0, waterwayAccess: 0, waterTransportIncome: 0, riceReserve: 0, riceReserveCapacity: 0, population: 0 };
    const profile = provinceProfile(state, provinceId);
    const admin = state.provinceAdministration?.[provinceId] ?? { taxRate: 10, order: 65, prosperity: 55, corruption: 20 };
    const farm = levelAt(provinceId, 'farm');
    const market = levelAt(provinceId, 'market');
    const smithy = levelAt(provinceId, 'smithy');
    const mine = levelAt(provinceId, 'mine');
    const port = levelAt(provinceId, 'port');
    const riverDock = levelAt(provinceId, 'river_dock');
    const riceReserve = profile.riceReserve ?? 0;
    const riceReserveCapacity = 30 + profile.population * 0.012 + levelAt(provinceId, 'granary') * 90;
    const orderFactor = 0.45 + admin.order / 180;
    const prosperityFactor = 0.55 + admin.prosperity / 220;
    const integrityFactor = Math.max(0.55, 1 - admin.corruption / 180);
    const taxIncome = province.baseTax * (admin.taxRate / 10) * 7.5 * orderFactor * integrityFactor * stabilityFactor * (0.9 + financeSkill / 500) * taxPolicyFactor;
    const fertilityFactor = profile.fertility / 70;
    const riceProduction = Math.max(0, (profile.arableLand * 0.34 + province.baseTax * 0.8 + farm * 12 + irrigation * 5) * fertilityFactor * prosperityFactor * stabilityFactor / 2.2) * abundanceFactor(provinceId, 'agriculture');
    const woodProduction = (province.terrain === 'mountains' || province.terrain === 'hills' ? 1.8 : province.terrain === 'coast' ? 0.6 : 0.15) * prosperityFactor * worksPolicyFactor * abundanceFactor(provinceId, 'forest');
    const ironProduction = ((province.terrain === 'mountains' ? 0.9 : province.terrain === 'hills' ? 0.45 : 0.05) + smithy * 0.35 + mine * 0.7) * worksPolicyFactor * abundanceFactor(provinceId, 'mineral');
    const mineralDeposit = (RESOURCES_BY_PROVINCE[provinceId] ?? []).some((deposit) => deposit.kind === 'mineral');
    const silverProduction = mineralDeposit ? (0.025 + (abundanceFactor(provinceId, 'mineral') - 1) * 0.22 + mine * 0.075) * prosperityFactor * worksPolicyFactor : 0;
    const horseProduction = province.terrain === 'hills' || province.terrain === 'plains' ? 0.12 * prosperityFactor : 0.02;
    const clothProduction = Math.max(0, profile.population / 5000 * 0.18 + market * 0.3);
    const fishProduction = ((province.terrain === 'coast' || province.terrain === 'river_delta' ? 1.1 : 0.08) + port * 0.25) * prosperityFactor * abundanceFactor(provinceId, 'fisheries');
    const hasPort = Boolean(PORTS_BY_PROVINCE[provinceId]) || port > 0;
    const tradeResource = abundanceFactor(provinceId, 'trade');
    const portTradeIncome = hasPort ? (2.5 + market * 1.5 + port * 5) * prosperityFactor * tradeResource * (1 + trade * 0.04) : 0;
    const distance = tradeDistance(state, nation, provinceId, ownedSet);
    const landTradeAccess = distance === null ? 0 : Math.max(0.15, 1 - distance * 0.18);
    const waterDistance = waterwayDistance(state, provinceId, ownedSet);
    const waterwayAccess = waterDistance === null ? 0 : Math.max(0.2, 1 - waterDistance * 0.2);
    const tradeAccess = Math.max(landTradeAccess, waterwayAccess * 0.92);
    const tradeGoodsIncome = (riceProduction * 0.12 + woodProduction * 0.24 + ironProduction * 0.42 + clothProduction * 0.3 + fishProduction * 0.18) * tradeAccess * (1 + trade * 0.08) * prosperityFactor;
    const waterTransportIncome = (riceProduction * 0.08 + woodProduction * 0.12 + clothProduction * 0.1 + fishProduction * 0.24) * waterwayAccess * (1 + trade * 0.1) * (1 + riverDock * 0.08);
    return { provinceId, taxIncome, riceProduction, woodProduction, ironProduction, horseProduction, clothProduction, fishProduction, silverProduction, portTradeIncome, tradeGoodsIncome, tradeAccess, waterwayAccess, waterTransportIncome, riceReserve, riceReserveCapacity, population: profile.population };
  });
  const sum = (key: keyof ProvinceEconomyReport) => provinces.reduce((total, province) => total + (typeof province[key] === 'number' ? province[key] as number : 0), 0);
  const portTradeIncome = sum('portTradeIncome');
  const tradeGoodsIncome = sum('tradeGoodsIncome');
  const waterTransportIncome = sum('waterTransportIncome');
  const copperIncome = sum('taxIncome') + buildings.filter((b) => b.type === 'market').reduce((total, b) => total + b.level * 9, 0) + trade * 12 + portTradeIncome + tradeGoodsIncome + waterTransportIncome;
  const copperUpkeep = (ns.army * ARMY_UPKEEP_PER_UNIT + ns.navy * NAVY_UPKEEP_PER_UNIT) * 10;
  const administrationCost = owned.length * 1.8;
  const riceIncome = sum('riceProduction');
  const granaryLevels = buildings.filter((building) => building.type === 'granary').reduce((total, building) => total + building.level, 0);
  const riceConsumption = ns.army * 0.4 * Math.max(0.65, 1 - granaryLevels * 0.05 - granaryTech * 0.03) + ns.navy * 0.08;
  const totalPopulation = sum('population');
  const manpowerGrowth = Math.max(0.2, totalPopulation * MANPOWER_RECOVERY_RATE / 100 * stabilityFactor);
  return {
    copperIncome, copperUpkeep, administrationCost, riceIncome, riceConsumption, manpowerGrowth,
    woodIncome: sum('woodProduction'), ironIncome: sum('ironProduction'), horseIncome: sum('horseProduction'),
    clothIncome: sum('clothProduction'), fishIncome: sum('fishProduction'), silverIncome: sum('silverProduction'), portTradeIncome, tradeGoodsIncome, waterTransportIncome,
    netCopper: copperIncome - copperUpkeep - administrationCost,
    netRice: riceIncome - riceConsumption,
    provinces,
  };
}

export function applyMonthlyEconomy(state: GameState, nation: NationId): void {
  const report = computeEconomy(state, nation);
  const ns = state.nations[nation];
  const owned = provincesOf(state, nation);
  const granaryLevels = owned.reduce((sum, id) => sum + (state.provinceBuildings?.[id] ?? [])
    .filter((building) => building.type === 'granary').reduce((level, building) => level + building.level, 0), 0);
  const totalArmyConsumption = ns.army * 0.4 * Math.max(0.65, 1 - granaryLevels * 0.05 - (nation === state.playerNation ? (state.technologies?.granary_network ?? 0) * 0.03 : 0));
  let reserveConsumed = 0;
  for (const provinceId of owned) {
    const profile = state.provinceEconomy?.[provinceId];
    if (!profile) continue;
    const garrison = state.provinceArmies[provinceId] ?? 0;
    const localNeed = garrison * 0.4 * Math.max(0.65, 1 - (state.provinceBuildings?.[provinceId] ?? [])
      .filter((building) => building.type === 'granary').reduce((sum, building) => sum + building.level, 0) * 0.05);
    const used = Math.min(profile.riceReserve ?? 0, localNeed);
    profile.riceReserve = Math.max(0, (profile.riceReserve ?? 0) - used);
    reserveConsumed += used;
  }
  const effectiveRiceConsumption = Math.max(0, totalArmyConsumption + ns.navy * 0.08 - reserveConsumed);
  ns.resources.copperCash = Math.max(0, ns.resources.copperCash + report.netCopper);
  ns.resources.rice = Math.max(0, ns.resources.rice + report.riceIncome - effectiveRiceConsumption);
  ns.resources.manpower += report.manpowerGrowth;
  ns.resources.wood = (ns.resources.wood ?? 35) + report.woodIncome;
  ns.resources.iron = (ns.resources.iron ?? 18) + report.ironIncome;
  ns.resources.horses = (ns.resources.horses ?? 8) + report.horseIncome;
  ns.resources.cloth = (ns.resources.cloth ?? 20) + report.clothIncome;
  ns.resources.fish = (ns.resources.fish ?? 15) + report.fishIncome;
  ns.resources.silver = (ns.resources.silver ?? 0) + report.silverIncome;

  // Move a portion of the national grain stock into provincial depots; it is a transfer, not new production.
  let grainBudget = Math.max(0, ns.resources.rice - 25) * 0.18;
  const grainBudgetInitial = grainBudget;
  const depots = owned.filter((provinceId) => !state.provinceSieges?.[provinceId]).map((provinceId) => {
    const profile = state.provinceEconomy?.[provinceId];
    if (!profile) return null;
    const granary = (state.provinceBuildings?.[provinceId] ?? []).filter((building) => building.type === 'granary')
      .reduce((sum, building) => sum + building.level, 0);
    const capacity = 30 + profile.population * 0.012 + granary * 90;
    const garrison = state.provinceArmies[provinceId] ?? 0;
    const priority = 1 + Math.min(3, garrison / 5) + granary * 1.5;
    return { profile, capacity, priority, room: Math.max(0, capacity - (profile.riceReserve ?? 0)) };
  }).filter((depot): depot is NonNullable<typeof depot> => Boolean(depot && depot.room > 0))
    .sort((a, b) => b.priority - a.priority);
  for (const depot of depots) {
    if (grainBudget <= 0) break;
    const stored = Math.min(depot.room, grainBudget * depot.priority / Math.max(1, depots.length));
    depot.profile.riceReserve = (depot.profile.riceReserve ?? 0) + stored;
    grainBudget -= stored;
  }
  ns.resources.rice = Math.max(0, ns.resources.rice - (grainBudgetInitial - grainBudget));
  for (const key of ['copperCash', 'silver', 'rice', 'manpower', 'prestige', 'wood', 'iron', 'horses', 'cloth', 'fish'] as const) {
    const value = ns.resources[key] ?? 0;
    if (!Number.isFinite(value)) ns.resources[key] = 0;
    else ns.resources[key] = Math.max(0, value);
  }

  const policies = nation === state.playerNation ? state.ministryPolicies ?? {} : {};
  const stabilityPolicy = (policies.rites === 'village_education' ? 0.15 : 0) + (policies.justice === 'strict_law' ? 0.15 : 0);
  ns.stability = Math.min(100, ns.stability + stabilityPolicy);
  ns.warExhaustion = Math.max(0, ns.warExhaustion - 0.2);
}
