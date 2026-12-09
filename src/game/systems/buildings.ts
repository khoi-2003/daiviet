import { PROVINCE_BY_ID } from '../data/nations';
import { PORTS_BY_PROVINCE, RESOURCES_BY_PROVINCE } from '../data/settlements';
import type { BuildingType, ConstructionProject, GameState, NationId } from '../types';

export const BUILDING_DEFINITIONS: Record<BuildingType, {
  name: string;
  description: string;
  baseCost: number;
  woodCost: number;
  ironCost: number;
  baseMonths: number;
  icon: string;
}> = {
  farm: {
    name: 'Ruộng lúa',
    description: 'Tăng sản lượng lúa tại tỉnh; hiệu quả cao ở đồng bằng và châu thổ.',
    baseCost: 180, woodCost: 8, ironCost: 0, baseMonths: 2, icon: '🌾',
  },
  granary: {
    name: 'Kho lương',
    description: 'Giảm hao hụt quân lương và giúp quân đội tiết kiệm lương thực.',
    baseCost: 160, woodCost: 12, ironCost: 0, baseMonths: 3, icon: '🏚️',
  },
  market: {
    name: 'Chợ',
    description: 'Tăng nguồn thu trao đổi và sản lượng hàng thủ công.',
    baseCost: 250, woodCost: 10, ironCost: 0, baseMonths: 3, icon: '🏮',
  },
  smithy: {
    name: 'Lò rèn',
    description: 'Tăng sản lượng sắt, phục vụ chế tác nông cụ và trang bị.',
    baseCost: 320, woodCost: 8, ironCost: 8, baseMonths: 4, icon: '⚒️',
  },
  mine: {
    name: 'Mỏ khai khoáng',
    description: 'Khai thác quặng tại vùng có tiềm năng khoáng sản; tăng sắt và bạc dự trữ.',
    baseCost: 420, woodCost: 14, ironCost: 6, baseMonths: 6, icon: '⛏️',
  },
  port: {
    name: 'Bến cảng',
    description: 'Mở rộng bến thuyền, tăng thu giao thương và nguồn lợi thủy sản.',
    baseCost: 380, woodCost: 18, ironCost: 4, baseMonths: 5, icon: '⚓',
  },
  river_dock: {
    name: 'Bến thủy nội địa',
    description: 'Lập bến tập kết thuyền, luân chuyển lúa gạo, gỗ và thủy sản theo sông, hồ.',
    baseCost: 260, woodCost: 16, ironCost: 2, baseMonths: 3, icon: '🛶',
  },
  road: {
    name: 'Đường quan lộ',
    description: 'Tu sửa đường bộ, giúp hàng hóa lưu thông nhanh hơn và quân đội cơ động thuận lợi.',
    baseCost: 220, woodCost: 12, ironCost: 2, baseMonths: 3, icon: '🛤️',
  },
  fortress: {
    name: 'Thành lũy',
    description: 'Gia cố phòng thủ tỉnh, tăng lợi thế cho quân đồn trú khi bị công kích.',
    baseCost: 400, woodCost: 15, ironCost: 10, baseMonths: 6, icon: '🏯',
  },
};

export function getBuildingRequirement(provinceId: string, type: BuildingType): string | null {
  const province = PROVINCE_BY_ID[provinceId];
  if (!province) return 'Không tìm thấy tỉnh này.';
  if (type === 'farm' && province.terrain !== 'plains' && province.terrain !== 'river_delta') {
    return 'Ruộng lúa chỉ phù hợp với đồng bằng hoặc châu thổ.';
  }
  if (type === 'market' && !province.isCapital && province.terrain !== 'plains' && province.terrain !== 'river_delta') {
    return 'Chợ lớn cần tỉnh đồng bằng, châu thổ hoặc kinh đô.';
  }
  if (type === 'smithy' && province.terrain !== 'hills' && province.terrain !== 'mountains' && !province.isCapital) {
    return 'Lò rèn cần vùng đồi núi có nguồn quặng hoặc kinh đô.';
  }
  if (type === 'mine' && !(RESOURCES_BY_PROVINCE[provinceId] ?? []).some((deposit) => deposit.kind === 'mineral')) {
    return 'Chỉ có thể mở mỏ tại tỉnh có tiềm năng khoáng sản.';
  }
  if (type === 'port' && province.terrain !== 'coast' && province.terrain !== 'river_delta' && !PORTS_BY_PROVINCE[provinceId]) {
    return 'Bến cảng cần địa hình ven biển, cửa sông hoặc bến giao thương đã được ghi nhận trong bản đồ.';
  }
  if (type === 'road' && province.terrain === 'mountains' && !province.neighbors.some((id) => PROVINCE_BY_ID[id]?.terrain !== 'mountains')) {
    return 'Đường quan lộ cần kết nối được với ít nhất một vùng thấp hơn.';
  }
  if (type === 'river_dock' && province.terrain !== 'river_delta' && province.terrain !== 'coast' && !PORTS_BY_PROVINCE[provinceId]) {
    return 'Bến thủy cần tỉnh ven sông, cửa biển hoặc có điểm bến được ghi nhận.';
  }
  return null;
}

