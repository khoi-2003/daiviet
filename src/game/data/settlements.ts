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
  /** Optional named resource zone for map inspection. */
  siteName?: string;
  /** True when included as folklore/gameplay flavor rather than a verified mine/site. */
  gameplayOnly?: boolean;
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
    // Regional resource flavor. These are broad production zones for the strategy
    // simulation, not claims that a named mine or workshop is archaeologically proven.
    const regionalResources: Record<string, ResourceDeposit[]> = {
      thainguyen: [
        { name: 'Sắt và đồng vùng núi', kind: 'mineral', abundance: 'medium', siteName: 'Sơn nguyên Thái Nguyên', note: 'Mô phỏng nguồn quặng phục vụ rèn nông cụ và binh khí.', gameplayOnly: true },
      ],
      cao_bang: [
        { name: 'Quặng sắt', kind: 'mineral', abundance: 'medium', siteName: 'Miền núi Cao Bằng', note: 'Nguồn quặng giả lập cho lò rèn và quân giới.', gameplayOnly: true },
        { name: 'Ngựa thồ vùng cao', kind: 'trade', abundance: 'low', siteName: 'Đường núi biên viễn', note: 'Đàn ngựa và vật nuôi phục vụ vận tải biên giới.', gameplayOnly: true },
      ],
      thanhhoa: [
        { name: 'Muối và cá biển', kind: 'fisheries', abundance: 'medium', siteName: 'Cửa sông Mã – ven biển', note: 'Muối, cá khô và nguồn lợi cửa biển.', gameplayOnly: true },
      ],
      hue: [
        { name: 'Gỗ quý và lâm sản', kind: 'forest', abundance: 'high', siteName: 'Dãy Trường Sơn – Hóa Châu', note: 'Gỗ, tre, song mây vận chuyển theo sông.', gameplayOnly: true },
      ],
      quangnam: [
        { name: 'Vàng sa khoáng', kind: 'mineral', abundance: 'medium', siteName: 'Thượng nguồn Vu Gia – Thu Bồn', note: 'Gợi ý từ truyền thống khai khoáng miền Trung; trữ lượng là giả lập.', gameplayOnly: true },
        { name: 'Quế và lâm sản', kind: 'forest', abundance: 'high', siteName: 'Miền núi phía tây Quảng Nam', note: 'Lâm sản và hương liệu trao đổi qua miền xuôi.', gameplayOnly: true },
      ],
      ai_lao: [
        { name: 'Gỗ, sáp ong và dược liệu', kind: 'forest', abundance: 'high', siteName: 'Rừng núi Ai Lao', note: 'Lâm sản miền núi dùng làm hàng trao đổi.', gameplayOnly: true },
        { name: 'Ngựa và voi vận tải', kind: 'trade', abundance: 'medium', siteName: 'Các thung lũng miền núi', note: 'Nguồn súc vật vận tải và hậu cần.', gameplayOnly: true },
      ],
      vijaya: [
        { name: 'Muối, cá và sản vật biển', kind: 'fisheries', abundance: 'high', siteName: 'Đầm Thị Nại – duyên hải Vijaya', note: 'Nguồn lợi đầm phá và ven biển.', gameplayOnly: true },
      ],
      kauthara: [
        { name: 'Trầm hương và sản vật rừng', kind: 'forest', abundance: 'high', siteName: 'Miền núi Kauthara', note: 'Hương liệu và lâm sản có giá trị trao đổi.', gameplayOnly: true },
      ],
      panduranga: [
        { name: 'Muối biển', kind: 'trade', abundance: 'high', siteName: 'Dải duyên hải Panduranga', note: 'Điểm sản xuất muối mô phỏng, phù hợp vùng khô ven biển.', gameplayOnly: true },
      ],
      angkor: [
        { name: 'Lúa nước và cá hồ', kind: 'agriculture', abundance: 'high', siteName: 'Đồng bằng Angkor – Tonle Sap', note: 'Vùng lúa nước và nguồn thủy sản hồ.', gameplayOnly: true },
      ],
      tonle_sap: [
        { name: 'Cá nước ngọt', kind: 'fisheries', abundance: 'high', siteName: 'Hồ Tonle Sap', note: 'Nguồn cá và vận tải đường hồ.', gameplayOnly: true },
      ],
      mekong_delta: [
        { name: 'Lúa gạo và thủy sản', kind: 'agriculture', abundance: 'high', siteName: 'Hạ lưu Mê Kông', note: 'Đồng bằng phù sa và nguồn lợi sông nước.', gameplayOnly: true },
      ],
      luangprabang: [
        { name: 'Gỗ quý, sáp ong và quặng', kind: 'forest', abundance: 'high', siteName: 'Thượng lưu Mê Kông', note: 'Lâm sản miền núi và hàng trao đổi.', gameplayOnly: true },
      ],
      vientiane: [
        { name: 'Lúa nếp và gia súc', kind: 'agriculture', abundance: 'high', siteName: 'Thung lũng Mê Kông', note: 'Nông nghiệp thung lũng và chăn nuôi.', gameplayOnly: true },
      ],
      yunnan: [
        { name: 'Đồng và thiếc', kind: 'mineral', abundance: 'high', siteName: 'Miền núi Vân Nam', note: 'Khu vực khai khoáng giả lập cho thương mại và quân giới.', gameplayOnly: true },
      ],
      guizhou: [
        { name: 'Sắt và chu sa', kind: 'mineral', abundance: 'medium', siteName: 'Miền núi Quý Châu', note: 'Nguồn khoáng sản mô phỏng của vùng cao.', gameplayOnly: true },
      ],
    };
    resources.push(...(regionalResources[province.id] ?? []));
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
