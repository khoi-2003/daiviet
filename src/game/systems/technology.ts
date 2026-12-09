import type { GameState, NationId } from '../types';

export type MinistryTrack = 'personnel' | 'finance' | 'rites' | 'military' | 'justice' | 'works';

export interface TechnologyDefinition {
  id: string;
  ministry: MinistryTrack;
  ministryName: string;
  name: string;
  description: string;
  maxLevel: number;
  prerequisites?: string[];
  unlockYear: number;
  phase: string;
}

export const TECHNOLOGIES: TechnologyDefinition[] = [
  { id: 'merit_office', ministry: 'personnel', ministryName: 'Lại bộ', name: 'Sổ bộ quan lại', description: 'Nâng năng lực bổ nhiệm, điều phối quan lại và tăng nhẹ năng lực chỉ huy của tướng.', maxLevel: 3, unlockYear: 1428, phase: 'Khôi phục triều chính' },
  { id: 'military_exam', ministry: 'personnel', ministryName: 'Lại bộ', name: 'Khảo tuyển võ quan', description: 'Chọn võ quan có năng lực tốt hơn; tăng sức chỉ huy tối đa.', maxLevel: 3, prerequisites: ['merit_office'], unlockYear: 1433, phase: 'Củng cố triều đình' },
  { id: 'irrigation', ministry: 'finance', ministryName: 'Hộ bộ', name: 'Thủy lợi và đê điều', description: 'Tăng hiệu quả nông nghiệp, giảm thiệt hại do lũ và hạn.', maxLevel: 3, unlockYear: 1428, phase: 'Khôi phục triều chính' },
  { id: 'granary_network', ministry: 'finance', ministryName: 'Hộ bộ', name: 'Mạng lưới kho lương', description: 'Cải thiện dự trữ lương thực và khả năng tiếp tế quân đội.', maxLevel: 3, prerequisites: ['irrigation'], unlockYear: 1433, phase: 'Củng cố triều đình' },
  { id: 'market_routes', ministry: 'finance', ministryName: 'Hộ bộ', name: 'Thương lộ và chợ phiên', description: 'Tăng thu nhập từ trao đổi nông sản, thủ công và các tuyến thương mại.', maxLevel: 3, prerequisites: ['granary_network'], unlockYear: 1460, phase: 'Cải cách triều chính' },
  { id: 'military_rites', ministry: 'rites', ministryName: 'Lễ bộ', name: 'Quân lễ và hiệu lệnh', description: 'Chuẩn hóa cờ hiệu, trống lệnh, tăng sĩ khí và khả năng phối hợp.', maxLevel: 3, unlockYear: 1428, phase: 'Khôi phục triều chính' },
  { id: 'military_academy', ministry: 'rites', ministryName: 'Lễ bộ', name: 'Giảng võ đường', description: 'Đào luyện sĩ quan, tăng kinh nghiệm và hiệu quả chiến thuật.', maxLevel: 3, prerequisites: ['military_rites'], unlockYear: 1460, phase: 'Cải cách triều chính' },
  { id: 'formation_drill', ministry: 'military', ministryName: 'Binh bộ', name: 'Luyện trận bộ binh', description: 'Tăng sức chống chịu của bộ binh và khả năng giữ trận.', maxLevel: 3, unlockYear: 1428, phase: 'Khôi phục triều chính' },
  { id: 'cavalry_signal', ministry: 'military', ministryName: 'Binh bộ', name: 'Hiệu lệnh kỵ đội', description: 'Cải thiện cơ động, xung phong và khả năng điều quân của tướng.', maxLevel: 3, prerequisites: ['formation_drill'], unlockYear: 1433, phase: 'Củng cố triều đình' },
  { id: 'field_traps', ministry: 'justice', ministryName: 'Hình bộ', name: 'Phép phòng bị và cạm bẫy', description: 'Tổ chức quân pháp, tuần phòng và bẫy chiến trường có kiểm soát.', maxLevel: 3, unlockYear: 1433, phase: 'Củng cố triều đình' },
  { id: 'military_discipline', ministry: 'justice', ministryName: 'Hình bộ', name: 'Quân pháp nghiêm minh', description: 'Giảm đào ngũ, hạn chế tướng tự ý trái lệnh và giữ ổn định quân ngũ.', maxLevel: 3, prerequisites: ['field_traps'], unlockYear: 1466, phase: 'Hoàn thiện quan chế' },
  { id: 'field_fortification', ministry: 'works', ministryName: 'Công bộ', name: 'Lũy đất và công sự dã chiến', description: 'Cho phép đắp lũy tạm, tăng phòng thủ khi cố thủ.', maxLevel: 3, unlockYear: 1428, phase: 'Khôi phục triều chính' },
  { id: 'siege_engineering', ministry: 'works', ministryName: 'Công bộ', name: 'Công thành và khí giới', description: 'Mở khóa công cụ phá cổng, gia cố cầu đường và công trình quân sự.', maxLevel: 3, prerequisites: ['field_fortification'], unlockYear: 1466, phase: 'Hoàn thiện quan chế' },
];

