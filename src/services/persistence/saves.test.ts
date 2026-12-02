import { describe, expect, it } from "vitest";
import { createNewGame } from "../../engine/setup";
import { applyCommand } from "../../engine/commands";
import {
  AUTOSAVE_SLOT,
  SAVE_SCHEMA_VERSION,
  deleteSave,
  deserializeSave,
  listSaves,
  loadGame,
  saveGame,
  serializeSave,
  type StorageLike,
} from "./saves";

function memoryStorage(): StorageLike & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => void data.set(key, value),
    removeItem: (key) => void data.delete(key),
  };
}

const game = () => createNewGame(["Ragnar", "Astrid", "Bjorn"], () => 0.3);

describe("Save games (D-026)", () => {
  it("round-trips the complete game state, including deck order and history", () => {
    let state = game();
    state = applyCommand(state, { type: "endTurn", playerId: state.players[state.activePlayerIndex].id }).state;

    const restored = deserializeSave(serializeSave(state)).state;

    expect(restored).toEqual(state);
    expect(restored.settlementEventDeck.map((c) => c.id)).toEqual(state.settlementEventDeck.map((c) => c.id));
    expect(restored.history).toHaveLength(1);
  });

  it("records the schema version and a readable label", () => {
    const file = deserializeSave(serializeSave(game(), new Date("2026-12-01T18:00:00Z")));

    expect(file.schemaVersion).toBe(SAVE_SCHEMA_VERSION);
    expect(file.savedAt).toBe("2026-12-01T18:00:00.000Z");
    expect(file.label).toMatch(/^Round 1 · .+ to play · 3 clans$/);
  });

  it("refuses damaged files, non-NORTHMEN data and saves from a newer version", () => {
    expect(() => deserializeSave("{not json")).toThrow(/damaged/);
    expect(() => deserializeSave(JSON.stringify({ hello: "world" }))).toThrow(/not a NORTHMEN save/);
    const newer = JSON.parse(serializeSave(game()));
    newer.schemaVersion = SAVE_SCHEMA_VERSION + 1;
    expect(() => deserializeSave(JSON.stringify(newer))).toThrow(/newer version/);
  });

  it("saves to and loads from named slots, and lists them", () => {
    const storage = memoryStorage();
    const state = game();
    saveGame(storage, AUTOSAVE_SLOT, state);
    saveGame(storage, "slot-2", state);

    expect(loadGame(storage, "slot-2")).toEqual(state);
    expect(listSaves(storage).map((s) => s.slot)).toEqual([AUTOSAVE_SLOT, "slot-2"]);
  });

  it("deletes a slot and reports an empty slot clearly", () => {
    const storage = memoryStorage();
    saveGame(storage, "slot-1", game());
    deleteSave(storage, "slot-1");

    expect(listSaves(storage)).toEqual([]);
    expect(() => loadGame(storage, "slot-1")).toThrow(/empty/);
  });

  it("skips an unreadable slot when listing", () => {
    const storage = memoryStorage();
    saveGame(storage, "slot-1", game());
    storage.setItem("northmen.save.slot-3", "garbage");

    expect(listSaves(storage).map((s) => s.slot)).toEqual(["slot-1"]);
  });

  it("a loaded game can be played on", () => {
    const storage = memoryStorage();
    saveGame(storage, AUTOSAVE_SLOT, game());
    const loaded = loadGame(storage, AUTOSAVE_SLOT);
    const result = applyCommand(loaded, { type: "endTurn", playerId: loaded.players[loaded.activePlayerIndex].id });

    expect(result.ok).toBe(true);
  });
});

describe("Schema 1 saves (regional storage) load into central stores (D-065)", () => {
  it("adds up each clan's regional stores and removes them from the regions", () => {
    const game = createNewGame(["A", "B", "C"], () => 0.5);
    const [p1, p2] = game.players.map((p) => p.id);
    const { stores: _stores, ...withoutStores } = game;
    const oldState = {
      ...withoutStores,
      regions: game.regions.map((r, i) => ({
        ...r,
        storage: i === 0 ? { [p1]: { timber: 2, iron: 1, provisions: 3, fish: 0, silver: 4 } } : i === 1 ? { [p1]: { timber: 5, iron: 0, provisions: 0, fish: 1, silver: 1 }, [p2]: { timber: 1, iron: 1, provisions: 1, fish: 1, silver: 1 } } : {},
      })),
    };
    const text = JSON.stringify({ schemaVersion: 1, savedAt: "2026-11-30T10:00:00.000Z", label: "old", state: oldState });
    const file = deserializeSave(text);
    expect(file.schemaVersion).toBe(2);
    expect(file.state.stores[p1]).toEqual({ timber: 7, iron: 1, provisions: 3, fish: 1, silver: 5 });
    expect(file.state.stores[p2]).toEqual({ timber: 1, iron: 1, provisions: 1, fish: 1, silver: 1 });
    expect(file.state.regions.every((r) => !("storage" in r))).toBe(true);
  });
});
