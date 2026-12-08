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
    if (p) fortPower += p.fortLevel * 2;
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

/** Resolve an attack on a province. Returns true if the attacker captured it. */
export function resolveBattle(
  state: GameState,
  attacker: NationId,
  defender: NationId,
  provinceId: string
): boolean {
  const province = PROVINCE_BY_ID[provinceId];
  if (!province || state.provinceOwners[provinceId] !== defender) return false;

  const atk = state.nations[attacker];
  const def = state.nations[defender];

  const defencePower = def.army * 1.2 + province.fortLevel * 15 + 20;
  const attackPower = atk.army * 1.1 + 15;

  atk.army = Math.max(5, Math.round(atk.army - def.army * 0.12));
  def.army = Math.max(5, Math.round(def.army - atk.army * 0.1));

  if (attackPower > defencePower) {
    state.provinceOwners[provinceId] = attacker;
    atk.warExhaustion += 2;
    def.warExhaustion += 3;
    def.stability = Math.max(0, def.stability - 5);
    atk.resources.prestige += 5;
    state.history.push({
      year: state.currentYear,
      text: `${province.name} rơi vào tay ${atk.name}.`,
    });
    return true;
  }

  def.resources.prestige += 3;
  state.history.push({
    year: state.currentYear,
    text: `Quân ${def.name} đẩy lùi cuộc tấn công vào ${province.name}.`,
  });
  return false;
}
