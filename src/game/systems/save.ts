import { createCourtProfile, GAME_STATE_VERSION, SAVE_KEY } from './state';
import { CAPITAL_PROVINCE, PROVINCES } from '../data/nations';
import type { GameState, NationId } from '../types';

export interface SaveSlot {
  id: string;
  name: string;
  savedAt: number;
  year: number;
  playerNation: string;
  data: GameState;
}

function readSlots(): SaveSlot[] {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SaveSlot[];
    return Array.isArray(parsed) ? parsed.filter((slot) => slot && typeof slot.id === 'string' && slot.data && typeof slot.data === 'object') : [];
  } catch {
    return [];
  }
}

function writeSlots(slots: SaveSlot[]): void {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(slots));
  } catch (error) {
    const reason = error instanceof Error ? error.message : 'Không rõ nguyên nhân';
    throw new Error(`Không thể ghi bản lưu. Hãy kiểm tra dung lượng bộ nhớ trình duyệt hoặc quyền lưu trữ. (${reason})`);
  }
}

export function listSaves(): SaveSlot[] {
  return readSlots().sort((a, b) => b.savedAt - a.savedAt);
}

export function saveGame(state: GameState, slotName: string): SaveSlot {
  const slots = readSlots();
  const existing = slots.find((s) => s.name === slotName);
  const snapshot: GameState = JSON.parse(JSON.stringify(state));
  snapshot.savedAt = Date.now();
  snapshot.version = GAME_STATE_VERSION;

  const slot: SaveSlot = {
    id: existing?.id ?? (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `save-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`),
    name: slotName,
    savedAt: snapshot.savedAt,
    year: snapshot.currentYear,
    playerNation: snapshot.playerNation,
    data: snapshot,
  };

  const next = existing ? slots.map((s) => (s.id === existing.id ? slot : s)) : [...slots, slot];
  writeSlots(next);
  return slot;
}

