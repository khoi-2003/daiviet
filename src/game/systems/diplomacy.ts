import { relationKey } from './state';
import type { GameState, NationId, NationRelation } from '../types';

export interface DiplomacyEntry {
  other: NationId;
  relation: NationRelation;
  truceUntilYear?: number;
}

export function listRelations(state: GameState, nation: NationId): DiplomacyEntry[] {
  return Object.entries(state.diplomacy)
    .filter(([key]) => key.split('|').includes(nation))
    .map(([key, value]) => {
      const [a, b] = key.split('|') as [NationId, NationId];
      return { other: a === nation ? b : a, ...value };
    });
}

export function setRelation(state: GameState, a: NationId, b: NationId, relation: NationRelation): void {
  const key = relationKey(a, b);
  const entry = state.diplomacy[key] ?? { relation };
  entry.relation = relation;
  state.diplomacy[key] = entry;
}

export function improveRelations(state: GameState, a: NationId, b: NationId): boolean {
  const key = relationKey(a, b);
  const entry = state.diplomacy[key];
  if (!entry || entry.relation === 'war') return false;
  if (state.nations[a].resources.silver < 5) return false;
  state.nations[a].resources.silver -= 5;
  state.nations[a].resources.prestige += 2;
  state.history.push({
    year: state.currentYear,
    text: `${state.nations[a].name} cử sứ giả sang ${state.nations[b].name} để củng cố hoà hảo.`,
  });
  return true;
}

/** Called once per year: expire truces. */
export function tickDiplomacy(state: GameState): void {
  for (const [key, entry] of Object.entries(state.diplomacy)) {
    if (entry.relation === 'truce' && entry.truceUntilYear !== undefined && state.currentYear > entry.truceUntilYear) {
      state.diplomacy[key] = { relation: 'peace' };
    }
  }
}
