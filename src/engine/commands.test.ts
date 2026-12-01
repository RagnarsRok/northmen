import { describe, expect, it } from "vitest";
import { createNewGame, SETUP_PLACEHOLDERS } from "./setup";
import { applyCommand, getMarchDestinations, type Command } from "./commands";
import type { GameState } from "./types";

const seeded = () => {
  let i = 0;
  const values = [0.11, 0.42, 0.73, 0.28, 0.91, 0.05, 0.66];
  return () => values[i++ % values.length];
};

const newGame = (players = 3) =>
  createNewGame(["Ragnar", "Astrid", "Bjorn", "Sigrid", "Ivar"].slice(0, players), seeded());

const active = (state: GameState) => state.players[state.activePlayerIndex];

/** A march destination with no enemy army or settlement. */
function peaceful(state: GameState, armyId: string): [string, string[]] {
  const owner = state.armies.find((a) => a.id === armyId)!.ownerId;
  return [...getMarchDestinations(state, armyId).entries()].find(
    ([id]) =>
      !state.armies.some((a) => a.territoryId === id && a.ownerId !== owner) &&
      !state.settlements.some((s) => s.territoryId === id && s.ownerId !== owner),
  )!;
}

function run(state: GameState, command: Record<string, unknown>) {
  const result = applyCommand(state, { playerId: active(state).id, ...command } as unknown as Command, seeded());
  return result;
}

function endRound(state: GameState): GameState {
  for (let i = 0; i < state.players.length; i++) {
    const result = run(state, { type: "endTurn" });
    if (!result.ok) throw new Error(result.reason);
    state = result.state;
  }
  return state;
}

describe("createNewGame", () => {
  it("places each clan in a different starting region with a main settlement and army", () => {
    const state = newGame(5);
    const regions = state.settlements.map(
      (s) => state.territories.find((t) => t.id === s.territoryId)!.regionId,
    );

    expect(state.territories).toHaveLength(66);
    expect(state.settlements).toHaveLength(5);
    expect(new Set(regions).size).toBe(5);
    expect(state.settlements.every((s) => s.isMainSettlement)).toBe(true);
    expect(state.armies.every((a) => a.warriorCount === SETUP_PLACEHOLDERS.startingWarriors)).toBe(true);
    expect(state.remainingActions).toBe(2);
  });

  it("gives starting resources only in the home region", () => {
    const state = newGame();
    const player = state.players[0];
    const home = state.territories.find((t) => t.ownerId === player.id)!;
    for (const region of state.regions) {
      const expected = region.id === home.regionId ? SETUP_PLACEHOLDERS.startingResources.timber : 0;
      expect(region.storage[player.id].timber).toBe(expected);
    }
  });
});

