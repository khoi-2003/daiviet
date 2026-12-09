import type { BuildingType, GameState } from '../types';

export const BUILDING_DEFINITIONS: Record<BuildingType, {
  name: string;
  description: string;
  baseCost: number;
  woodCost: number;
  ironCost: number;
  icon: string;
}> = {
  farm: {
    name: 'Ruộng lúa',
    description: 'Tăng 20 lương thực mỗi tháng',
    baseCost: 180,
    woodCost: 8,
    ironCost: 0,
    icon: '🌾',
  },
  granary: {
    name: 'Kho lương',
    description: 'Giảm 5% lượng lương thực quân đội tiêu thụ',
    baseCost: 160,
    woodCost: 12,
    ironCost: 0,
    icon: '🏚️',
  },
  market: {
    name: 'Chợ',
    description: 'Tăng 25 tiền đồng mỗi tháng',
    baseCost: 250,
    woodCost: 10,
    ironCost: 0,
    icon: '🏮',
  },
  smithy: {
    name: 'Lò rèn',
    description: 'Tăng sức mạnh quân đội khi giao chiến',
    baseCost: 320,
    woodCost: 8,
    ironCost: 8,
    icon: '⚒️',
  },
  fortress: {
    name: 'Thành lũy',
    description: 'Tăng sức phòng thủ tỉnh',
    baseCost: 400,
    woodCost: 15,
    ironCost: 10,
    icon: '🏯',
  },
};

export function buildProvinceBuilding(
  state: GameState,
  provinceId: string,
  type: BuildingType,
): { success: boolean; message: string } {
  if (state.provinceOwners[provinceId] !== state.playerNation) {
    return { success: false, message: 'Chỉ có thể xây dựng tại tỉnh thuộc quyền kiểm soát của bạn.' };
  }

  const definition = BUILDING_DEFINITIONS[type];
  const buildings = state.provinceBuildings[provinceId] ?? [];
  const existing = buildings.find((building) => building.type === type);
  const currentLevel = existing?.level ?? 0;

  if (currentLevel >= 3) {
    return { success: false, message: 'Công trình này đã đạt cấp tối đa.' };
  }

  const cost = definition.baseCost * (currentLevel + 1);
  const treasury = state.nations[state.playerNation].resources;
  const woodCost = definition.woodCost * (currentLevel + 1);
  const ironCost = definition.ironCost * (currentLevel + 1);
  if (treasury.copperCash < cost || (treasury.wood ?? 0) < woodCost || (treasury.iron ?? 0) < ironCost) {
    return { success: false, message: `Thiếu vật tư hoặc tiền. Cần ${cost} đồng, ${woodCost} gỗ và ${ironCost} sắt.` };
  }

  treasury.copperCash -= cost;
  treasury.wood = (treasury.wood ?? 0) - woodCost;
  treasury.iron = (treasury.iron ?? 0) - ironCost;
  if (existing) existing.level += 1;
  else buildings.push({ type, level: 1 });
  state.provinceBuildings[provinceId] = buildings;

  state.history.push({
    year: state.currentYear,
    text: `Triều đình xây ${definition.name} tại ${provinceId}, cấp ${currentLevel + 1}.`,
  });

  return { success: true, message: `Đã xây/nâng cấp ${definition.name} cấp ${currentLevel + 1}.` };
}
