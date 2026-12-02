import { describe, expect, it } from "vitest";
import { createNewGame } from "./setup";
import { applyCommand } from "./commands";
import type { GameState } from "./types";

/** The active clan has 4 warriors in Møre (main Village) and plenty of stores; others far away. */
function world() {
  const base = createNewGame(["A", "B", "C"], () => 0.5);
  const me = base.players[base.activePlayerIndex].id;
  const others = base.players.filter((p) => p.id !== me).map((p) => p.id);
  const owner: Record<string, string> = { more: me, kyiv: others[0], pereiaslav: others[1] };
  const state: GameState = {
    ...base,
    territories: base.territories.map((t) => ({ ...t, ownerId: owner[t.id] })),
    settlements: [
      { id: "main", ownerId: me, territoryId: "more", level: "village", isMainSettlement: true },
      { id: "o1", ownerId: others[0], territoryId: "kyiv", level: "village", isMainSettlement: true },
      { id: "o2", ownerId: others[1], territoryId: "pereiaslav", level: "village", isMainSettlement: true },
    ],
    armies: [
      { id: "army", ownerId: me, territoryId: "more", warriorCount: 4 },
      { id: "o1a", ownerId: others[0], territoryId: "kyiv", warriorCount: 3 },
      { id: "o2a", ownerId: others[1], territoryId: "pereiaslav", warriorCount: 3 },
    ],
    ports: [],
    longboats: [],
    stores: { ...base.stores, [me]: { timber: 10, iron: 10, provisions: 10, fish: 0, silver: 10 } },
  };
  return { state, me };
}

describe("Sending part of an army (§6: armies may split)", () => {
  it("marches only the chosen warriors; the rest stay behind as their own army", () => {
    const { state, me } = world();
    const result = applyCommand(state, { type: "march", playerId: me, armyId: "army", route: ["more", "sogn"], warriors: 1 });
    expect(result.ok).toBe(true);
    const mine = result.state.armies.filter((a) => a.ownerId === me);
    expect(mine.find((a) => a.territoryId === "more")?.warriorCount).toBe(3);
    expect(mine.find((a) => a.territoryId === "sogn")?.warriorCount).toBe(1);
    // D-064: one army moved, one Provision paid.
    expect(result.state.stores[me].provisions).toBe(9);
  });

  it("sending all warriors moves the army as before", () => {
    const { state, me } = world();
    const result = applyCommand(state, { type: "march", playerId: me, armyId: "army", route: ["more", "sogn"], warriors: 4 });
    expect(result.state.armies.filter((a) => a.ownerId === me)).toEqual([expect.objectContaining({ id: "army", territoryId: "sogn", warriorCount: 4 })]);
  });

  it("refuses an impossible number", () => {
    const { state, me } = world();
    expect(applyCommand(state, { type: "march", playerId: me, armyId: "army", route: ["more", "sogn"], warriors: 5 }).ok).toBe(false);
    expect(applyCommand(state, { type: "march", playerId: me, armyId: "army", route: ["more", "sogn"], warriors: 0 }).ok).toBe(false);
  });

  it("the warriors left behind can build: an Outpost needs only one warrior present", () => {
    const { state, me } = world();
    const owned: GameState = { ...state, territories: state.territories.map((t) => (t.id === "sogn" ? { ...t, ownerId: me } : t)), armies: state.armies.map((a) => (a.id === "army" ? { ...a, territoryId: "sogn" } : a)) };
    const split = applyCommand(owned, { type: "march", playerId: me, armyId: "army", route: ["sogn", "hordaland"], warriors: 3 });
    expect(split.ok).toBe(true);
    const built = applyCommand(split.state, { type: "buildOutpost", playerId: me, territoryId: "sogn" });
    expect(built.ok, built.ok ? "" : built.reason).toBe(true);
  });
});

describe("Several armies of one clan in a territory defend together", () => {
  it("an attack on a territory holding two of the defender's armies fights them as one", () => {
    const { state, me } = world();
    const foe = state.players.find((p) => p.id !== me)!.id;
    const setup: GameState = {
      ...state,
      armies: [...state.armies, { id: "f1", ownerId: foe, territoryId: "sogn", warriorCount: 1 }, { id: "f2", ownerId: foe, territoryId: "sogn", warriorCount: 2 }],
      territories: state.territories.map((t) => (t.id === "sogn" ? { ...t, ownerId: foe } : t)),
    };
    const result = applyCommand(setup, { type: "march", playerId: me, armyId: "army", route: ["more", "sogn"] });
    expect(result.ok).toBe(true);
    const defending = result.state.armies.filter((a) => a.ownerId === foe && a.territoryId === "sogn");
    expect(defending).toHaveLength(1);
    expect(defending[0].warriorCount).toBe(3);
    expect(result.state.pendingBattle?.defendingArmyId).toBe(defending[0].id);
  });
});
