import { PROVINCE_BY_ID } from '../data/nations';
import { areAtWar, provincesOf } from './state';
import { computeStrength } from './military';
import { declareWar, makePeace } from './military';
import { resolveBattle } from './military';
import type { GameState, NationId } from '../types';

interface Decision {
  targetProvince?: string;
  fromProvince?: string;
  targetNation?: NationId;
  reason: string;
}

/**
 * A simple rule-based AI: each AI nation evaluates the player and its
 * neighbours once a year. Peaceful nations consolidate; aggressive ones
 * may declare war on a weaker neighbour and attack border provinces.
 */
export function runAiTurn(state: GameState, nation: NationId): void {
  const ns = state.nations[nation];
  if (nation === state.playerNation) return;

  const myProvinces = provincesOf(state, nation);
  if (myProvinces.length === 0) return;

  const strength = computeStrength(state, nation);
  const decisions: Decision[] = [];

  // Look for enemy provinces we border and can beat.
  for (const pid of myProvinces) {
    const province = PROVINCE_BY_ID[pid];
    if (!province) continue;
    for (const nid of province.neighbors) {
      const target = PROVINCE_BY_ID[nid];
      if (!target) continue;
      const owner = state.provinceOwners[target.id];
      if (!owner || owner === nation) continue;
      if (!areAtWar(state, nation, owner)) continue;

      const theirStrength = computeStrength(state, owner);
      if (strength.power > theirStrength.power * 1.3) {
        decisions.push({
          targetProvince: target.id,
          fromProvince: pid,
          targetNation: owner,
          reason: `thừa thế đánh ${target.name}`,
        });
      }
    }
  }

  // Consider declaring war on a much weaker bordering nation.
  if (decisions.length === 0 && Math.random() < ns.aiAggression * 0.3) {
    const candidates = new Set<NationId>();
    for (const pid of myProvinces) {
      const province = PROVINCE_BY_ID[pid];
      if (!province) continue;
      for (const nid of province.neighbors) {
        const t = PROVINCE_BY_ID[nid];
        if (!t) continue;
        const owner = state.provinceOwners[t.id];
        if (owner && owner !== nation) candidates.add(owner);
      }
    }
    for (const cand of candidates) {
      const their = computeStrength(state, cand);
      if (strength.power > their.power * 1.8 && !areAtWar(state, nation, cand)) {
        decisions.push({ targetNation: cand, reason: 'dò thấy láng giềng suy yếu' });
      }
    }
  }

  // Peace out if exhausted.
  if (ns.warExhaustion > 40 && Math.random() < 0.5) {
    const enemies = new Set<NationId>();
    for (const pid of myProvinces) {
      const province = PROVINCE_BY_ID[pid];
      if (!province) continue;
      for (const nid of province.neighbors) {
        const t = PROVINCE_BY_ID[nid];
        if (!t) continue;
        const owner = state.provinceOwners[t.id];
        if (owner && owner !== nation && areAtWar(state, nation, owner)) enemies.add(owner);
      }
    }
    for (const enemy of enemies) makePeace(state, nation, enemy);
    ns.warExhaustion *= 0.6;
    return;
  }

  for (const d of decisions) {
    if (d.targetNation && !areAtWar(state, nation, d.targetNation)) {
      declareWar(state, nation, d.targetNation);
      continue;
    }
    if (d.targetProvince && d.targetNation) {
      resolveBattle(state, nation, d.targetNation, d.targetProvince, d.fromProvince);
    }
  }
}
