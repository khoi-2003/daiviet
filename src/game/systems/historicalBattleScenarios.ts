import type { BattlefieldFeature, BattlefieldFeatureKind, BattlefieldPlan } from './battlefield';

export interface HistoricalBattleScenario {
  id: string;
  name: string;
  year: number;
  dateLabel: string;
  location: string;
  provinceId: string;
  terrain: 'plains' | 'hills' | 'mountains' | 'coast' | 'river_delta';
  riverName?: string;
  width: number;
  height: number;
  sides: [string, string];
  summary: string;
  historicalTactics: string;
  accuracyNote: string;
  approaches: string[];
  features: Array<{ kind: BattlefieldFeatureKind; x: number; y: number; label: string; side?: 'player' | 'enemy' }>;
  seasonNote: string;
}

export const HISTORICAL_BATTLE_SCENARIOS: HistoricalBattleScenario[] = [
  {
    id: 'tot-dong-chuc-dong-1426',
    name: 'Tốt Động – Chúc Động',
    year: 1426,
    dateLabel: 'Tháng 10 âm lịch năm Bính Ngọ (1426)',
    location: 'Vùng Tốt Động – Chúc Động, phía nam Đông Quan',
    provinceId: 'thanglong',
    terrain: 'river_delta',
    riverName: 'Sông Bùi · đầm Rót · sông Ninh',
    width: 42,
    height: 26,
    sides: ['Nghĩa quân Lam Sơn', 'Quân Minh'],
    summary: 'Quân Minh từ Đông Quan tiến về Cao Bộ; nghĩa quân Lam Sơn bố trí hai cụm trận địa liên hoàn tại Tốt Động và Chúc Động.',
    historicalTactics: 'Tốt Động: đồng trũng, bùn lầy, đường tiến quân hẹp; phục binh đánh sườn và chặn đầu. Chúc Động – Ninh Kiều: lực lượng thứ hai đánh hậu quân, cắt đường rút qua cầu.',
    accuracyNote: 'Sơ đồ chiến thuật khái quát hai khu vực cách nhau khoảng 6–7 km; không phải bản đồ địa chính hay tọa độ trận địa chính xác.',
    approaches: ['Đường từ Đông Quan xuống Cao Bộ', 'Dọc bờ sông Bùi', 'Qua khu vực Ninh Kiều'],
    features: [
      { kind: 'approach', x: 50, y: 5, label: 'Quân Minh tiến từ Đông Quan', side: 'enemy' },
      { kind: 'camp', x: 50, y: 9, label: 'Đội hình chủ lực Vương Thông', side: 'enemy' },
      { kind: 'ambush', x: 22, y: 38, label: 'Phục binh Lam Sơn ven xóm làng', side: 'player' },
      { kind: 'ambush', x: 76, y: 42, label: 'Phục binh cạnh đầm Rót', side: 'player' },
      { kind: 'defensive_line', x: 50, y: 56, label: 'Cánh đồng trũng Tốt Động', side: 'player' },
      { kind: 'ford', x: 28, y: 64, label: 'Bờ sông Bùi / lối vượt', side: 'player' },
      { kind: 'approach', x: 74, y: 72, label: 'Hậu quân Minh hướng Chúc Động', side: 'enemy' },
      { kind: 'bridge', x: 50, y: 82, label: 'Cầu Ninh Kiều – điểm nghẽn rút lui' },
      { kind: 'ambush', x: 82, y: 78, label: 'Trận địa mai phục Chúc Động', side: 'player' },
      { kind: 'camp', x: 18, y: 91, label: 'Quân Lam Sơn giữ đường rút', side: 'player' },
    ],
    seasonNote: 'Cuối mùa mưa – đầu mùa đông: đồng ruộng vùng trũng còn lầy, hạn chế đội hình đông và đường rút.',
  },
  {
    id: 'chi-lang-1427',
    name: 'Chi Lăng',
    year: 1427,
    dateLabel: 'Tháng 10 năm Đinh Mùi (1427)',
    location: 'Thung lũng Chi Lăng, Lạng Sơn',
    provinceId: 'dienlac',
    terrain: 'mountains',
    width: 34,
    height: 42,
    sides: ['Nghĩa quân Lam Sơn', 'Viện binh nhà Minh'],
    summary: 'Đạo viện binh do Liễu Thăng chỉ huy tiến từ phía bắc qua hệ thống cửa ải và thung lũng Chi Lăng.',
    historicalTactics: 'Địa thế thung lũng hẹp giữa núi; quân Lam Sơn quấy rối, nhử đối phương tiến sâu rồi tập trung đánh ở các vị trí hiểm yếu. Kịch bản thể hiện thế trận phục kích nhiều lớp, không khẳng định chính xác từng vị trí đơn vị.',
    accuracyNote: 'Địa hình mô phỏng thung lũng dài, hẹp và các dãy núi hai bên; vị trí mai phục là diễn giải chiến thuật, không phải tọa độ khảo cổ.',
    approaches: ['Từ Pha Lũy / phía bắc', 'Trục thung lũng Chi Lăng', 'Các sườn núi hai bên'],
    features: [
      { kind: 'approach', x: 50, y: 5, label: 'Đạo viện binh tiến từ phía bắc', side: 'enemy' },
      { kind: 'pass', x: 50, y: 15, label: 'Cửa ngõ thung lũng' },
      { kind: 'ambush', x: 20, y: 28, label: 'Phục binh sườn núi phía tây', side: 'player' },
      { kind: 'ambush', x: 80, y: 35, label: 'Phục binh sườn núi phía đông', side: 'player' },
      { kind: 'defensive_line', x: 50, y: 52, label: 'Khu vực chặn đánh trong thung lũng', side: 'player' },
      { kind: 'pass', x: 50, y: 68, label: 'Lối thắt phía nam' },
      { kind: 'camp', x: 24, y: 88, label: 'Quân Lam Sơn giữ sườn', side: 'player' },
      { kind: 'approach', x: 50, y: 94, label: 'Hướng tiến sâu về phía nam', side: 'enemy' },
    ],
    seasonNote: 'Tháng 10 âm lịch: thời tiết miền núi có thể mát và sương; kịch bản không tự khẳng định có mưa lớn.',
  },
  {
    id: 'xuong-giang-1427',
    name: 'Xương Giang',
    year: 1427,
    dateLabel: 'Ngày 3 tháng 11 năm 1427',
    location: 'Cánh đồng phía bắc thành Xương Giang',
    provinceId: 'thainguyen',
    terrain: 'plains',
    width: 44,
    height: 30,
    sides: ['Nghĩa quân Lam Sơn', 'Đạo viện binh nhà Minh'],
    summary: 'Đạo viện binh nhà Minh bị chặn đánh trên đường tiến về Đông Quan sau khi thành Xương Giang đã thất thủ.',
    historicalTactics: 'Mô phỏng cánh đồng rộng phía bắc thành, các hướng tiếp cận và tuyến quân Lam Sơn bao vây, áp sát. Không dựng trận thành công kích tháng 9 thành một với trận viện binh tháng 11.',
    accuracyNote: 'Xương Giang được ánh xạ vào vùng phía bắc trên bản đồ chiến lược hiện tại; bản đồ tỉnh trong game chưa có đơn vị hành chính riêng cho địa điểm di tích.',
    approaches: ['Đường từ Lạng Sơn xuống', 'Cánh đồng phía bắc thành', 'Đường về Đông Quan'],
    features: [
      { kind: 'approach', x: 50, y: 4, label: 'Viện binh tiến từ phía bắc', side: 'enemy' },
      { kind: 'camp', x: 50, y: 10, label: 'Đội hình viện binh', side: 'enemy' },
      { kind: 'ambush', x: 18, y: 38, label: 'Cánh quân Lam Sơn phía tây', side: 'player' },
      { kind: 'ambush', x: 82, y: 38, label: 'Cánh quân Lam Sơn phía đông', side: 'player' },
      { kind: 'defensive_line', x: 50, y: 52, label: 'Tuyến chặn trên cánh đồng', side: 'player' },
      { kind: 'camp', x: 50, y: 84, label: 'Thành Xương Giang (mục tiêu chiến dịch)', side: 'player' },
      { kind: 'approach', x: 50, y: 94, label: 'Đường về Đông Quan', side: 'enemy' },
    ],
    seasonNote: 'Đầu tháng 11: mùa khô lạnh miền Bắc; địa hình đồng bằng, không dùng giả định lũ lớn.',
  },
];

export function getHistoricalScenario(id: string) {
  return HISTORICAL_BATTLE_SCENARIOS.find((scenario) => scenario.id === id);
}

export function historicalScenarioPlan(scenario: HistoricalBattleScenario, width: number, height: number): BattlefieldPlan {
  const features: BattlefieldFeature[] = scenario.features.map((feature, index) => ({
    ...feature,
    id: `historical-${scenario.id}-${index}`,
    x: Math.max(1, Math.min(width - 2, Math.round((feature.x / 100) * width))),
    y: Math.max(2, Math.min(height - 3, Math.round((feature.y / 100) * height))),
  }));
  return {
    regionName: scenario.location,
    riverName: scenario.riverName,
    campaignScale: 'Kịch bản lịch sử · ' + scenario.year,
    approaches: scenario.approaches,
    features,
    seasonalNote: scenario.seasonNote,
    flooded: false,
    muddy: scenario.id === 'tot-dong-chuc-dong-1426',
  };
}
