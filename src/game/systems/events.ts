import type { GameEvent, GameState, NationId } from '../types';

export const EVENTS: GameEvent[] = [
  {
    id: 'khoi-nghia-lam-san',
    yearStart: 1418,
    yearEnd: 1430,
    title: 'Kế thừa sự nghiệp Lam Sơn',
    description:
      'Chiến tranh kháng Minh vừa kết thúc. Các tướng lĩnh đề nghị mở một cuộc chinh phục nhỏ để trừng trị những kẻ còn phản loạn ở biên giới.',
    targetNations: ['daiviet'],
    choices: [
      {
        id: 'trung-tri',
        label: 'Trừng trị kẻ phản loạn (tăng ôn định, tốn tiền đồng)',
        effects: { copperCash: -80, stability: 10, prestige: 5 },
      },
      {
        id: 'khoan-hong',
        label: 'Khoan hồng chiêu mộ (tăng nhân khẩu)',
        effects: { manpower: 60, stability: 5, copperCash: -20 },
      },
      {
        id: 'bo-qua',
        label: 'Để dân nghỉ ngơi (tăng lúa)',
        effects: { rice: 100, stability: -3 },
      },
    ],
  },
  {
    id: 'suc-bien-minh',
    yearStart: 1428,
    yearEnd: 1440,
    title: 'Sứ nhà Minh sang đòi cống',
    description:
      'Một phái bộ nhà Minh đến Thăng Long, yêu cầu Đại Việt tiếp tục nộp cống như thời thuộc Minh.',
    targetNations: ['daiviet'],
    choices: [
      {
        id: 'tuchi',
        label: 'Từ chối dứt khoát (danh vọng tăng)',
        effects: { prestige: 15, copperCash: -30 },
      },
      {
        id: 'canh-cao',
        label: 'Cử lễ vật để hoãn binh đao',
        effects: { copperCash: -120, prestige: -5 },
      },
    ],
  },
  {
    id: 'vuong-quoc-champa',
    yearStart: 1430,
    yearEnd: 1450,
    title: 'Thuyền Champa quấy phá duyên hải',
    description:
      'Thuyền buôn Champa liên tục quấy phá các cảng phía nam. Triều đình tranh luận nên đánh hay thương lượng.',
    targetNations: ['daiviet', 'champa'],
    choices: [
      {
        id: 'trung-phat',
        label: 'Phát binh trừng phạt',
        effects: { army: -8, prestige: 8, copperCash: -60 },
      },
      {
        id: 'cang-bien',
        label: 'Tăng cường phòng thủ biển',
        effects: { navy: 5, copperCash: -80 },
      },
      {
        id: 'thuong-luong',
        label: 'Mở buôn bán để hoá giải',
        effects: { copperCash: 100, prestige: -3 },
      },
    ],
  },
  {
    id: 'mua-mat',
    yearStart: 1428,
    yearEnd: 1460,
    title: 'Mùa màng thất thường',
    description: 'Cả khu vực trải qua một mùa gặt kém, sắc lệnh phân phối lúa gạo đang được bàn bạc.',
    choices: [
      {
        id: 'mo-kho',
        label: 'Mở kho phát chẩn',
        effects: { rice: -120, stability: 8 },
      },
      {
        id: 'ban-lua',
        label: 'Bán lúa lấy tiền đồng',
        effects: { rice: -60, copperCash: 90, stability: -4 },
      },
    ],
  },
  {
    id: 'su-gia-lan-xang',
    yearStart: 1430,
    yearEnd: 1450,
    title: 'Sứ Lan Xang đề nghị liên minh',
    description:
      'Lan Xang muốn liên minh để cùng phòng che đất phía tây trước thế lực nhà Minh.',
    targetNations: ['daiviet', 'lanxang'],
    choices: [
      {
        id: 'chap-nhan',
        label: 'Chấp nhận liên minh',
        effects: { copperCash: -40, prestige: 6, stability: 4 },
      },
      {
        id: 'tu-choi',
        label: 'Giữ thái độ trung lập',
        effects: { prestige: -2, manpower: 30 },
      },
    ],
  },
];

export function pickEventForYear(state: GameState, nation: NationId, year = state.currentYear): GameEvent | undefined {
  const eligible = EVENTS.filter(
    (e) =>
      year >= e.yearStart &&
      year <= e.yearEnd &&
      (!e.targetNations || e.targetNations.includes(nation))
  );
  if (eligible.length === 0) return undefined;
  const roll = Math.random();
  if (roll > 0.45) return undefined;
  return eligible[Math.floor(Math.random() * eligible.length)];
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

export function applyEventEffects(
  state: GameState,
  nation: NationId,
  event: GameEvent,
  choiceId: string
): void {
  const choice = event.choices.find((c) => c.id === choiceId);
  if (!choice || !canChooseEventChoice(state, nation, event, choiceId)) return;
  const ns = state.nations[nation];

  if (choice.effects.copperCash) ns.resources.copperCash = Math.max(0, ns.resources.copperCash + choice.effects.copperCash);
  if (choice.effects.rice) ns.resources.rice = Math.max(0, ns.resources.rice + choice.effects.rice);
  if (choice.effects.manpower) ns.resources.manpower = Math.max(0, ns.resources.manpower + choice.effects.manpower);
  if (choice.effects.prestige) ns.resources.prestige += choice.effects.prestige;
  if (choice.effects.stability) ns.stability = Math.max(0, Math.min(100, ns.stability + choice.effects.stability));
  if (choice.effects.army) ns.army = Math.max(5, ns.army + choice.effects.army);
  if (choice.effects.navy) ns.navy = Math.max(0, ns.navy + choice.effects.navy);

  state.history.push({
    year: state.currentYear,
    text: `Sự kiện "${event.title}": ${ns.name} chọn "${choice.label}".`,
  });
}
