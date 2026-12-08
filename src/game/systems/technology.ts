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
}

export const TECHNOLOGIES: TechnologyDefinition[] = [
  { id: 'merit_office', ministry: 'personnel', ministryName: 'Lại bộ', name: 'Sổ bộ quan lại', description: 'Nâng năng lực bổ nhiệm, điều phối quan lại và tăng nhẹ năng lực chỉ huy của tướng.', maxLevel: 3 },
  { id: 'military_exam', ministry: 'personnel', ministryName: 'Lại bộ', name: 'Khảo tuyển võ quan', description: 'Chọn võ quan có năng lực tốt hơn; tăng sức chỉ huy tối đa.', maxLevel: 3, prerequisites: ['merit_office'] },
  { id: 'irrigation', ministry: 'finance', ministryName: 'Hộ bộ', name: 'Thủy lợi và đê điều', description: 'Tăng hiệu quả nông nghiệp, giảm thiệt hại do lũ và hạn.', maxLevel: 3 },
  { id: 'granary_network', ministry: 'finance', ministryName: 'Hộ bộ', name: 'Mạng lưới kho lương', description: 'Cải thiện dự trữ lương thực và khả năng tiếp tế quân đội.', maxLevel: 3, prerequisites: ['irrigation'] },
  { id: 'market_routes', ministry: 'finance', ministryName: 'Hộ bộ', name: 'Thương lộ và chợ phiên', description: 'Tăng thu nhập từ trao đổi nông sản, thủ công và các tuyến thương mại.', maxLevel: 3, prerequisites: ['granary_network'] },
  { id: 'military_rites', ministry: 'rites', ministryName: 'Lễ bộ', name: 'Quân lễ và hiệu lệnh', description: 'Chuẩn hóa cờ hiệu, trống lệnh, tăng sĩ khí và khả năng phối hợp.', maxLevel: 3 },
  { id: 'military_academy', ministry: 'rites', ministryName: 'Lễ bộ', name: 'Giảng võ đường', description: 'Đào luyện sĩ quan, tăng kinh nghiệm và hiệu quả chiến thuật.', maxLevel: 3, prerequisites: ['military_rites'] },
  { id: 'formation_drill', ministry: 'military', ministryName: 'Binh bộ', name: 'Luyện trận bộ binh', description: 'Tăng sức chống chịu của bộ binh và khả năng giữ trận.', maxLevel: 3 },
  { id: 'cavalry_signal', ministry: 'military', ministryName: 'Binh bộ', name: 'Hiệu lệnh kỵ đội', description: 'Cải thiện cơ động, xung phong và khả năng điều quân của tướng.', maxLevel: 3, prerequisites: ['formation_drill'] },
  { id: 'field_traps', ministry: 'justice', ministryName: 'Hình bộ', name: 'Phép phòng bị và cạm bẫy', description: 'Tổ chức quân pháp, tuần phòng và bẫy chiến trường có kiểm soát.', maxLevel: 3 },
  { id: 'military_discipline', ministry: 'justice', ministryName: 'Hình bộ', name: 'Quân pháp nghiêm minh', description: 'Giảm đào ngũ, hạn chế tướng tự ý trái lệnh và giữ ổn định quân ngũ.', maxLevel: 3, prerequisites: ['field_traps'] },
  { id: 'field_fortification', ministry: 'works', ministryName: 'Công bộ', name: 'Lũy đất và công sự dã chiến', description: 'Cho phép đắp lũy tạm, tăng phòng thủ khi cố thủ.', maxLevel: 3 },
  { id: 'siege_engineering', ministry: 'works', ministryName: 'Công bộ', name: 'Công thành và khí giới', description: 'Mở khóa công cụ phá cổng, gia cố cầu đường và công trình quân sự.', maxLevel: 3, prerequisites: ['field_fortification'] },
];

export const MINISTRY_INFO: Record<MinistryTrack, { name: string; focus: string }> = {
  personnel: { name: 'Lại bộ', focus: 'Quan chế, tuyển bổ và năng lực tướng lĩnh' },
  finance: { name: 'Hộ bộ', focus: 'Nông nghiệp, thủy lợi, kho lương và thương mại' },
  rites: { name: 'Lễ bộ', focus: 'Giáo dục, khoa cử, quân lễ và hiệu lệnh' },
  military: { name: 'Binh bộ', focus: 'Binh pháp, đội hình và cơ động quân đội' },
  justice: { name: 'Hình bộ', focus: 'Quân pháp, tuần phòng và cạm bẫy' },
  works: { name: 'Công bộ', focus: 'Thành lũy, cầu đường và kỹ nghệ công thành' },
};

export function technologyLevel(state: GameState, id: string, nation: NationId = state.playerNation): number {
  return nation === state.playerNation ? state.technologies?.[id] ?? 0 : 0;
}

export function commandCapacity(state: GameState, generalSkill: number, nation: NationId = state.playerNation): number {
  const commandTech = technologyLevel(state, 'merit_office', nation) * 0.5 + technologyLevel(state, 'military_exam', nation) + technologyLevel(state, 'cavalry_signal', nation) + technologyLevel(state, 'military_academy', nation) * 0.4;
  // Army counts are expressed in thousands. A skilled general can coordinate larger formations.
  return Math.max(10, Math.round(12 + generalSkill * 0.45 + commandTech * 8));
}

export function researchTechnology(state: GameState, id: string): { success: boolean; message: string } {
  const tech = TECHNOLOGIES.find(item => item.id === id);
  if (!tech) return { success: false, message: 'Không tìm thấy hạng mục nghiên cứu.' };
  const levels = state.technologies ?? (state.technologies = {});
  const level = levels[id] ?? 0;
  if (level >= tech.maxLevel) return { success: false, message: 'Hạng mục này đã đạt cấp tối đa.' };
  if (tech.prerequisites?.some(required => (levels[required] ?? 0) < 1)) return { success: false, message: 'Cần hoàn thành nghiên cứu tiền đề trước.' };
  const copperCost = 180 + level * 140;
  const riceCost = 25 + level * 15;
  const resources = state.nations[state.playerNation].resources;
  if (resources.copperCash < copperCost || resources.rice < riceCost) return { success: false, message: 'Không đủ tiền đồng hoặc lương thực để cấp kinh phí nghiên cứu.' };
  resources.copperCash -= copperCost;
  resources.rice -= riceCost;
  levels[id] = level + 1;
  state.history.push({ year: state.currentYear, text: `Triều đình hoàn thành cấp ${levels[id]} nghiên cứu “${tech.name}” do ${tech.ministryName} phụ trách.` });
  return { success: true, message: `Đã nâng ${tech.name} lên cấp ${levels[id]}.` };
}
