import worldData from './worldmap.json';
import type { MountainRange, NationId, Province, River } from '../types';

export const MAP_WIDTH = worldData.mapWidth;
export const MAP_HEIGHT = worldData.mapHeight;

const toPoints = (list: readonly [number, number][]) => list.map(([x, y]) => ({ x, y }));

export const SEA_AREA = {
  polygon: toPoints(worldData.sea.polygon as [number, number][]),
};

export const CAPITAL_PROVINCE: Record<NationId, string> = {
  daiviet: 'thanglong',
  minh: 'beijing',
  lanxang: 'luangprabang',
  khmer: 'angkor',
  champa: 'vijaya',
};

interface NationDef {
  id: NationId;
  name: string;
  adjective: string;
  colorKey: string;
  capitalProvince: string;
  base: { copperCash: number; silver: number; rice: number; manpower: number; prestige: number; army: number; navy: number; stability: number };
  aiAggression: number;
  description: string;
}

export const NATIONS: NationDef[] = [
  {
    id: 'daiviet',
    name: 'Đại Việt',
    adjective: 'Đại Việt',
    colorKey: 'moss',
    capitalProvince: 'thanglong',
    base: { copperCash: 2200, silver: 35, rice: 320, manpower: 180, prestige: 30, army: 40, navy: 12, stability: 70 },
    aiAggression: 0.35,
    description:
      'Sau mười năm kháng chiến chống quân Minh, Lê Lợi lên ngôi, đặt quốc hiệu Đại Việt. Nước nhà vừa thống nhất, dân chúng mỏi mệt nhưng khí thế lên cao.',
  },
  {
    id: 'minh',
    name: 'Nhà Minh',
    adjective: 'Minh',
    colorKey: 'clay',
    capitalProvince: 'beijing',
    base: { copperCash: 9000, silver: 500, rice: 800, manpower: 600, prestige: 80, army: 150, navy: 60, stability: 60 },
    aiAggression: 0.55,
    description:
      'Đế quốc hùng mạnh phương Bắc sau khi rút khỏi Giao Chỉ, vẫn dòm ngược phương Nam. Sức mạnh của nó vượt xa các nước trong khu vực.',
  },
  {
    id: 'lanxang',
    name: 'Lan Xang',
    adjective: 'Lan Xang',
    colorKey: 'sand',
    capitalProvince: 'luangprabang',
    base: { copperCash: 1200, silver: 20, rice: 200, manpower: 110, prestige: 15, army: 25, navy: 2, stability: 65 },
    aiAggression: 0.3,
    description:
      'Vương quốc Triệu Voi rộng lớn ở thượng lưu Mê Kông, rừng núi trùng điệp, là hậu phương và cũng là láng giềng bất định của Đại Việt.',
  },
  {
    id: 'khmer',
    name: 'Khmer',
    adjective: 'Khmer',
    colorKey: 'olive',
    capitalProvince: 'angkor',
    base: { copperCash: 1600, silver: 25, rice: 260, manpower: 120, prestige: 20, army: 22, navy: 10, stability: 55 },
    aiAggression: 0.25,
    description:
      'Đế chế cũ của Angkor đang tàn lụi, nhưng vẫn giữ đồng bằng trù phú hạ lưu Mê Kông và con đường buôn bán biển.',
  },
  {
    id: 'champa',
    name: 'Champa',
    adjective: 'Champa',
    colorKey: 'rust',
    capitalProvince: 'vijaya',
    base: { copperCash: 1400, silver: 45, rice: 150, manpower: 90, prestige: 18, army: 20, navy: 18, stability: 60 },
    aiAggression: 0.5,
    description:
      'Vương quốc theo đạo Hindu ven biển Trung Phần, thuyền bè đông đúc, từ xưa thường đột kích vùng duyên hải phía nam Đại Việt.',
  },
];

export type ProvinceSeed = Province;

export const PROVINCES: Province[] = worldData.provinces.map((p) => ({
  id: p.id,
  name: p.name,
  owner: p.owner as NationId,
  terrain: p.terrain as Province['terrain'],
  center: { x: p.center[0], y: p.center[1] },
  polygon: toPoints(p.polygon as [number, number][]),
  baseTax: p.baseTax,
  baseManpower: p.baseManpower,
  fortLevel: p.fortLevel,
  isCapital: p.isCapital,
  neighbors: p.neighbors,
}));

export const RIVERS: River[] = worldData.rivers.map((r) => ({
  id: r.id,
  name: r.name,
  width: r.width,
  path: toPoints(r.path as [number, number][]),
}));

export const MOUNTAINS: MountainRange[] = worldData.mountains.map((m) => ({
  id: m.id,
  name: m.name,
  path: toPoints(m.path as [number, number][]),
  peaks: (m.peaks as [number, number, number][]).map(([x, y, height]) => ({ x, y, height })),
}));

export const PROVINCE_BY_ID: Record<string, Province> = Object.fromEntries(
  PROVINCES.map((p) => [p.id, p])
);

export const START_YEAR = 1428;
