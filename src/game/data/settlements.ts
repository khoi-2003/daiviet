import { PROVINCES } from './nations';

export type SettlementKind = 'citadel' | 'fortified-town' | 'market-town' | 'village';
export interface SettlementRecord {
  id: string;
  provinceId: string;
  name: string;
  kind: SettlementKind;
  scale: 'small' | 'medium' | 'large';
  note: string;
  evidence: 'attested' | 'regional-name' | 'gameplay-placeholder';
}
export interface ResourceDeposit {
  name: string;
  kind: 'mineral' | 'forest' | 'agriculture' | 'trade' | 'fisheries';
  abundance: 'low' | 'medium' | 'high';
  note: string;
}

/**
 * Settlement hierarchy for the strategy layer.
 * Only well-attested historical centers use evidence='attested'. Generic villages,
 * markets and local forts are explicitly gameplay placeholders, not invented claims
 * about a documented 15th-century village name.
 */
const CAPITAL_NAMES: Record<string, string> = {
  thanglong: 'Thăng Long / Đông Đô',
  vijaya: 'Đồ Bàn (Vijaya)',
  angkor: 'Angkor',
  luangprabang: 'Mường Luang Prabang',
  vientiane: 'Viêng Chăn',
  beijing: 'Bắc Kinh',
  thanhhoa: 'Ái Châu / Thanh Hóa',
  hue: 'Hóa Châu',
  quangnam: 'Địa bàn Quảng Nam',
  yunnan: 'Vân Nam',
  guizhou: 'Quý Châu',
};

const REGIONAL_CENTERS: Record<string, string> = {
  thainguyen: 'Thái Nguyên',
  cao_bang: 'Cao Bằng',
  qinhou: 'Khâm Châu',
  dienlac: 'Diên Lạc',
  kauthara: 'Kauthara',
  panduranga: 'Panduranga',
  tonle_sap: 'Vùng hồ Tôn Lê Sap',
  mekong_delta: 'Vùng hạ lưu Mê Kông',
  ai_lao: 'Vùng biên Ai Lao',
  lanxang_highlands: 'Cao nguyên Tran Xinhê',
};

export const SETTLEMENTS_BY_PROVINCE: Record<string, SettlementRecord[]> = Object.fromEntries(
  PROVINCES.map((province) => {
    const centerName = CAPITAL_NAMES[province.id] ?? REGIONAL_CENTERS[province.id] ?? province.name;
    const capital = province.isCapital;
    const settlements: SettlementRecord[] = [
      {
        id: province.id + '-citadel',
        provinceId: province.id,
        name: centerName,
        kind: 'citadel',
        scale: capital ? 'large' : province.fortLevel >= 2 ? 'medium' : 'small',
        note: capital ? 'Trung tâm quyền lực và đầu mối quân chính của vùng' : 'Thành chính; mất thành đồng nghĩa mất quyền kiểm soát tỉnh trong luật chơi',
        evidence: CAPITAL_NAMES[province.id] || REGIONAL_CENTERS[province.id] ? 'attested' : 'regional-name',
      },
      {
        id: province.id + '-market',
        provinceId: province.id,
        name: 'Phố chợ ' + province.name,
        kind: 'market-town',
        scale: province.baseTax >= 7 ? 'medium' : 'small',
        note: 'Điểm trao đổi nông sản, thủ công và hàng hóa địa phương (mô phỏng)',
        evidence: 'gameplay-placeholder',
      },
      {
        id: province.id + '-village',
        provinceId: province.id,
        name: 'Thôn nông nghiệp ' + province.name,
        kind: 'village',
        scale: 'small',
        note: 'Cụm dân cư, ruộng đất và nguồn nhân lực địa phương (mô phỏng)',
        evidence: 'gameplay-placeholder',
      },
      ...(province.fortLevel > 0 ? [{
        id: province.id + '-outpost',
        provinceId: province.id,
        name: 'Trấn thủ ' + province.name,
        kind: 'fortified-town' as const,
        scale: province.fortLevel >= 2 ? 'medium' as const : 'small' as const,
        note: 'Đồn lũy kiểm soát đường bộ, cửa sông hoặc hành lang biên giới (mô phỏng)',
        evidence: 'gameplay-placeholder' as const,
      }] : []),
    ];
    return [province.id, settlements];
  }),
);

export const RESOURCES_BY_PROVINCE: Record<string, ResourceDeposit[]> = Object.fromEntries(
  PROVINCES.map((province) => {
    const resources: ResourceDeposit[] = [];
    if (province.terrain === 'mountains' || province.terrain === 'hills') {
      resources.push({ name: 'Lâm sản', kind: 'forest', abundance: 'high', note: 'Tiềm năng gỗ, tre, lâm sản; mức trữ lượng là giả lập.' });
      resources.push({ name: 'Khoáng sản vùng núi', kind: 'mineral', abundance: 'medium', note: 'Chỉ là tiềm năng gameplay, chưa gán mỏ cụ thể khi thiếu chứng cứ địa điểm.' });
    }
    if (province.terrain === 'plains' || province.terrain === 'river_delta') {
      resources.push({ name: 'Lúa gạo', kind: 'agriculture', abundance: 'high', note: 'Đồng bằng và lưu vực sông thuận lợi cho canh tác.' });
    }
    if (province.terrain === 'coast' || province.terrain === 'river_delta') {
      resources.push({ name: 'Thủy sản và giao thương đường thủy', kind: province.terrain === 'coast' ? 'fisheries' : 'trade', abundance: 'medium', note: 'Nguồn lợi ven biển, cửa sông và vận tải thủy.' });
    }
    return [province.id, resources];
  }),
);


export interface PortRecord {
  name: string;
  note: string;
  evidence: 'regional-name' | 'gameplay-placeholder';
}

/** Indicative trade/river landing points for gameplay; not a claim that every site was a formal 1428 port. */
export const PORTS_BY_PROVINCE: Record<string, PortRecord> = {
  qinhou: { name: 'Bến Khâm Châu', note: 'Cửa ngõ ven biển và trao đổi hàng hóa khu vực', evidence: 'regional-name' },
  thanglong: { name: 'Bến Đông Bộ Đầu', note: 'Bến sông phục vụ vận tải về kinh thành', evidence: 'regional-name' },
  thanhhoa: { name: 'Bến cửa sông Mã', note: 'Điểm tập kết lương thực và thuyền vận tải', evidence: 'gameplay-placeholder' },
  hue: { name: 'Bến Hóa Châu', note: 'Bến sông và cửa biển vùng Thuận Hóa', evidence: 'regional-name' },
  quangnam: { name: 'Cảng ven biển Quảng Nam', note: 'Điểm giao thương ven biển mô phỏng', evidence: 'gameplay-placeholder' },
  vijaya: { name: 'Cảng Thị Nại', note: 'Vùng cảng gắn với trung tâm Vijaya', evidence: 'regional-name' },
  kauthara: { name: 'Cảng Kauthara', note: 'Điểm giao thương ven biển mô phỏng', evidence: 'regional-name' },
  panduranga: { name: 'Cảng Panduranga', note: 'Điểm giao thương ven biển mô phỏng', evidence: 'regional-name' },
  mekong_delta: { name: 'Cảng cửa sông Mê Kông', note: 'Bến thuyền và trao đổi đường thủy mô phỏng', evidence: 'gameplay-placeholder' },
  angkor: { name: 'Bến hồ Tonle Sap', note: 'Đầu mối vận tải hồ và sông', evidence: 'gameplay-placeholder' },
};
