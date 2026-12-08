export type BattlefieldFeatureKind = 'bridge' | 'ford' | 'pass' | 'camp' | 'ambush' | 'defensive_line' | 'approach';

export interface BattlefieldFeature {
  id: string;
  x: number;
  y: number;
  kind: BattlefieldFeatureKind;
  label: string;
  side?: 'player' | 'enemy';
}

export interface BattlefieldPlan {
  regionName: string;
  riverName?: string;
  campaignScale: string;
  approaches: string[];
  features: BattlefieldFeature[];
  seasonalNote: string;
  flooded: boolean;
  muddy: boolean;
}

interface RegionProfile {
  regionName: string;
  riverName?: string;
  terrain: 'open' | 'delta' | 'coast' | 'mountain' | 'river';
  approaches: string[];
  crossings: ('bridge' | 'ford')[];
  passes?: string[];
}

const REGIONS: Record<string, RegionProfile> = {
  thanglong: { regionName: 'Châu thổ sông Hồng', riverName: 'Sông Hồng', terrain: 'delta', approaches: ['Bắc đạo', 'Tây đạo', 'Nam đạo'], crossings: ['bridge', 'ford'] },
  thanhhoa: { regionName: 'Lưu vực sông Mã', riverName: 'Sông Mã', terrain: 'river', approaches: ['Bắc đạo', 'Thượng đạo', 'Hạ đạo'], crossings: ['ford', 'bridge'] },
  hue: { regionName: 'Vùng cửa sông Hương', riverName: 'Sông Hương', terrain: 'coast', approaches: ['Đường biển', 'Thượng nguồn', 'Đường ven núi'], crossings: ['ford'] },
  quangnam: { regionName: 'Dải duyên hải Quảng Nam', terrain: 'coast', approaches: ['Bắc lộ', 'Nam lộ', 'Đường biển'], crossings: ['ford'] },
  mekong_delta: { regionName: 'Châu thổ Mê Kông', riverName: 'Sông Mê Kông', terrain: 'delta', approaches: ['Thượng lưu', 'Hạ lưu', 'Đường ven biển'], crossings: ['bridge', 'ford'] },
  tonle_sap: { regionName: 'Lưu vực hồ Tôn Lê Sap', riverName: 'Sông Tôn Lê Sap', terrain: 'delta', approaches: ['Bờ đông', 'Bờ tây', 'Đường hồ'], crossings: ['ford', 'bridge'] },
  angkor: { regionName: 'Đồng bằng Angkor', riverName: 'Hệ thống sông Tôn Lê Sap', terrain: 'river', approaches: ['Bắc lộ', 'Đông lộ', 'Tây lộ'], crossings: ['ford'] },
  ai_lao: { regionName: 'Hành lang Trường Sơn', terrain: 'mountain', approaches: ['Đèo phía bắc', 'Thung lũng', 'Đèo phía nam'], crossings: [] , passes: ['Đèo thượng đạo', 'Cửa ải sơn cước'] },
  cao_bang: { regionName: 'Cửa ải miền núi Cao Bằng', terrain: 'mountain', approaches: ['Ải phía bắc', 'Thung lũng trung tâm', 'Đường núi phía nam'], crossings: [], passes: ['Cửa ải phía bắc', 'Đường đèo phía nam'] },
  dienlac: { regionName: 'Miền núi biên viễn', terrain: 'mountain', approaches: ['Đường quan ải', 'Thung lũng', 'Sườn núi'], crossings: [], passes: ['Đèo biên giới'] },
  luangprabang: { regionName: 'Thung lũng thượng Mê Kông', riverName: 'Sông Mê Kông', terrain: 'mountain', approaches: ['Thượng lưu', 'Hạ lưu', 'Đường núi'], crossings: ['ford'], passes: ['Đèo núi phía tây'] },
  lanxang_highlands: { regionName: 'Cao nguyên Lan Xang', terrain: 'mountain', approaches: ['Đường cao nguyên', 'Thung lũng', 'Đường rừng'], crossings: [], passes: ['Cửa đèo cao nguyên'] },
};

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

export function battlefieldDimensions(
  forceThousands: number,
  terrain: string,
  provinceId: string,
  fortLevel: number,
  settlementSize: 'small' | 'medium' | 'large',
) {
  const profile = REGIONS[provinceId];
  const footprint = forceThousands >= 500 ? 72 : forceThousands >= 250 ? 64 : forceThousands >= 120 ? 52 : forceThousands >= 60 ? 40 : forceThousands >= 25 ? 30 : settlementSize === 'large' || fortLevel >= 3 ? 22 : settlementSize === 'medium' || fortLevel >= 1 ? 18 : 16;
  const depth = forceThousands >= 500 ? 44 : forceThousands >= 250 ? 40 : forceThousands >= 120 ? 34 : forceThousands >= 60 ? 28 : forceThousands >= 25 ? 22 : footprint === 22 ? 16 : footprint === 18 ? 14 : 12;
  const shape = profile?.terrain ?? (terrain === 'mountains' ? 'mountain' : terrain === 'river_delta' ? 'delta' : terrain === 'coast' ? 'coast' : terrain === 'hills' ? 'open' : 'open');
  const widthFactor = shape === 'mountain' ? 0.86 : shape === 'delta' || shape === 'coast' ? 1.12 : 1;
  const heightFactor = shape === 'mountain' ? 1.2 : shape === 'delta' ? 1.08 : 1;
  const width = clamp(Math.round(footprint * widthFactor), 14, 84);
  const height = clamp(Math.round(depth * heightFactor), 12, 56);
  const campaignScale = forceThousands >= 250 ? 'Chiến dịch liên đạo' : forceThousands >= 60 ? 'Mặt trận cấp vùng' : shape === 'mountain' ? 'Hành lang đèo núi' : shape === 'delta' ? 'Mạng lưới sông nước' : 'Chiến trường địa phương';
  return { width, height, size: campaignScale };
}

