import type { GameEvent, GameState, NationId } from '../types';

export const EVENTS: GameEvent[] = [
  {
    id: 'bang-giao-minh-1429', yearStart: 1429, yearEnd: 1429, scheduledYear: 1429, historical: true,
    title: 'Thiết lập bang giao với nhà Minh',
    description: 'Sau khi giành lại độc lập, triều đình phải xử lý việc nhà Minh công nhận triều Lê, sắc phong và duy trì quan hệ triều cống. Các đại thần tranh luận giữa hòa hiếu thực dụng và giữ thế tự chủ.',
    targetNations: ['daiviet'],
    choices: [
      { id: 'nhan-sac-phong', label: 'Nhận sắc phong, giữ bang giao hòa hiếu', effects: { copperCash: 40, prestige: 4, stability: 3 } },
      { id: 'tu-chu-mem-deo', label: 'Cử sứ bộ thương lượng, giữ nghi thức nhưng bảo toàn tự chủ', effects: { copperCash: -35, prestige: 10 } },
      { id: 'cung-ran', label: 'Cứng rắn trong lễ nghi ngoại giao', effects: { prestige: 14, copperCash: -60, stability: -3 } },
    ],
  },
  {
    id: 'le-thai-to-bang-ha-1433', yearStart: 1433, yearEnd: 1433, scheduledYear: 1433, historical: true,
    title: 'Lê Thái Tổ băng hà – vấn đề kế vị',
    description: 'Hoàng đế Lê Thái Tổ qua đời. Triều đình đứng trước thử thách kế vị, quyền lực của các đại thần phụ chính và sự ổn định của vương triều.',
    targetNations: ['daiviet'],
    choices: [
      { id: 'lap-thai-tong', label: 'Tôn lập Lê Nguyên Long, củng cố chính thống', effects: { stability: 8, prestige: 8 }, courtModel: 'chief-minister', rulerChange: { name: 'Lê Thái Tông', title: 'Hoàng đế', traits: { military: 62, politics: 70, wisdom: 66, ambition: 68, decisiveness: 64 } } },
      { id: 'hoi-dong-phu-chinh', label: 'Lập hội đồng phụ chính, chia quyền để tránh chuyên quyền', effects: { stability: 3, copperCash: -40 }, rulerChange: { name: 'Lê Thái Tông', title: 'Hoàng đế', traits: { military: 62, politics: 70, wisdom: 66, ambition: 68, decisiveness: 64 } } },
      { id: 'trao-quyen-tuong-quoc', label: 'Trao quyền lớn cho Tể tướng để giữ triều cục', effects: { stability: 5, prestige: -4 }, courtModel: 'chief-minister', rulerChange: { name: 'Lê Thái Tông', title: 'Hoàng đế', traits: { military: 62, politics: 70, wisdom: 66, ambition: 68, decisiveness: 64 } } },
    ],
  },
  {
    id: 'han-han-sau-thien-tai-1437', yearStart: 1437, yearEnd: 1437, scheduledYear: 1437, historical: true,
    title: 'Hạn hán, sâu bệnh và lời tự trách của triều đình',
    description: 'Sử liệu ghi nhận những năm giữa thập niên 1430 có hạn hán, sâu bệnh và dịch bệnh. Năm 1437, triều đình bàn việc giảm hình phạt, thuế khóa để yên lòng dân. Nhà vua phải cân nhắc cứu tế và giảm sưu thuế.',
    targetNations: ['daiviet'],
    choices: [
      { id: 'giam-thue-cuu-te', label: 'Giảm thuế, giảm hình phạt và phát chẩn', effects: { copperCash: -90, rice: -25, stability: 9, prestige: 5 } },
      { id: 'mo-kho-cuu-doi', label: 'Mở kho lương cứu đói có trọng điểm', effects: { rice: -45, stability: 6, copperCash: -35 } },
      { id: 'giu-thue', label: 'Giữ nguyên thuế khóa để bảo đảm quốc khố', effects: { copperCash: 45, stability: -8, prestige: -4 } },
    ],
  },
  {
    id: 'le-chi-vien-1442', yearStart: 1442, yearEnd: 1442, scheduledYear: 1442, historical: true,
    title: 'Biến cố Lệ Chi Viên',
    description: 'Một đại án chấn động triều đình xảy ra sau chuyến tuần du của nhà vua. Vụ việc đe dọa sinh mạng các công thần, uy tín triều đình và sự ổn định của triều Lê.',
    targetNations: ['daiviet'],
    choices: [
      { id: 'dieu-tra-cong-khai', label: 'Mở cuộc điều tra công khai, bảo vệ phép nước', effects: { stability: -4, prestige: 8, copperCash: -60 }, rulerChange: { name: 'Lê Nhân Tông', title: 'Hoàng đế', traits: { military: 35, politics: 58, wisdom: 62, ambition: 42, benevolence: 78, decisiveness: 38 } } },
      { id: 'de-dai-than-xu-ly', label: 'Giao cho đại thần xử lý kín để tránh rối loạn', effects: { stability: 3, prestige: -8 }, rulerChange: { name: 'Lê Nhân Tông', title: 'Hoàng đế', traits: { military: 35, politics: 58, wisdom: 62, ambition: 42, benevolence: 78, decisiveness: 38 } } },
      { id: 'dung-lai-dai-an', label: 'Rà soát án lệnh, xem xét lại trách nhiệm các quan', effects: { stability: 6, copperCash: -90 }, rulerChange: { name: 'Lê Nhân Tông', title: 'Hoàng đế', traits: { military: 35, politics: 58, wisdom: 62, ambition: 42, benevolence: 78, decisiveness: 38 } } },
    ],
  },
  {
    id: 'le-nghi-dan-1459', yearStart: 1459, yearEnd: 1459, scheduledYear: 1459, historical: true,
    title: 'Biến loạn Lê Nghi Dân',
    description: 'Hoàng tử Lê Nghi Dân phát động chính biến, triều đình bị chia rẽ. Quân cấm vệ, quan văn và võ tướng phải lựa chọn đứng về phe nào.',
    targetNations: ['daiviet'],
    choices: [
      { id: 'ung-ho-nghi-dan', label: 'Chấp nhận chính quyền mới để tránh nội chiến', effects: { stability: -12, prestige: -6, army: -4 }, rulerChange: { name: 'Lê Nghi Dân', title: 'Hoàng đế', traits: { military: 72, politics: 48, wisdom: 45, ambition: 92, benevolence: 30, suspicion: 82, decisiveness: 90 } } },
      { id: 'bao-ve-trieu-dinh', label: 'Ủng hộ phe trung hưng, khôi phục dòng chính', effects: { stability: -6, army: -8, prestige: 10 }, rulerChange: { name: 'Lê Nhân Tông', title: 'Hoàng đế', traits: { military: 35, politics: 58, wisdom: 62, ambition: 42, benevolence: 78, decisiveness: 38 } } },
      { id: 'thuong-luong-hoang-toc', label: 'Buộc hoàng tộc thương lượng để lập chính phủ hòa giải', effects: { stability: 2, copperCash: -120, prestige: -3 }, rulerChange: { name: 'Lê Thánh Tông', title: 'Hoàng đế', traits: { military: 76, politics: 94, economy: 88, wisdom: 96, ambition: 82, benevolence: 70, suspicion: 42, decisiveness: 90 } } },
    ],
  },
  {
    id: 'le-thanh-tong-1460', yearStart: 1460, yearEnd: 1460, scheduledYear: 1460, historical: true, requiresRuler: 'Lê Nghi Dân',
    title: 'Lê Thánh Tông lên ngôi',
    description: 'Sau biến loạn, Lê Tư Thành được tôn lập, mở ra giai đoạn trị vì mới. Nhà vua cần củng cố hoàng quyền, ổn định triều thần và khôi phục kỷ cương.',
    targetNations: ['daiviet'],
    choices: [
      { id: 'cuong-hoa-hoang-quyen', label: 'Củng cố hoàng quyền và kỷ luật triều đình', effects: { stability: 8, prestige: 10 }, rulerChange: { name: 'Lê Thánh Tông', title: 'Hoàng đế', traits: { military: 76, politics: 94, economy: 88, wisdom: 96, ambition: 82, benevolence: 70, suspicion: 42, decisiveness: 90 } } },
      { id: 'hoa-giai-quan-than', label: 'Hòa giải các phe phái, thu phục nhân tâm', effects: { stability: 12, copperCash: -80 }, rulerChange: { name: 'Lê Thánh Tông', title: 'Hoàng đế', traits: { military: 72, politics: 90, economy: 86, wisdom: 94, ambition: 76, benevolence: 82, suspicion: 35, decisiveness: 78 } } },
    ],
  },
  {
    id: 'cai-cach-luc-bo-1466', yearStart: 1466, yearEnd: 1466, scheduledYear: 1466, historical: true, requiresRuler: 'Lê Thánh Tông',
    title: 'Cải cách hành chính – hoàn thiện Lục bộ',
    description: 'Triều đình tiến hành cải cách bộ máy trung ương. Sáu bộ Lại, Hộ, Lễ, Binh, Hình, Công được kiện toàn, giúp nhà vua trực tiếp kiểm soát việc bổ nhiệm, tài chính, nghi lễ, quân sự, tư pháp và xây dựng.',
    targetNations: ['daiviet'],
    choices: [
      { id: 'cai-to-luc-bo', label: 'Kiện toàn Lục bộ, phân định rõ chức trách', effects: { stability: 7, prestige: 12, copperCash: -120 }, courtModel: 'six-ministries' },
      { id: 'giu-te-tuong', label: 'Giữ Tể tướng đứng đầu bá quan, cải tổ từng bước', effects: { stability: 5, prestige: 3 }, courtModel: 'chief-minister' },
      { id: 'luc-bo-co-giam-sat', label: 'Kiện toàn Lục bộ và tăng quyền giám sát quan lại', effects: { stability: 10, copperCash: -150, prestige: 8 }, courtModel: 'six-ministries' },
    ],
  },
  {
    id: 'khoa-thi-1463', yearStart: 1463, yearEnd: 1463, scheduledYear: 1463, historical: true,
    title: 'Chấn hưng khoa cử và tuyển chọn nhân tài',
    description: 'Triều đình bàn việc mở rộng khoa cử, hoàn thiện quy chế tuyển quan và nâng cao chất lượng bộ máy hành chính.',
    targetNations: ['daiviet'],
    choices: [
      { id: 'mo-rong-khoa-cu', label: 'Mở rộng khoa cử, trọng dụng người có học', effects: { copperCash: -100, stability: 5, prestige: 12 } },
      { id: 'tien-cu-cong-than', label: 'Ưu tiên tiến cử người có công và kinh nghiệm', effects: { stability: 4, manpower: 10, prestige: 4 } },
      { id: 'ket-hop-hai-duong', label: 'Kết hợp khoa cử với khảo hạch quan lại', effects: { copperCash: -60, stability: 8, prestige: 8 } },
    ],
  },
  {
    id: 'chien-dich-champa-1471', yearStart: 1471, yearEnd: 1471, scheduledYear: 1471, historical: true,
    title: 'Chiến dịch phương Nam – Champa',
    description: 'Căng thẳng với Champa leo thang. Triều đình phải cân nhắc giữa chiến dịch quân sự quy mô lớn, phòng thủ lâu dài và giải pháp ngoại giao.',
    targetNations: ['daiviet'],
    choices: [
      { id: 'phat-dong-chien-dich', label: 'Phát động chiến dịch quân sự', effects: { army: -12, navy: -3, copperCash: -180, prestige: 18 } },
      { id: 'phong-thu-bien-gioi', label: 'Tăng cường phòng thủ và hậu cần phía Nam', effects: { army: 3, navy: 4, copperCash: -120, stability: 4 } },
      { id: 'ngoai-giao-champa', label: 'Tìm cách dàn xếp, tránh chiến tranh kéo dài', effects: { copperCash: -50, prestige: -3, stability: 5 } },
    ],
  },
  {
    id: 'vien-chinh-lao-1479', yearStart: 1479, yearEnd: 1479, scheduledYear: 1479, historical: true,
    title: 'Quan hệ với Lan Xang và mặt trận phía Tây',
    description: 'Triều đình cân nhắc can thiệp vào tình hình Lan Xang và các thế lực vùng thượng Lào. Địa hình hiểm trở khiến chiến dịch có nguy cơ tiêu hao lớn.',
    targetNations: ['daiviet'],
    choices: [
      { id: 'can-thiep-quan-su', label: 'Can thiệp quân sự, phô trương sức mạnh', effects: { army: -10, copperCash: -160, prestige: 12 } },
      { id: 'giu-bien-gioi', label: 'Giữ biên giới, tránh sa lầy', effects: { stability: 5, copperCash: 30 } },
      { id: 'cu-su-gia', label: 'Cử sứ thần và thương lượng với các mường', effects: { copperCash: -45, prestige: 6 } },
    ],
  },
  {
    id: 'mua-mat-tu-do', yearStart: 1428, yearEnd: 1600, historical: false,
    title: 'Mùa màng thất thường',
    description: 'Một vụ mùa không thuận lợi khiến giá lương thực biến động. Triều đình phải lựa chọn cách ứng phó.',
    choices: [
      { id: 'mo-kho-tu-do', label: 'Mở kho phát chẩn', effects: { rice: -100, stability: 7 } },
      { id: 'tiet-kiem-tu-do', label: 'Tiết kiệm ngân khố, chờ vụ mùa sau', effects: { stability: -3, copperCash: 40 } },
      { id: 'khuyen-khich-khai-hoang', label: 'Khuyến khích khai hoang và thủy lợi', effects: { copperCash: -70, rice: 90 } },
    ],
  },
];

