import { GAME_STATE_VERSION, SAVE_KEY } from './state';
import type { GameState } from '../types';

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
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeSlots(slots: SaveSlot[]): void {
  localStorage.setItem(SAVE_KEY, JSON.stringify(slots));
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
    id: existing?.id ?? crypto.randomUUID(),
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
  if (slot.data.version === GAME_STATE_VERSION) return slot.data;

  // Migrate older saves to the current currency and province-building schema.
  if (slot.data.version === 1 || slot.data.version === 2) {
    const legacy = slot.data as GameState & {
      nations: Record<string, GameState['nations'][keyof GameState['nations']] & {
        resources: GameState['nations'][keyof GameState['nations']]['resources'] & { gold?: number };
      }>;
    };

    if (slot.data.version === 1) {
      for (const nation of Object.values(legacy.nations)) {
        const oldGold = nation.resources.gold ?? 0;
        nation.resources.copperCash = oldGold * 10;
        nation.resources.silver = nation.resources.silver ?? Math.max(5, Math.round(oldGold * 0.05));
        delete nation.resources.gold;
      }
    }

    legacy.provinceBuildings = Object.fromEntries(
      Object.keys(legacy.provinceOwners).map((provinceId) => [provinceId, []]),
    );
    legacy.version = GAME_STATE_VERSION;
    return legacy;
  }

  return undefined;
}

export function deleteSave(slotId: string): void {
  writeSlots(readSlots().filter((s) => s.id !== slotId));
}