export function createBattlefieldPlan(
  provinceId: string,
  terrain: string,
  width: number,
  height: number,
  month: number,
  forceThousands: number,
): BattlefieldPlan {
  const profile: RegionProfile = REGIONS[provinceId] ?? {
    regionName: terrain === 'mountains' ? 'Miền núi' : terrain === 'coast' ? 'Duyên hải' : terrain === 'river_delta' ? 'Vùng sông nước' : 'Đồng bằng',
    terrain: terrain === 'mountains' ? 'mountain' as const : terrain === 'coast' ? 'coast' as const : terrain === 'river_delta' ? 'delta' as const : 'open' as const,
    approaches: ['Chính diện', 'Cánh trái', 'Cánh phải'],
    crossings: terrain === 'river_delta' ? ['ford' as const] : [],
  };
  const wetSeason = month >= 5 && month <= 9;
  const flooded = wetSeason && (profile.terrain === 'delta' || profile.terrain === 'river');
  const muddy = wetSeason || month === 10;
  const cx = Math.floor(width / 2);
  const cy = Math.floor(height / 2);
  const features: BattlefieldFeature[] = [];
  const add = (kind: BattlefieldFeatureKind, x: number, y: number, label: string, side?: 'player' | 'enemy') => {
    features.push({ id: kind + '-' + features.length, kind, x: clamp(x, 1, width - 2), y: clamp(y, 2, height - 3), label, ...(side ? { side } : {}) });
  };

  if (profile.riverName || profile.terrain === 'delta' || profile.terrain === 'river' || profile.terrain === 'coast') {
    const crossingY = Math.round(height * (flooded ? 0.42 : 0.5));
    for (const crossing of profile.crossings) {
      const crossingX = cx + Math.round(Math.sin(crossingY / 5) * Math.max(1, width * 0.07));
      add(crossing, crossingX, crossingY, crossing === 'bridge' ? 'Cầu gỗ / cầu phao' : 'Bến vượt sông');
    }
    if (profile.terrain === 'delta' && width > 28) add('ford', cx + 3, Math.round(height * 0.72), 'Bến cạn nhánh sông');
  }
  (profile.passes ?? []).forEach((label, index) => {
    add('pass', Math.round(width * (index === 0 ? 0.28 : 0.72)), Math.round(height * (index === 0 ? 0.38 : 0.66)), label);
  });

  const campYPlayer = height - 2;
  const campYEnemy = 1;
  add('camp', Math.round(width * 0.18), campYPlayer, 'Doanh trại chủ lực', 'player');
  add('camp', Math.round(width * 0.82), campYEnemy, 'Doanh trại đối phương', 'enemy');
  add('ambush', Math.round(width * 0.22), Math.round(height * 0.34), 'Vị trí mai phục', 'player');
  add('ambush', Math.round(width * 0.78), Math.round(height * 0.64), 'Vị trí mai phục', 'enemy');
  add('approach', Math.round(width * 0.2), height - 3, 'Cánh trái tiến theo ' + (profile.approaches[1] ?? 'đường vòng'), 'player');
  add('approach', Math.round(width * 0.5), height - 3, 'Trung quân tiến theo ' + (profile.approaches[0] ?? 'chính diện'), 'player');
  add('approach', Math.round(width * 0.8), height - 3, 'Cánh phải tiến theo ' + (profile.approaches[2] ?? 'đường vòng'), 'player');
  add('approach', Math.round(width * 0.2), 2, 'Cánh trái địch', 'enemy');
  add('approach', Math.round(width * 0.5), 2, 'Trung quân địch', 'enemy');
  add('approach', Math.round(width * 0.8), 2, 'Cánh phải địch', 'enemy');
  if (forceThousands >= 60) {
    add('defensive_line', Math.round(width * 0.5), Math.round(height * 0.82), 'Tuyến phòng thủ hậu quân', 'player');
    add('defensive_line', Math.round(width * 0.5), Math.round(height * 0.18), 'Tuyến phòng thủ tiền quân', 'enemy');
  }

  return {
    regionName: profile.regionName,
    riverName: profile.riverName,
    campaignScale: forceThousands >= 250 ? 'Chiến dịch nhiều đạo quân' : forceThousands >= 60 ? 'Chiến dịch cấp vùng' : 'Giao chiến tại địa bàn',
    approaches: profile.approaches,
    features,
    seasonalNote: flooded
      ? 'Mùa mưa: nước sông dâng, vùng trũng ngập; bến vượt và đường hành quân bị thu hẹp.'
      : muddy
        ? 'Đất ẩm: hành quân ngoài đường cái chậm hơn, kỵ binh khó cơ động.'
        : 'Mùa khô: nhiều bãi bồi và lối vượt sông có thể sử dụng.',
    flooded,
    muddy,
  };
}
