import { NATIONS, PROVINCES, START_YEAR, CAPITAL_PROVINCE } from '../data/nations';
import type { DiplomaticState, GameState, NationId, NationState, ResourceState } from '../types';

export const SAVE_KEY = 'daiviet1428:saves';
export const GAME_STATE_VERSION = 4;

const OTHER_NATIONS: NationId[] = ['daiviet', 'minh', 'lanxang', 'khmer', 'champa'];

function buildNationState(id: NationId): NationState {
  const def = NATIONS.find((n) => n.id === id)!;
  return {
    id,
    name: def.name,
    colorKey: def.colorKey,
    resources: {
      copperCash: def.base.copperCash,
      silver: def.base.silver,
      rice: def.base.rice,
      manpower: def.base.manpower,
      prestige: def.base.prestige,
    },
    army: def.base.army,
    navy: def.base.navy,
    stability: def.base.stability,
    warExhaustion: 0,
    aiAggression: def.aiAggression,
  };
}

export function createNewGame(playerNation: NationId): GameState {
  const nations = {} as Record<NationId, NationState>;
  for (const id of OTHER_NATIONS) nations[id] = buildNationState(id);

  const provinceOwners: Record<string, NationId> = {};
  for (const p of PROVINCES) provinceOwners[p.id] = p.owner;

  const provinceArmies: Record<string, number> = Object.fromEntries(PROVINCES.map((province) => [province.id, 0]));
  for (const nationId of OTHER_NATIONS) {
    const owned = PROVINCES.filter((province) => province.owner === nationId);
    if (owned.length === 0) continue;
    const configuredCapital = CAPITAL_PROVINCE[nationId];
    const capitalId = owned.some((province) => province.id === configuredCapital) ? configuredCapital : owned[0].id;
    const totalArmy = nations[nationId].army;
    if (owned.length === 1) {
      provinceArmies[owned[0].id] = totalArmy;
      continue;
    }
    const capitalShare = Math.round(totalArmy * 0.6 * 10) / 10;
    provinceArmies[capitalId] = capitalShare;
    const otherProvinces = owned.filter((province) => province.id !== capitalId);
    let remaining = totalArmy - capitalShare;
    otherProvinces.forEach((province, index) => {
      const share = index === otherProvinces.length - 1
        ? remaining
        : Math.round((remaining / (otherProvinces.length - index)) * 10) / 10;
      provinceArmies[province.id] = share;
      remaining -= share;
    });
  }

  const diplomacy: Record<string, DiplomaticState> = {};
  for (let i = 0; i < OTHER_NATIONS.length; i++) {
    for (let j = i + 1; j < OTHER_NATIONS.length; j++) {
      const a = OTHER_NATIONS[i];
      const b = OTHER_NATIONS[j];
      diplomacy[`${a}|${b}`] = {
        relation: a === 'daiviet' && b === 'minh' ? 'truce' : 'peace',
        truceUntilYear: a === 'daiviet' && b === 'minh' ? START_YEAR + 5 : undefined,
      };
    }
  }

  return {
    version: GAME_STATE_VERSION,
    savedAt: Date.now(),
    currentYear: START_YEAR,
    currentMonth: 1,
    playerNation,
    nations,
    provinceOwners,
    provinceArmies,
    provinceBuildings: Object.fromEntries(PROVINCES.map((province) => [province.id, []])),
    diplomacy,
    history: [
      {
        year: START_YEAR,
        text: `Lê Lợi lên ngôi, khai quốc Đại Việt. Người chơi cai trị ${NATIONS.find((n) => n.id === playerNation)!.name}.`,
      },
    ],
  };
}

export function relationKey(a: NationId, b: NationId): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function areAtWar(state: GameState, a: NationId, b: NationId): boolean {
  return state.diplomacy[relationKey(a, b)]?.relation === 'war';
}

export function provincesOf(state: GameState, nation: NationId): string[] {
  return Object.entries(state.provinceOwners)
    .filter(([, owner]) => owner === nation)
    .map(([id]) => id);
}

export function capitalOf(state: GameState, nation: NationId): string | undefined {
  const owned = provincesOf(state, nation);
  return owned.includes(CAPITAL_PROVINCE[nation]) ? CAPITAL_PROVINCE[nation] : owned[0];
}

export function sumResources(provinces: string[]): ResourceState {
  let copperCash = 0;
  let rice = 0;
  let manpower = 0;
  for (const id of provinces) {
    const p = PROVINCES.find((pr) => pr.id === id);
    if (!p) continue;
    copperCash += p.baseTax * 10;
    rice += p.baseTax + p.baseManpower;
    manpower += p.baseManpower;
  }
  return { copperCash, silver: 0, rice, manpower, prestige: 0 };
}