export function getBuildingDuration(type: BuildingType, targetLevel: number): number {
  return BUILDING_DEFINITIONS[type].baseMonths + (targetLevel - 1) * 2;
}

export function buildProvinceBuildingForNation(
  state: GameState,
  nation: NationId,
  provinceId: string,
  type: BuildingType,
): { success: boolean; message: string } {
  if (state.provinceOwners[provinceId] !== nation) {
    return { success: false, message: 'Chỉ có thể xây dựng tại tỉnh thuộc quyền kiểm soát của bạn.' };
  }

  const requirement = getBuildingRequirement(provinceId, type);
  if (requirement) return { success: false, message: requirement };

  state.provinceConstruction ??= {};
  if (state.provinceConstruction[provinceId]) {
    return { success: false, message: 'Tỉnh này đang có một công trình thi công. Hãy chờ hoàn thành.' };
  }

  const buildings = state.provinceBuildings[provinceId] ?? [];
  const existing = buildings.find((building) => building.type === type);
  const currentLevel = existing?.level ?? 0;
  if (currentLevel >= 3) {
    return { success: false, message: 'Công trình này đã đạt cấp tối đa.' };
  }

  const targetLevel = currentLevel + 1;
  const multiplier = targetLevel;
  const definition = BUILDING_DEFINITIONS[type];
  const copperCost = definition.baseCost * multiplier;
  const woodCost = definition.woodCost * multiplier;
  const ironCost = definition.ironCost * multiplier;
  const treasury = state.nations[nation].resources;
  if (treasury.copperCash < copperCost || (treasury.wood ?? 0) < woodCost || (treasury.iron ?? 0) < ironCost) {
    return { success: false, message: `Thiếu vật tư. Cần ${copperCost} đồng, ${woodCost} gỗ và ${ironCost} sắt.` };
  }

  treasury.copperCash -= copperCost;
  treasury.wood = (treasury.wood ?? 0) - woodCost;
  treasury.iron = (treasury.iron ?? 0) - ironCost;
  const monthsTotal = getBuildingDuration(type, targetLevel);
  const project: ConstructionProject = {
    type,
    targetLevel,
    monthsTotal,
    monthsRemaining: monthsTotal,
    startedYear: state.currentYear,
    startedMonth: state.currentMonth,
  };
  state.provinceConstruction[provinceId] = project;
  state.history.push({
    year: state.currentYear,
    text: `Triều đình khởi công ${definition.name} cấp ${targetLevel} tại ${PROVINCE_BY_ID[provinceId].name}; dự kiến ${monthsTotal} tháng.`,
  });
  return { success: true, message: `Đã khởi công ${definition.name} cấp ${targetLevel}. Thời gian thi công: ${monthsTotal} tháng.` };
}

/** Advance all active construction projects by one in-game month. */
export function advanceConstruction(state: GameState): void {
  const projects = state.provinceConstruction;
  if (!projects) return;

  for (const [provinceId, project] of Object.entries(projects)) {
    project.monthsRemaining -= 1;
    if (project.monthsRemaining > 0) continue;

    const buildings = state.provinceBuildings[provinceId] ?? [];
    const existing = buildings.find((building) => building.type === project.type);
    if (existing) existing.level = Math.max(existing.level, project.targetLevel);
    else buildings.push({ type: project.type, level: project.targetLevel });
    state.provinceBuildings[provinceId] = buildings;

    const definition = BUILDING_DEFINITIONS[project.type];
    const provinceName = PROVINCE_BY_ID[provinceId]?.name ?? provinceId;
    state.history.push({
      year: state.currentYear,
      text: `Hoàn thành ${definition.name} cấp ${project.targetLevel} tại ${provinceName}.`,
    });
    delete projects[provinceId];
  }
}

/** Player-facing wrapper; AI uses the same construction rules and costs. */
export function buildProvinceBuilding(
  state: GameState,
  provinceId: string,
  type: BuildingType,
): { success: boolean; message: string } {
  return buildProvinceBuildingForNation(state, state.playerNation, provinceId, type);
}