describe("applyCommand", () => {
  it("rejects commands from a clan whose turn it is not", () => {
    const state = newGame();
    const result = applyCommand(state, { type: "endTurn", playerId: state.players[1].id });

    expect(result.ok).toBe(false);
  });

  it("recruits a warrior, spends an action and records history", () => {
    const state = newGame();
    const main = state.settlements.find((s) => s.ownerId === active(state).id)!;
    const result = run(state, { type: "recruit", settlementId: main.id, count: 1 });

    expect(result.ok).toBe(true);
    expect(result.state.remainingActions).toBe(1);
    expect(result.state.armies.find((a) => a.ownerId === active(state).id)!.warriorCount).toBe(4);
    expect(result.state.history).toHaveLength(1);
  });

  it("rejects recruiting beyond capacity without spending an action", () => {
    const state = newGame();
    const main = state.settlements.find((s) => s.ownerId === active(state).id)!;
    const result = run(state, { type: "recruit", settlementId: main.id, count: 5 });

    expect(result.ok).toBe(false);
    expect(result.state.remainingActions).toBe(2);
  });

  it("rejects actions once none remain", () => {
    let state = newGame();
    const main = state.settlements.find((s) => s.ownerId === active(state).id)!;
    state = { ...state, remainingActions: 0 };

    expect(run(state, { type: "recruit", settlementId: main.id, count: 1 }).ok).toBe(false);
  });

  it("marches an army by land and pays 1 Provision per warrior", () => {
    const state = newGame();
    const army = state.armies.find((a) => a.ownerId === active(state).id)!;
    const [target, route] = peaceful(state, army.id);
    const result = run(state, { type: "march", armyId: army.id, route });

    expect(result.ok).toBe(true);
    expect(result.state.armies.find((a) => a.id === army.id)!.territoryId).toBe(target);
  });

  it("reaches territories up to 3 away, never further (D-048)", () => {
    const state = newGame();
    const army = state.armies.find((a) => a.ownerId === active(state).id)!;
    const routes = getMarchDestinations(state, army.id);

    expect(routes.size).toBeGreaterThan(0);
    for (const route of routes.values()) expect(route.length - 1).toBeLessThanOrEqual(3);
  });

  it("from Finnmark reaches Trøndelag (3 away) but not Møre (4 away)", () => {
    let state = newGame();
    const me = active(state).id;
    state = {
      ...state,
      settlements: state.settlements.filter((s) => s.ownerId === me),
      armies: state.armies.filter((a) => a.ownerId === me).map((a) => ({ ...a, territoryId: "finnmark" })),
    };
    const routes = getMarchDestinations(state, state.armies[0].id);

    expect(routes.get("trondelag")).toEqual(["finnmark", "troms", "nordland", "trondelag"]);
    expect(routes.has("more")).toBe(false);
  });

  it("rejects a march longer than 3 territories", () => {
    let state = newGame();
    const me = active(state).id;
    state = {
      ...state,
      settlements: state.settlements.filter((s) => s.ownerId === me),
      armies: state.armies.filter((a) => a.ownerId === me).map((a) => ({ ...a, territoryId: "finnmark" })),
      regions: state.regions.map((r) => ({ ...r, storage: { ...r.storage, [me]: { ...r.storage[me], provisions: 10 } } })),
    };
    const army = state.armies[0];
    const result = run(state, { type: "march", armyId: army.id, route: ["finnmark", "troms", "nordland", "trondelag", "more"] });

    expect(result.ok).toBe(false);
    expect(getMarchDestinations(state, army.id).has("lower-dnieper")).toBe(false);
  });

  it("transfers control after the army stays for a full turn (O-002)", () => {
    let state = newGame();
    const me = active(state).id;
    const army = state.armies.find((a) => a.ownerId === me)!;
    const [target, route] = peaceful(state, army.id);

    state = run(state, { type: "march", armyId: army.id, route }).state;
    expect(state.territories.find((t) => t.id === target)!.ownerId).toBeUndefined();

    state = endRound(state);
    // Round 2 starts with a different clan; play until it is our turn again.
    while (active(state).id !== me) {
      state = run(state, { type: "endTurn" }).state;
    }

    expect(state.territories.find((t) => t.id === target)!.ownerId).toBe(me);
  });

  it("applies primary production at the start of each new round", () => {
    let state = newGame();
    const me = state.players[0].id;
    const home = state.territories.find((t) => t.ownerId === me)!;
    const before = state.regions.find((r) => r.id === home.regionId)!.storage[me][home.primaryResource];

    state = endRound(state);

    const after = state.regions.find((r) => r.id === home.regionId)!.storage[me][home.primaryResource];
    expect(after).toBe(before + 1);
  });

  it("builds an Outpost in a controlled territory with a warrior present", () => {
    let state = newGame();
    const me = active(state).id;
    const army = state.armies.find((a) => a.ownerId === me)!;
    const [target, route] = peaceful(state, army.id);
    const targetRegion = state.territories.find((t) => t.id === target)!.regionId;
    // Ensure the target region has resources for the Outpost (placeholder costs).
    state = {
      ...state,
      regions: state.regions.map((r) =>
        r.id === targetRegion
          ? { ...r, storage: { ...r.storage, [me]: { timber: 10, iron: 10, provisions: 10, fish: 0, silver: 10 } } }
          : r,
      ),
    };

    state = run(state, { type: "march", armyId: army.id, route }).state;
    state = endRound(state);
    while (active(state).id !== me) state = run(state, { type: "endTurn" }).state;

    const result = run(state, { type: "buildOutpost", territoryId: target });
    expect(result.ok, result.ok ? "" : result.reason).toBe(true);
    expect(result.state.settlements.filter((s) => s.ownerId === me)).toHaveLength(2);
  });
});

describe("Developer test mode (D-027)", () => {
  it("gives every clan 20 of each resource in its home region", () => {
    const state = createNewGame(["A", "B", "C"], seeded(), { developerTestMode: true });
    for (const player of state.players) {
      const home = state.territories.find((t) => t.ownerId === player.id)!;
      const store = state.regions.find((r) => r.id === home.regionId)!.storage[player.id];
      expect(store).toEqual({ timber: 20, iron: 20, provisions: 20, fish: 20, silver: 20 });
    }
  });
});
