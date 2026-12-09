import type { GameState, NationId } from '../types';
import { capitalOf } from './state';

export interface RecruitmentResult {
  success: boolean;
  message: string;
}

export const ARMY_RECRUITMENT = {
  units: 5,
  copperCash: 150,
  rice: 30,
  manpower: 10,
  iron: 3,
  cloth: 2,
  wood: 0,
};

export const NAVY_RECRUITMENT = {
  units: 2,
  copperCash: 250,
  rice: 20,
  manpower: 8,
  wood: 8,
  iron: 3,
  cloth: 0,
};

function recruit(
  state: GameState,
  nation: NationId,
  kind: 'army' | 'navy',
): RecruitmentResult {
  const costs = kind === 'army' ? ARMY_RECRUITMENT : NAVY_RECRUITMENT;
  const capital = capitalOf(state, nation);
  if (!capital) return { success: false, message: 'Không còn tỉnh để bố trí quân mới.' };
  const resources = state.nations[nation].resources;
  if (resources.copperCash < costs.copperCash || resources.rice < costs.rice || resources.manpower < costs.manpower || (resources.iron ?? 0) < costs.iron || (kind === 'army' && (resources.cloth ?? 0) < costs.cloth) || (kind === 'navy' && (resources.wood ?? 0) < costs.wood)) {
    return { success: false, message: 'Không đủ tiền, lương thực, nhân lực hoặc vật tư để tuyển quân.' };
  }

  resources.copperCash -= costs.copperCash;
  resources.rice -= costs.rice;
  resources.manpower -= costs.manpower;
  resources.iron = (resources.iron ?? 0) - costs.iron;
  if (kind === 'army') resources.cloth = (resources.cloth ?? 0) - costs.cloth;
  if (kind === 'navy') resources.wood = (resources.wood ?? 0) - costs.wood;
  if (kind === 'army') {
    state.nations[nation].army += costs.units;
    state.provinceArmies[capital] = (state.provinceArmies[capital] ?? 0) + costs.units;
  } else state.nations[nation].navy += costs.units;

  const label = kind === 'army' ? '5 nghìn quân bộ' : '2 chiến thuyền';
  state.history.push({
    year: state.currentYear,
    text: `Triều đình tuyển thêm ${label} cho ${state.nations[nation].name}.`,
  });
  return { success: true, message: `Đã tuyển ${label}.` };
}

export function recruitArmy(state: GameState, nation: NationId): RecruitmentResult {
  return recruit(state, nation, 'army');
}

export function recruitNavy(state: GameState, nation: NationId): RecruitmentResult {
  return recruit(state, nation, 'navy');
}