export const MINISTRY_INFO: Record<MinistryTrack, { name: string; focus: string; icon: string }> = {
  personnel: { name: 'Lại bộ', focus: 'Quan chế, tuyển bổ và năng lực tướng lĩnh', icon: '📜' },
  finance: { name: 'Hộ bộ', focus: 'Ruộng đất, thuế khóa, thủy lợi và kho lương', icon: '🌾' },
  rites: { name: 'Lễ bộ', focus: 'Giáo hóa, khoa cử, nghi lễ và hiệu lệnh', icon: '🏮' },
  military: { name: 'Binh bộ', focus: 'Binh chế, huấn luyện và điều động quân đội', icon: '⚔️' },
  justice: { name: 'Hình bộ', focus: 'Pháp độ, quân pháp và giữ gìn trật tự', icon: '⚖️' },
  works: { name: 'Công bộ', focus: 'Đê điều, đường sá, thành lũy và kỹ nghệ', icon: '🏯' },
};

export interface MinistryPolicy {
  id: string;
  ministry: MinistryTrack;
  name: string;
  description: string;
  effect: string;
}

export const MINISTRY_POLICIES: MinistryPolicy[] = [
  { id: 'merit_selection', ministry: 'personnel', name: 'Trọng dụng người tài', description: 'Ưu tiên bổ nhiệm theo năng lực và công trạng.', effect: '+2 năng lực chỉ huy' },
  { id: 'land_register', ministry: 'finance', name: 'Chỉnh lý sổ ruộng', description: 'Rà soát ruộng đất, hạn chế thất thu thuế khóa.', effect: '+5% nguồn thu thuế' },
  { id: 'village_education', ministry: 'rites', name: 'Khuyến học và lễ giáo', description: 'Khuyến khích học tập, củng cố sự đồng thuận trong triều và dân.', effect: '+0,15 ổn định mỗi tháng' },
  { id: 'military_drill', ministry: 'military', name: 'Thường xuyên thao luyện', description: 'Duy trì huấn luyện và thống nhất hiệu lệnh các quân.', effect: '+2 năng lực chỉ huy' },
  { id: 'strict_law', ministry: 'justice', name: 'Nghiêm minh pháp độ', description: 'Tăng cường giám sát quan lại và duy trì kỷ luật.', effect: '+0,15 ổn định mỗi tháng' },
  { id: 'public_works', ministry: 'works', name: 'Tu sửa công dịch', description: 'Ưu tiên sửa đường, cầu, đê và các công trình thiết yếu.', effect: '+8% sản lượng gỗ và sắt' },
];

export const POLICY_CHANGE_COST = { copper: 120, rice: 15 };

export function technologyLevel(state: GameState, id: string, nation: NationId = state.playerNation): number {
  const levels = state.nations[nation]?.technologies ?? (nation === state.playerNation ? state.technologies : undefined);
  return levels?.[id] ?? 0;
}