export function loadGame(slotId: string): GameState | undefined {
  const slot = readSlots().find((s) => s.id === slotId);
  if (!slot) return undefined;
  if (slot.data.version === GAME_STATE_VERSION) {
    // Optional systems were added without changing the core save format; normalize them on load.
    slot.data.provinceConstruction ??= {};
    slot.data.provinceBuildings ??= Object.fromEntries(Object.keys(slot.data.provinceOwners ?? {}).map((id) => [id, []]));
    slot.data.technologies ??= {};
    slot.data.ministryPolicies ??= {};
    slot.data.triggeredEvents ??= [];
    slot.data.history ??= [];
    return slot.data;
  }

  // Migrate older saves to the current currency and province-building schema.
  if (slot.data.version >= 1 && slot.data.version < GAME_STATE_VERSION) {
    const legacy = slot.data as unknown as Omit<GameState, 'nations' | 'provinceArmies' | 'provinceBuildings' | 'mode' | 'triggeredEvents' | 'courtModel' | 'campaignEra' | 'difficulty' | 'rulerJourney' | 'rulerStatus'> & {
      nations: Record<string, {
        army: number;
        resources: { gold?: number; copperCash: number; silver: number; wood?: number; iron?: number; horses?: number; cloth?: number; fish?: number };
        court?: GameState['nations'][NationId]['court'];
      }>;
      provinceArmies?: Record<string, number>;
      provinceBuildings?: GameState['provinceBuildings'];
      mode?: GameState['mode'];
      triggeredEvents?: string[];
      courtModel?: GameState['courtModel'];
      campaignEra?: GameState['campaignEra'];
      difficulty?: GameState['difficulty'];
      rulerJourney?: GameState['rulerJourney'];
      rulerStatus?: GameState['rulerStatus'];
      localGovernors?: GameState['localGovernors'];
      provinceAdministration?: GameState['provinceAdministration'];
      administrativeReform?: GameState['administrativeReform'];
      mapDetailLevel?: GameState['mapDetailLevel'];
      pendingCrisis?: GameState['pendingCrisis'];
      socialEventCooldown?: number;
      technologies?: Record<string, number>;
      provinceConstruction?: GameState['provinceConstruction'];
      ministryPolicies?: GameState['ministryPolicies'];
      provinceEconomy?: GameState['provinceEconomy'];
    };

    if (slot.data.version === 1) {
      for (const nation of Object.values(legacy.nations)) {
        const oldGold = nation.resources.gold ?? 0;
        nation.resources.copperCash = oldGold * 10;
        nation.resources.silver = nation.resources.silver ?? Math.max(5, Math.round(oldGold * 0.05));
        delete nation.resources.gold;
      }
    }

    legacy.provinceBuildings = legacy.provinceBuildings ?? Object.fromEntries(
      Object.keys(legacy.provinceOwners).map((provinceId) => [provinceId, []]),
    );
    legacy.provinceEconomy = legacy.provinceEconomy ?? Object.fromEntries(PROVINCES.map((province) => [province.id, {
      population: Math.round(province.baseManpower * 18 + province.baseTax * 35),
      arableLand: Math.round((province.baseTax + province.baseManpower * 0.7) * (province.terrain === 'river_delta' || province.terrain === 'plains' ? 1.25 : 0.65)),
      fertility: province.terrain === 'river_delta' ? 88 : province.terrain === 'plains' ? 76 : province.terrain === 'hills' ? 58 : province.terrain === 'coast' ? 62 : 42,
      riceReserve: 0,
    }]));
    for (const nation of Object.values(legacy.nations)) {
      nation.resources.wood = nation.resources.wood ?? 35;
      nation.resources.iron = nation.resources.iron ?? 18;
      nation.resources.horses = nation.resources.horses ?? 8;
      nation.resources.cloth = nation.resources.cloth ?? 20;
      nation.resources.fish = nation.resources.fish ?? 15;
    }

    const provinceArmies: Record<string, number> = Object.fromEntries(
      Object.keys(legacy.provinceOwners).map((provinceId) => [provinceId, 0]),
    );
    for (const nationId of Object.keys(legacy.nations) as NationId[]) {
      const owned = PROVINCES.filter((province) => legacy.provinceOwners[province.id] === nationId);
      if (owned.length === 0) continue;
      const totalArmy = legacy.nations[nationId].army;
      const configuredCapital = CAPITAL_PROVINCE[nationId];
      const capitalId = owned.some((province) => province.id === configuredCapital) ? configuredCapital : owned[0].id;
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
    legacy.provinceArmies = legacy.provinceArmies ?? provinceArmies;
    for (const nationId of Object.keys(legacy.nations) as NationId[]) {
      const defaults = createCourtProfile(nationId);
      const existing = legacy.nations[nationId].court;
      if (!existing) {
        legacy.nations[nationId].court = defaults;
      } else {
        existing.chiefMinister = existing.chiefMinister ?? defaults.chiefMinister;
        const previousByRole = new Map(existing.ministers.map((minister) => [minister.role, minister]));
        existing.ministers = defaults.ministers.map((minister) => {
          const previous = previousByRole.get(minister.role);
          return previous
            ? { ...minister, ...previous, office: previous.office ?? minister.office, branch: previous.branch ?? minister.branch }
            : minister;
        });
      }
    }
    legacy.mode = legacy.mode ?? 'historical';
    legacy.triggeredEvents = legacy.triggeredEvents ?? [];
    legacy.courtModel = legacy.courtModel ?? 'auto';
    legacy.campaignEra = legacy.campaignEra ?? 1428;
    legacy.difficulty = legacy.difficulty ?? 'normal';
    legacy.rulerStatus = legacy.rulerStatus ?? 'healthy';
    legacy.localGovernors = legacy.localGovernors ?? Object.fromEntries(PROVINCES.map((province, index) => [province.id, { id: 'governor-' + province.id, provinceId: province.id, name: ['Nguyễn Văn An', 'Trần Công', 'Lê Bá', 'Phạm Hữu', 'Đỗ Cảnh'][index % 5], office: province.isCapital ? 'Quan coi kinh thành' : 'Tri phủ / quan trấn thủ', civilSkill: 60, militarySkill: 55, integrity: 65, loyalty: 70, ambition: 40, threeTy: { thuaTuyen: { name: 'Thừa tuyên sứ', skill: 60 }, doTongBinh: { name: 'Đô tổng binh', skill: 55 }, hienSat: { name: 'Hiến sát', skill: 65 } } }]));
    legacy.provinceAdministration = legacy.provinceAdministration ?? Object.fromEntries(PROVINCES.map((province) => [province.id, { taxRate: 10, order: 65, prosperity: 55, corruption: 20 }]));
    legacy.administrativeReform = legacy.administrativeReform ?? (legacy.currentYear >= 1471 ? 'thirteen-circuits' : legacy.currentYear >= 1466 ? 'twelve-circuits' : 'five-circuits');
    legacy.mapDetailLevel = legacy.mapDetailLevel ?? 'regional';
    legacy.pendingCrisis = legacy.pendingCrisis;
    legacy.socialEventCooldown = legacy.socialEventCooldown ?? 0;
    legacy.technologies = legacy.technologies ?? {};
    legacy.provinceConstruction = legacy.provinceConstruction ?? {};
    legacy.ministryPolicies = legacy.ministryPolicies ?? {};
    for (const nation of Object.values(legacy.nations)) {
      if (nation.court) {
        nation.court.examCandidates = nation.court.examCandidates ?? [];
        nation.court.pendingEdicts = nation.court.pendingEdicts ?? [];
        nation.court.governmentModel = nation.court.governmentModel ?? 'chancellor';
      }
    }
    legacy.version = GAME_STATE_VERSION;
    return legacy as GameState;
  }

  return undefined;
}

export function deleteSave(slotId: string): void {
  writeSlots(readSlots().filter((s) => s.id !== slotId));
}
