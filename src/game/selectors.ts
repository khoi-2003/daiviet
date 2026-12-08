import type { GameState, NationId, Province } from './types';
import { NATIONS, PROVINCES, PROVINCE_BY_ID } from './data/nations';
import type { ProvinceSeed } from './data/nations';
import { computeEconomy } from './systems/economy';
import { listRelations } from './systems/diplomacy';
import { NATION_LABEL, PALETTE, RELATION_LABEL, TERRAIN_LABEL } from './theme';

export interface SelectedProvinceInfo {
  province: Province;
  ownerName: string;
  ownerColor: string;
  terrain: string;
  isPlayerOwned: boolean;
}

export function getProvinceInfo(state: GameState, provinceId: string): SelectedProvinceInfo | undefined {
  const province: ProvinceSeed | undefined = PROVINCE_BY_ID[provinceId];
  if (!province) return undefined;
  const owner = state.provinceOwners[provinceId] as NationId;
  const nationLabel = NATION_LABEL[owner];
  const nationColor = PALETTE.nation[owner];
  return {
    province,
    ownerName: nationLabel,
    ownerColor: `#${nationColor.toString(16).padStart(6, '0')}`,
    terrain: TERRAIN_LABEL[province.terrain] ?? province.terrain,
    isPlayerOwned: owner === state.playerNation,
  };
}

export function hexColor(nation: NationId): string {
  const c = PALETTE.nation[nation];
  return `#${c.toString(16).padStart(6, '0')}`;
}

export { NATIONS, PROVINCES, NATION_LABEL, RELATION_LABEL, TERRAIN_LABEL, computeEconomy, listRelations };
