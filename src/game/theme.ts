import type { NationId } from './types';

/** Earthy parchment / moss palette, tuned for a hand-drawn historical map. */
export const PALETTE = {
  parchmentLight: 0xf0e6cf,
  parchment: 0xe6d8b5,
  parchmentDark: 0xd8c79c,
  ink: 0x4a3826,
  inkFaded: 0x8a7355,
  sea: 0xbfd0c3,
  seaDark: 0xa8bfae,
  river: 0x7f9fa8,
  mountain: 0x8c7a5e,
  mountainShadow: 0x6e5e44,
  selected: 0xc0392b,
  hover: 0xffffff,
  nation: {
    daiviet: 0x7d9b5e,
    minh: 0xc2a36b,
    lanxang: 0xd9c08a,
    khmer: 0x9a8a5c,
    champa: 0xc08a5f,
  } as Record<NationId, number>,
};

export const NATION_LABEL: Record<NationId, string> = {
  daiviet: 'Đại Việt',
  minh: 'Nhà Minh',
  lanxang: 'Lan Xang',
  khmer: 'Khmer',
  champa: 'Champa',
};

export const TERRAIN_LABEL: Record<string, string> = {
  plains: 'Đồng bằng',
  hills: 'Đồi đồi',
  mountains: 'Núi',
  coast: 'Ven biển',
  river_delta: 'Đồng bằng sông',
};

export const RELATION_LABEL: Record<string, string> = {
  peace: 'Hoà bình',
  war: 'Chiến tranh',
  truce: 'Đình chiến',
  vassal: 'Chư hầu',
};