export function pickEventForYear(state: GameState, nation: NationId, year = state.currentYear): GameEvent | undefined {
  const eligible = EVENTS.filter((event) =>
    year >= event.yearStart
    && year <= event.yearEnd
    && (!event.targetNations || event.targetNations.includes(nation))
    && (!event.requiresRuler || state.nations[nation].court?.rulerName === event.requiresRuler)
    && !state.triggeredEvents.includes(event.id)
    && (state.mode === 'historical' ? event.historical === true && event.scheduledYear === year : event.historical === false)
  );
  if (eligible.length === 0) return undefined;
  if (state.mode === 'sandbox' && Math.random() > 0.32) return undefined;
  return state.mode === 'historical' ? eligible[0] : eligible[Math.floor(Math.random() * eligible.length)];
}

export function markEventResolved(state: GameState, event: GameEvent): void {
  if (!state.triggeredEvents.includes(event.id)) state.triggeredEvents.push(event.id);
}

export function canChooseEventChoice(state: GameState, nation: NationId, event: GameEvent, choiceId: string): boolean {
  const choice = event.choices.find((item) => item.id === choiceId);
  if (!choice) return false;
  const resources = state.nations[nation].resources;
  const effects = choice.effects;
  return resources.copperCash + (effects.copperCash ?? 0) >= 0
    && resources.rice + (effects.rice ?? 0) >= 0
    && resources.manpower + (effects.manpower ?? 0) >= 0
    && state.nations[nation].army + (effects.army ?? 0) >= 5
    && state.nations[nation].navy + (effects.navy ?? 0) >= 0;
}

