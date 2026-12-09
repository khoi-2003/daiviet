import { NATIONS, PROVINCES, START_YEAR, CAPITAL_PROVINCE } from '../data/nations';
import type { CourtProfile, DiplomaticState, GameState, NationId, NationState, ResourceState } from '../types';

export const SAVE_KEY = 'daiviet1428:saves';
export const GAME_STATE_VERSION = 12;

const OTHER_NATIONS: NationId[] = ['daiviet', 'minh', 'lanxang', 'khmer', 'champa'];

export function createCourtProfile(id: NationId): CourtProfile {
  const profiles: Record<NationId, CourtProfile> = {
    daiviet: {
      rulerName: 'Lê Lợi', rulerTitle: 'Hoàng đế',
      traits: { military: 88, politics: 82, economy: 66, wisdom: 86, ambition: 76, benevolence: 72, suspicion: 48, decisiveness: 84 },
      ministers: [
        { id: 'dv-marshal', name: 'Nguyễn Xí', role: 'military', skill: 88, loyalty: 82, ambition: 58, integrity: 78, historical: true },
        { id: 'dv-finance', name: 'Thượng thư Hộ bộ', role: 'finance', skill: 76, loyalty: 86, ambition: 42, integrity: 84 },
        { id: 'dv-interior', name: 'Nguyễn Trãi', role: 'interior', skill: 92, loyalty: 94, ambition: 28, integrity: 96, historical: true },
        { id: 'dv-envoy', name: 'Quan Đại hành nhân', role: 'diplomacy', skill: 74, loyalty: 88, ambition: 46, integrity: 82 },
      ], longTermGoal: 'stability',
    },
    minh: {
      rulerName: 'Minh Tuyên Tông', rulerTitle: 'Hoàng đế',
      traits: { military: 78, politics: 91, economy: 88, wisdom: 90, ambition: 72, benevolence: 55, suspicion: 70, decisiveness: 74 },
      ministers: [
        { id: 'minh-marshal', name: 'Binh bộ Thượng thư', role: 'military', skill: 84, loyalty: 76, ambition: 66, integrity: 68 },
        { id: 'minh-finance', name: 'Hộ bộ Thượng thư', role: 'finance', skill: 91, loyalty: 84, ambition: 48, integrity: 86 },
        { id: 'minh-interior', name: 'Lại bộ Thượng thư', role: 'interior', skill: 86, loyalty: 78, ambition: 62, integrity: 74 },
        { id: 'minh-envoy', name: 'Lễ bộ Thượng thư', role: 'diplomacy', skill: 88, loyalty: 82, ambition: 52, integrity: 88 },
      ], longTermGoal: 'influence',
    },
    lanxang: {
      rulerName: 'Vua Lan Xang', rulerTitle: 'Quốc vương',
      traits: { military: 68, politics: 72, economy: 64, wisdom: 70, ambition: 58, benevolence: 76, suspicion: 42, decisiveness: 62 },
      ministers: [
        { id: 'lx-marshal', name: 'Tổng chỉ huy voi chiến', role: 'military', skill: 76, loyalty: 80, ambition: 44, integrity: 76 },
        { id: 'lx-finance', name: 'Quan coi quốc khố', role: 'finance', skill: 68, loyalty: 86, ambition: 38, integrity: 82 },
        { id: 'lx-interior', name: 'Quan coi dân chính', role: 'interior', skill: 72, loyalty: 82, ambition: 40, integrity: 80 },
        { id: 'lx-envoy', name: 'Sứ thần trưởng', role: 'diplomacy', skill: 70, loyalty: 88, ambition: 42, integrity: 84 },
      ], longTermGoal: 'stability',
    },
    khmer: {
      rulerName: 'Quốc vương Khmer', rulerTitle: 'Quốc vương',
      traits: { military: 72, politics: 70, economy: 82, wisdom: 74, ambition: 68, benevolence: 52, suspicion: 62, decisiveness: 70 },
      ministers: [
        { id: 'kh-marshal', name: 'Tổng quản quân vụ', role: 'military', skill: 78, loyalty: 72, ambition: 62, integrity: 66 },
        { id: 'kh-finance', name: 'Quan coi thủy lợi', role: 'finance', skill: 88, loyalty: 82, ambition: 44, integrity: 84 },
        { id: 'kh-interior', name: 'Quan coi hoàng thành', role: 'interior', skill: 74, loyalty: 76, ambition: 58, integrity: 72 },
        { id: 'kh-envoy', name: 'Sứ thần hoàng gia', role: 'diplomacy', skill: 72, loyalty: 80, ambition: 46, integrity: 78 },
      ], longTermGoal: 'prosperity',
    },
    champa: {
      rulerName: 'Vua Champa', rulerTitle: 'Quốc vương',
      traits: { military: 82, politics: 68, economy: 72, wisdom: 74, ambition: 78, benevolence: 48, suspicion: 66, decisiveness: 82 },
      ministers: [
        { id: 'cp-marshal', name: 'Đại tướng thủy bộ', role: 'military', skill: 86, loyalty: 78, ambition: 70, integrity: 64 },
        { id: 'cp-finance', name: 'Quan coi thương cảng', role: 'finance', skill: 82, loyalty: 82, ambition: 54, integrity: 76 },
        { id: 'cp-interior', name: 'Quan coi nội chính', role: 'interior', skill: 70, loyalty: 74, ambition: 62, integrity: 68 },
        { id: 'cp-envoy', name: 'Sứ thần vương quốc', role: 'diplomacy', skill: 78, loyalty: 84, ambition: 48, integrity: 82 },
      ], longTermGoal: 'expansion',
    },
  };
  const profile = JSON.parse(JSON.stringify(profiles[id])) as CourtProfile;
  profile.governmentModel = 'chancellor';
  profile.chiefMinister = {
    id: id + '-chief',
    name: id === 'daiviet' ? 'Lê Sát' : 'Đại thần phụ chính',
    role: 'interior',
    skill: id === 'daiviet' ? 86 : 72,
    loyalty: 82,
    ambition: 62,
    integrity: 74,
    office: id === 'daiviet' ? 'Tả tướng quốc / Tể tướng' : 'Tể tướng / Đại thần phụ chính',
    historical: id === 'daiviet',
    branch: 'civil',
  };
  profile.ministers = [
    { id: id + '-personnel', name: 'Quan phụ trách nhân sự', role: 'personnel', skill: 72, loyalty: 76, ambition: 48, integrity: 74, office: 'Thượng thư Lại bộ', branch: 'civil' },
    { id: id + '-finance', name: 'Quan coi quốc khố', role: 'finance', skill: 76, loyalty: 82, ambition: 42, integrity: 84, office: 'Thượng thư Hộ bộ', branch: 'civil' },
    { id: id + '-rites', name: 'Quan coi lễ nghi', role: 'rites', skill: 74, loyalty: 80, ambition: 40, integrity: 82, office: 'Thượng thư Lễ bộ', branch: 'civil' },
    { id: id + '-military', name: 'Nguyễn Xí', role: 'military', skill: 82, loyalty: 82, ambition: 58, integrity: 76, historical: true, office: 'Thượng thư Binh bộ', branch: 'military' },
    { id: id + '-justice', name: 'Quan coi hình luật', role: 'justice', skill: 72, loyalty: 78, ambition: 44, integrity: 80, office: 'Thượng thư Hình bộ', branch: 'civil' },
    { id: id + '-works', name: 'Quan coi công trình', role: 'works', skill: 70, loyalty: 80, ambition: 42, integrity: 78, office: 'Thượng thư Công bộ', branch: 'civil' },
    { id: id + '-interior', name: 'Quan nội chính', role: 'interior', skill: 78, loyalty: 78, ambition: 52, integrity: 72, office: 'Quan phụ trách nội chính', branch: 'civil' },
    { id: id + '-envoy', name: 'Sứ thần trưởng', role: 'diplomacy', skill: 74, loyalty: 88, ambition: 46, integrity: 82, office: 'Quan phụ trách bang giao', branch: 'civil' },
  ];
  return profile;
}

