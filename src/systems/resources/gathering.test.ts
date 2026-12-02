import { describe, expect, it } from "vitest";
import { createNewGame } from "../../engine/setup";
import { applyCommand } from "../../engine/commands";
import type { GameState } from "../../engine/types";
import { getEligibleGatheringRegions, previewGathering } from "./gathering";

/**
 * The active clan: main Village in Jutland (Denmark & Skåne); also controls
 * Rogaland and Hordaland (2 territories in Western & Southern Norway) and Sogn
 * is uncontrolled; one territory (Svealand) alone in Central Sweden.
 */
function realm(): { state: GameState; me: string } {
  const base = createNewGame(["A", "B", "C"], () => 0.5);
  const me = base.players[base.activePlayerIndex].id;
  const mine = new Set(["jutland", "rogaland", "hordaland", "svealand"]);
  const state: GameState = {
    ...base,
    territories: base.territories.map((t) => ({
      ...t,
      ownerId: mine.has(t.id) ? me : t.ownerId === me ? undefined : t.ownerId,
    })),
    settlements: [
      ...base.settlements.filter((s) => s.ownerId !== me),
      { id: "main", ownerId: me, territoryId: "jutland", level: "village", isMainSettlement: true },
      { id: "norway", ownerId: me, territoryId: "rogaland", level: "outpost", isMainSettlement: false },
    ],
    armies: [...base.armies.filter((a) => a.ownerId !== me), { id: "a", ownerId: me, territoryId: "jutland", warriorCount: 3 }],
    stores: { ...base.stores, [me]: { timber: 5, iron: 5, provisions: 5, fish: 5, silver: 5 } },
  };
  return { state, me };
}

const store = (state: GameState, me: string) => state.stores[me];

describe("Gathering (§4, D-066)", () => {
  it("covers every region where the clan controls a territory, even a single one", () => {
    const { state, me } = realm();
    const eligible = getEligibleGatheringRegions(state, me);

    expect(eligible).toEqual(new Set(["denmark-skane", "western-southern-norway", "central-sweden"]));
  });

  it("produces 1 secondary resource per controlled territory, everywhere", () => {
    const { state, me } = realm();
    const results = previewGathering(state, me);

    // Jutland (Timber), Rogaland (Fish), Hordaland (Fish), Svealand (Timber).
    expect(results.map((r) => r.regionId).sort()).toEqual(["central-sweden", "denmark-skane", "western-southern-norway", "western-southern-norway"]);
  });

  it("is one action and adds the resources to the clan's central store (D-065)", () => {
    const { state, me } = realm();
    const result = applyCommand(state, { type: "gather", playerId: me });

    expect(result.ok).toBe(true);
    expect(result.state.remainingActions).toBe(state.remainingActions - 1);
    // Jutland and Svealand give 1 Timber each; Rogaland and Hordaland 1 Fish each.
    expect(store(result.state, me)).toMatchObject({ timber: 7, fish: 7, iron: 5 });
  });
});

describe("Resource Transportation", () => {
  it("no longer exists: resources sit in one central store (D-065)", () => {
    const { state, me } = realm();
    const result = applyCommand(state, { type: "transport", playerId: me } as unknown as Parameters<typeof applyCommand>[1]);
    expect(result.ok).toBe(false);
  });
});

describe("One Gather per turn (D-068)", () => {
  it("refuses a second Gather in the same turn and allows it again next turn", () => {
    const { state, me } = realm();
    const first = applyCommand(state, { type: "gather", playerId: me });
    expect(first.ok).toBe(true);
    const second = applyCommand(first.state, { type: "gather", playerId: me });
    expect(second.ok).toBe(false);
    expect(second.ok ? "" : second.reason).toMatch(/once|one Gather/);

    let s = first.state;
    do s = applyCommand(s, { type: "endTurn", playerId: s.players[s.activePlayerIndex].id }).state;
    while (s.players[s.activePlayerIndex].id !== me);
    expect(s.gatheredThisTurn).toBe(false);
    expect(applyCommand(s, { type: "gather", playerId: me }).ok).toBe(true);
  });
});
