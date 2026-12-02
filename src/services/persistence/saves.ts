/**
 * Save games (D-026, architecture §7).
 *
 * - The whole canonical GameState is saved, including hidden information
 *   (deck order, discard piles) and history.
 * - Every save carries a schema version so older saves can be migrated.
 * - Storage is injected (anything with getItem/setItem/removeItem), so the
 *   browser uses localStorage now and desktop/online versions can supply
 *   their own storage later.
 *
 * Not yet saved: the random-number state. Dice rolls after loading are not a
 * replay of the original game (architecture §5; to do with online play).
 */
import type { GameState } from "../../engine/types";
import { centralizeRegionalStores } from "../../systems/resources/stores";

/** 2: central stores (D-065). Schema-1 saves are migrated on load. */
export const SAVE_SCHEMA_VERSION = 2;
export const AUTOSAVE_SLOT = "autosave";
export const MANUAL_SLOTS = ["slot-1", "slot-2", "slot-3"] as const;
const KEY_PREFIX = "northmen.save.";

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface SaveFile {
  schemaVersion: number;
  savedAt: string;
  /** Short description shown in the load list. */
  label: string;
  state: GameState;
}

export interface SaveSummary {
  slot: string;
  savedAt: string;
  label: string;
  round: number;
  activeClan: string;
}

/** A label like "Round 4 · Astrid to play · 3 clans". */
export function describeState(state: GameState): string {
  const active = state.players[state.activePlayerIndex]?.name ?? "?";
  const alive = state.players.filter((p) => !p.eliminated).length;
  return state.gameOver
    ? `Finished · Round ${state.gameOver.round}`
    : `Round ${state.round} · ${active} to play · ${alive} clans`;
}

export function serializeSave(state: GameState, now: Date = new Date()): string {
  const file: SaveFile = {
    schemaVersion: SAVE_SCHEMA_VERSION,
    savedAt: now.toISOString(),
    label: describeState(state),
    state,
  };
  return JSON.stringify(file);
}

/**
 * Reads a save. Rejects anything that is not a NORTHMEN save, and saves from
 * a newer schema. Older schemas would be migrated here as the format evolves.
 */
export function deserializeSave(text: string): SaveFile {
  let file: SaveFile;
  try {
    file = JSON.parse(text) as SaveFile;
  } catch {
    throw new Error("This save is damaged and cannot be read.");
  }
  if (!file || typeof file !== "object" || typeof file.schemaVersion !== "number" || !file.state) {
    throw new Error("This is not a NORTHMEN save.");
  }
  if (file.schemaVersion > SAVE_SCHEMA_VERSION) {
    throw new Error("This save was made by a newer version of NORTHMEN.");
  }
  const s = file.state;
  if (!Array.isArray(s.players) || !Array.isArray(s.territories) || !Array.isArray(s.regions) || typeof s.round !== "number") {
    throw new Error("This save is missing game data.");
  }
  // Schema 1 kept resources per region; D-065 moved them into one store per clan.
  if (file.schemaVersion < 2) file = { ...file, schemaVersion: 2, state: centralizeRegionalStores(file.state) };
  return file;
}

/** Returns the browser's storage when available; storage can be blocked, so this never throws. */
export function browserStorage(): StorageLike | null {
  try {
    const storage = globalThis.localStorage;
    const probe = `${KEY_PREFIX}probe`;
    storage.setItem(probe, "1");
    storage.removeItem(probe);
    return storage;
  } catch {
    return null;
  }
}

export function saveGame(storage: StorageLike, slot: string, state: GameState, now?: Date): void {
  storage.setItem(KEY_PREFIX + slot, serializeSave(state, now));
}

export function loadGame(storage: StorageLike, slot: string): GameState {
  const text = storage.getItem(KEY_PREFIX + slot);
  if (!text) throw new Error("This slot is empty.");
  return deserializeSave(text).state;
}

export function deleteSave(storage: StorageLike, slot: string): void {
  storage.removeItem(KEY_PREFIX + slot);
}

/** Lists the autosave and the manual slots that hold a readable save. */
export function listSaves(storage: StorageLike): SaveSummary[] {
  const summaries: SaveSummary[] = [];
  for (const slot of [AUTOSAVE_SLOT, ...MANUAL_SLOTS]) {
    const text = storage.getItem(KEY_PREFIX + slot);
    if (!text) continue;
    try {
      const file = deserializeSave(text);
      summaries.push({
        slot,
        savedAt: file.savedAt,
        label: file.label,
        round: file.state.round,
        activeClan: file.state.players[file.state.activePlayerIndex]?.name ?? "?",
      });
    } catch {
      // Skip unreadable saves rather than failing the whole list.
    }
  }
  return summaries;
}