function buildNationState(id: NationId): NationState {
  const def = NATIONS.find((n) => n.id === id)!;
  return {
    id,
    name: def.name,
    colorKey: def.colorKey,
    resources: {
      copperCash: def.base.copperCash,
      silver: def.base.silver,
      rice: def.base.rice,
      manpower: def.base.manpower,
      prestige: def.base.prestige,
      wood: 35,
      iron: 18,
      horses: 8,
      cloth: 20,
      fish: 15,
    },
    army: def.base.army,
    navy: def.base.navy,
    stability: def.base.stability,
    warExhaustion: 0,
    aiAggression: def.aiAggression,
    court: createCourtProfile(id),
  };
}

export function createNewGame(playerNation: NationId, mode: 'historical' | 'sandbox' = 'historical', campaignEra: 1428 | 1460 = 1428, difficulty: 'easy' | 'normal' | 'hard' = 'normal'): GameState {
  const nations = {} as Record<NationId, NationState>;
  for (const id of OTHER_NATIONS) nations[id] = buildNationState(id);

  const provinceOwners: Record<string, NationId> = {};
  for (const p of PROVINCES) provinceOwners[p.id] = p.owner;

  const provinceArmies: Record<string, number> = Object.fromEntries(PROVINCES.map((province) => [province.id, 0]));
  for (const nationId of OTHER_NATIONS) {
    const owned = PROVINCES.filter((province) => province.owner === nationId);
    if (owned.length === 0) continue;
    const configuredCapital = CAPITAL_PROVINCE[nationId];
    const capitalId = owned.some((province) => province.id === configuredCapital) ? configuredCapital : owned[0].id;
    const totalArmy = nations[nationId].army;
    if (owned.length === 1) {
      provinceArmies[owned[0].id] = totalArmy;
      continue;
    }
    const capitalShare = Math.round(totalArmy * 0.6 * 10) / 10;
    provinceArmies[capitalId] = capitalShare;
    const otherProvinces = owned.filter((province) => province.id !== capitalId);
    let remaining = totalArmy - capitalShare;
    otherProvinces.forEach((province, index) => {
      const share = index === otherProvinces.length - 1
        ? remaining
        : Math.round((remaining / (otherProvinces.length - index)) * 10) / 10;
      provinceArmies[province.id] = share;
      remaining -= share;
    });
  }

  if (playerNation === 'daiviet' && campaignEra === 1460) {
    const court = nations.daiviet.court!;
    court.rulerName = 'Lê Thánh Tông';
    court.rulerTitle = 'Hoàng đế';
    court.traits = { military: 76, politics: 94, economy: 88, wisdom: 96, ambition: 82, benevolence: 70, suspicion: 42, decisiveness: 90 };
    court.longTermGoal = 'stability';
  }

  const localGovernors: NonNullable<GameState['localGovernors']> = {};
  const provinceAdministration: NonNullable<GameState['provinceAdministration']> = {};
  for (const [index, province] of PROVINCES.entries()) {
    const governorName = provinceOwners[province.id] === 'daiviet'
      ? ['Nguyễn Văn An', 'Trần Công', 'Lê Bá', 'Phạm Hữu', 'Đỗ Cảnh'][index % 5]
      : ['Quan trấn thủ', 'Đại thần địa phương', 'Tướng giữ thành'][index % 3];
    localGovernors[province.id] = {
      id: 'governor-' + province.id,
      provinceId: province.id,
      name: governorName,
      office: province.isCapital ? 'Quan coi kinh thành' : province.fortLevel > 0 ? 'Thành thủ úy / quan trấn thủ' : campaignEra < 1466 ? 'An phủ sứ / quan cai trị lộ' : 'Tri phủ / quan cai trị địa phương',
      civilSkill: 55 + (index * 7 % 35),
      militarySkill: 48 + (index * 11 % 42),
      integrity: 55 + (index * 5 % 40),
      loyalty: 60 + (index * 3 % 35),
      ambition: 25 + (index * 9 % 55),
      threeTy: {
        thuaTuyen: { name: 'Thừa tuyên sứ ' + governorName, skill: 55 + (index * 7 % 35) },
        doTongBinh: { name: 'Đô tổng binh ' + governorName, skill: 48 + (index * 11 % 42) },
        hienSat: { name: 'Hiến sát ' + governorName, skill: 60 + (index * 5 % 35) },
      },
    };
    provinceAdministration[province.id] = { taxRate: 10, order: 65, prosperity: 55, corruption: 20 };
  }

  const diplomacy: Record<string, DiplomaticState> = {};
  for (let i = 0; i < OTHER_NATIONS.length; i++) {
    for (let j = i + 1; j < OTHER_NATIONS.length; j++) {
      const a = OTHER_NATIONS[i];
      const b = OTHER_NATIONS[j];
      diplomacy[`${a}|${b}`] = {
        relation: a === 'daiviet' && b === 'minh' ? 'truce' : 'peace',
        truceUntilYear: a === 'daiviet' && b === 'minh' ? campaignEra + 5 : undefined,
      };
    }
  }

  return {
    version: GAME_STATE_VERSION,
    savedAt: Date.now(),
    mode,
    campaignEra,
    difficulty,
    rulerStatus: 'healthy',
    triggeredEvents: [],
    courtModel: 'auto',
    currentYear: campaignEra,
    currentMonth: 1,
    playerNation,
    nations,
    provinceOwners,
    provinceArmies,
    provinceBuildings: Object.fromEntries(PROVINCES.map((province) => [province.id, []])),
    provinceConstruction: {},
    provinceEconomy: Object.fromEntries(PROVINCES.map((province) => [province.id, {
      population: Math.round(province.baseManpower * 18 + province.baseTax * 35),
      arableLand: Math.round((province.baseTax + province.baseManpower * 0.7) * (province.terrain === 'river_delta' || province.terrain === 'plains' ? 1.25 : 0.65)),
      fertility: province.terrain === 'river_delta' ? 88 : province.terrain === 'plains' ? 76 : province.terrain === 'hills' ? 58 : province.terrain === 'coast' ? 62 : 42,
      riceReserve: 0,
    }])),
    technologies: {},
    ministryPolicies: {},
    localGovernors,
    provinceAdministration,
    administrativeReform: campaignEra >= 1471 ? 'thirteen-circuits' : campaignEra >= 1466 ? 'twelve-circuits' : 'five-circuits',
    mapDetailLevel: 'regional',
    diplomacy,
    history: [
      {
        year: campaignEra,
        text: campaignEra === 1428
          ? `Lê Lợi lên ngôi, khai quốc Đại Việt. Người chơi cai trị ${NATIONS.find((n) => n.id === playerNation)!.name}.`
          : `Chiến dịch bắt đầu năm 1460 dưới triều Lê Thánh Tông. Người chơi cai trị ${NATIONS.find((n) => n.id === playerNation)!.name}.`,
      },
    ],
  };
}

export function relationKey(a: NationId, b: NationId): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export function areAtWar(state: GameState, a: NationId, b: NationId): boolean {
  return state.diplomacy[relationKey(a, b)]?.relation === 'war';
}

export function provincesOf(state: GameState, nation: NationId): string[] {
  return Object.entries(state.provinceOwners)
    .filter(([, owner]) => owner === nation)
    .map(([id]) => id);
}

export function capitalOf(state: GameState, nation: NationId): string | undefined {
  const owned = provincesOf(state, nation);
  return owned.includes(CAPITAL_PROVINCE[nation]) ? CAPITAL_PROVINCE[nation] : owned[0];
}

export function sumResources(provinces: string[]): ResourceState {
  let copperCash = 0;
  let rice = 0;
  let manpower = 0;
  for (const id of provinces) {
    const p = PROVINCES.find((pr) => pr.id === id);
    if (!p) continue;
    copperCash += p.baseTax * 10;
    rice += p.baseTax + p.baseManpower;
    manpower += p.baseManpower;
  }
  return { copperCash, silver: 0, rice, manpower, prestige: 0 };
}
