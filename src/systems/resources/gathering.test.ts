import { describe, expect, it } from "vitest";
import { createNewGame } from "../../engine/setup";
import { applyCommand } from "../../engine/commands";
import type { GameState } from "../../engine/types";
import { getEligibleGatheringRegions, previewGathering, transportResources } from "./gathering";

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
    regions: base.regions.map((r) => ({
      ...r,
      storage: { ...r.storage, [me]: { timber: 5, iron: 5, provisions: 5, fish: 5, silver: 5 } },
    })),
  };
  return { state, me };
}

const store = (state: GameState, me: string, region: string) => state.regions.find((r) => r.id === region)!.storage[me];

describe("Gathering (§4, D-050)", () => {
  it("is eligible in the main settlement's region and where the clan controls 2+ territories", () => {
    const { state, me } = realm();
    const eligible = getEligibleGatheringRegions(state, me);

    expect(eligible).toEqual(new Set(["denmark-skane", "western-southern-norway"]));
    expect(eligible.has("central-sweden")).toBe(false); // only 1 territory there
  });

  it("produces 1 secondary resource per controlled territory in every eligible region", () => {
    const { state, me } = realm();
    const results = previewGathering(state, me);

    // Jutland (Timber), Rogaland (Fish), Hordaland (Fish); Svealand excluded.
    expect(results.map((r) => r.regionId).sort()).toEqual(["denmark-skane", "western-southern-norway", "western-southern-norway"]);
  });

  it("is one action and adds the resources to each region's pool", () => {
    const { state, me } = realm();
    const result = applyCommand(state, { type: "gather", playerId: me });

    expect(result.ok).toBe(true);
    expect(result.state.remainingActions).toBe(state.remainingActions - 1);
    expect(store(result.state, me, "denmark-skane").timber).toBe(6);
    expect(store(result.state, me, "western-southern-norway").fish).toBe(7);
    expect(store(result.state, me, "central-sweden").iron).toBe(5);
  });
});

describe("Resource Transportation (§4)", () => {
  it("moves any quantities between two regions with a settlement in each, as one action", () => {
    const { state, me } = realm();
    const result = applyCommand(state, {
      type: "transport", playerId: me, fromRegionId: "denmark-skane", toRegionId: "western-southern-norway",
      amounts: { timber: 3, silver: 2 },
    });

    expect(result.ok).toBe(true);
    expect(result.state.remainingActions).toBe(state.remainingActions - 1);
    expect(store(result.state, me, "denmark-skane")).toMatchObject({ timber: 2, silver: 3 });
    expect(store(result.state, me, "western-southern-norway")).toMatchObject({ timber: 8, silver: 7 });
  });

  it("requires a settlement in both regions", () => {
    const { state, me } = realm();
    expect(() => transportResources(state, me, "denmark-skane", "central-sweden", { timber: 1 })).toThrow(/settlement in both/);
  });

  it("refuses more than the clan holds, or nothing at all", () => {
    const { state, me } = realm();
    expect(() => transportResources(state, me, "denmark-skane", "western-southern-norway", { timber: 6 })).toThrow(/Not enough/);
    expect(() => transportResources(state, me, "denmark-skane", "western-southern-norway", {})).toThrow(/something/);
  });
});