export function applyEventEffects(state: GameState, nation: NationId, event: GameEvent, choiceId: string): void {
  const choice = event.choices.find((item) => item.id === choiceId);
  if (!choice || !canChooseEventChoice(state, nation, event, choiceId)) return;
  const ns = state.nations[nation];
  if (choice.effects.copperCash) ns.resources.copperCash = Math.max(0, ns.resources.copperCash + choice.effects.copperCash);
  if (choice.effects.rice) ns.resources.rice = Math.max(0, ns.resources.rice + choice.effects.rice);
  if (choice.effects.manpower) ns.resources.manpower = Math.max(0, ns.resources.manpower + choice.effects.manpower);
  if (choice.effects.prestige) ns.resources.prestige += choice.effects.prestige;
  if (choice.effects.stability) ns.stability = Math.max(0, Math.min(100, ns.stability + choice.effects.stability));
  if (choice.effects.army) ns.army = Math.max(5, ns.army + choice.effects.army);
  if (choice.effects.navy) ns.navy = Math.max(0, ns.navy + choice.effects.navy);
  if (choice.courtModel) state.courtModel = choice.courtModel;
  if (choice.rulerChange && ns.court) {
    ns.court.rulerName = choice.rulerChange.name;
    ns.court.rulerTitle = choice.rulerChange.title;
    if (choice.rulerChange.traits) ns.court.traits = { ...ns.court.traits, ...choice.rulerChange.traits };
  }
  state.history.push({ year: state.currentYear, text: 'Sự kiện "' + event.title + '": ' + ns.name + ' chọn "' + choice.label + '".' });
  markEventResolved(state, event);
}