export function commandCapacity(state: GameState, generalSkill: number, nation: NationId = state.playerNation): number {
  const commandTech = technologyLevel(state, 'merit_office', nation) * 0.5 + technologyLevel(state, 'military_exam', nation) + technologyLevel(state, 'cavalry_signal', nation) + technologyLevel(state, 'military_academy', nation) * 0.4;
  const policies = nation === state.playerNation ? state.ministryPolicies ?? {} : {};
  const policyBonus = (policies.personnel === 'merit_selection' ? 2 : 0) + (policies.military === 'military_drill' ? 2 : 0);
  return Math.max(10, Math.round(12 + generalSkill * 0.45 + commandTech * 8 + policyBonus));
}

export function researchTechnology(state: GameState, id: string): { success: boolean; message: string } {
  const tech = TECHNOLOGIES.find(item => item.id === id);
  if (!tech) return { success: false, message: 'Không tìm thấy hạng mục nghiên cứu.' };
  const nation = state.nations[state.playerNation];
  nation.technologies ??= { ...(state.technologies ?? {}) };
  state.technologies ??= nation.technologies;
  const levels = nation.technologies;
  const level = levels[id] ?? state.technologies[id] ?? 0;
  if (nation.researchProject) return { success: false, message: 'Triều đình đang có một công trình nghiên cứu. Hãy chờ hoàn thành trước khi mở nghiên cứu mới.' };
  if (state.currentYear < tech.unlockYear) return { success: false, message: `Chỉ có thể triển khai từ năm ${tech.unlockYear} – ${tech.phase}.` };
  if (level >= tech.maxLevel) return { success: false, message: 'Hạng mục này đã đạt cấp tối đa.' };
  if (tech.prerequisites?.some(required => (levels[required] ?? 0) < 1)) return { success: false, message: 'Cần hoàn thành nghiên cứu tiền đề trước.' };
  const copperCost = 180 + level * 140;
  const riceCost = 25 + level * 15;
  const resources = nation.resources;
  if (resources.copperCash < copperCost || resources.rice < riceCost) return { success: false, message: 'Không đủ tiền đồng hoặc lương thực để cấp kinh phí nghiên cứu.' };
  resources.copperCash -= copperCost;
  resources.rice -= riceCost;
  const monthsTotal = 3 + level * 2 + Math.ceil((tech.unlockYear - 1428) / 20);
  nation.researchProject = { technologyId: id, targetLevel: level + 1, monthsTotal, monthsRemaining: monthsTotal, startedYear: state.currentYear, startedMonth: state.currentMonth };
  state.history.push({ year: state.currentYear, text: `Triều đình khởi công nghiên cứu “${tech.name}”, dự kiến hoàn thành sau ${monthsTotal} tháng.` });
  return { success: true, message: `Đã khởi công nghiên cứu ${tech.name}; còn ${monthsTotal} tháng.` };
}

export function adoptMinistryPolicy(state: GameState, id: string): { success: boolean; message: string } {
  const policy = MINISTRY_POLICIES.find(item => item.id === id);
  if (!policy) return { success: false, message: 'Không tìm thấy chính sách.' };
  if (state.currentYear < 1433) return { success: false, message: 'Cần chờ triều đình củng cố bộ máy trước khi ban hành chính sách này.' };
  state.ministryPolicies ??= {};
  if (state.ministryPolicies[policy.ministry] === id) return { success: false, message: 'Chính sách này đang được áp dụng.' };
  const resources = state.nations[state.playerNation].resources;
  if (resources.copperCash < POLICY_CHANGE_COST.copper || resources.rice < POLICY_CHANGE_COST.rice) {
    return { success: false, message: 'Không đủ ngân khoản và lương thực để triển khai chính sách.' };
  }
  resources.copperCash -= POLICY_CHANGE_COST.copper;
  resources.rice -= POLICY_CHANGE_COST.rice;
  state.ministryPolicies[policy.ministry] = id;
  state.history.push({ year: state.currentYear, text: `Triều đình ban hành chính sách “${policy.name}” do ${MINISTRY_INFO[policy.ministry].name} phụ trách.` });
  return { success: true, message: `Đã ban hành chính sách “${policy.name}”.` };
}
