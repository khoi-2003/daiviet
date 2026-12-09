import { applyMonthlyEconomy } from './economy';
import { advanceConstruction } from './buildings';
import { tickDiplomacy } from './diplomacy';
import { runAiTurn } from './ai';
import { NATIONS } from '../data/nations';
import type { GameState, NationId } from '../types';
import { runPlayerAdministration, completeRulerActivity, runSocialSimulation } from './governance';
import { tickSieges } from './military';

export interface TickResult {
  monthsAdvanced: number;
}

/**
 * Advance the simulation by one month. AI decisions run once per year
 * (in month 1) to keep the pace readable for the player.
 */
export function advanceMonth(state: GameState): TickResult {
  state.currentMonth += 1;

  for (const nation of NATIONS) {
    applyMonthlyEconomy(state, nation.id);
  }
  tickSieges(state);
  advanceConstruction(state);
  for (const nation of NATIONS) {
    const ns = state.nations[nation.id];
    const project = ns.researchProject;
    if (project) {
      project.monthsRemaining -= 1;
      if (project.monthsRemaining <= 0) {
        ns.technologies ??= {};
        ns.technologies[project.technologyId] = project.targetLevel;
        if (nation.id === state.playerNation) {
          state.technologies ??= {};
          state.technologies[project.technologyId] = project.targetLevel;
        }
        const title = project.technologyId;
        state.history.push({ year: state.currentYear, text: `${ns.name} hoàn thành nghiên cứu ${title}, đạt cấp ${project.targetLevel}.` });
        ns.researchProject = undefined;
      }
    }
  }
  completeRulerActivity(state);
  runSocialSimulation(state);

  if (state.currentMonth > 12) {
    state.currentMonth = 1;
    state.currentYear += 1;
    tickDiplomacy(state);
    for (const nation of NATIONS) {
      runAiTurn(state, nation.id as NationId);
    }
    runPlayerAdministration(state);
  }

  return { monthsAdvanced: 1 };
}

export function advanceYear(state: GameState): TickResult {
  for (let i = 0; i < 12; i++) advanceMonth(state);
  return { monthsAdvanced: 12 };
}
