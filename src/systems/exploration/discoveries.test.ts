import { describe, expect, it } from "vitest";
import { createNewGame } from "../../engine/setup";
import { applyCommand } from "../../engine/commands";
import type { GameState } from "../../engine/types";
import { calculateScores } from "../scoring/scoring";
import { claimDiscoveries, createDiscoveryTokens, DISCOVERY_SITE_IDS, discoveryType, fishingGroundsProduction } from "./discoveries";

const game = () => createNewGame(["A", "B", "C"], () => 0.37);

/** Puts a chosen token on Shetland and gives the active clan control of it. */
function claim(tokenId: string) {
  const base = game();
  const me = base.players[base.activePlayerIndex].id;
  const before: GameState = { ...base, discoveries: { ...base.discoveries, shetland: tokenId } };
  const after: GameState = { ...before, territories: before.territories.map((t) => (t.id === "shetland" ? { ...t, ownerId: me } : t)) };
  return { me, before, result: claimDiscoveries(before, after, () => 0.5) };
}

describe("Discoveries (D-069)", () => {
  it("has 16 tokens and places one face down on each of the 9 remote sites", () => {
    expect(createDiscoveryTokens()).toHaveLength(16);
    const state = game();
    expect(Object.keys(state.discoveries!).sort()).toEqual([...DISCOVERY_SITE_IDS].sort());
    expect(new Set(Object.values(state.discoveries!)).size).toBe(9);
  });

  it("the first clan to control a site takes its token once; it is then gone", () => {
    const { me, result } = claim("D1-1");
    expect(result.state.discoveries!.shetland).toBeUndefined();
    expect(result.state.stores[me].silver).toBe(game().stores[me].silver + 3);
    expect(result.state.discoveriesClaimed).toEqual([expect.objectContaining({ territoryId: "shetland", tokenId: "D1-1", playerId: me })]);
    expect(result.notes[0]).toMatch(/Walrus Ivory/);
    const again = claimDiscoveries(result.state, result.state, () => 0.5);
    expect(again.notes).toEqual([]);
  });

  it("applies each kind of effect", () => {
    const store = (id: string) => claim(id).result.state.stores[claim(id).me];
    const base = game().stores[claim("D2-1").me];
    expect(store("D2-1").timber).toBe(base.timber + 4);
    expect(store("D3-1").provisions).toBe(base.provisions + 4);
    expect(store("D5-1").iron).toBe(base.iron + 3);

    const falcons = claim("D6-1");
    expect(falcons.result.state.stores[falcons.me].silver).toBe(base.silver + 2);
    expect(calculateScores(falcons.result.state).find((s) => s.playerId === falcons.me)!.discoveries).toBe(1);

    const charts = claim("D8-1");
    expect(charts.result.state.players.find((p) => p.id === charts.me)!.actionCardIds).toHaveLength(2);

    const settlers = claim("D9-1");
    expect(settlers.result.state.armies.find((a) => a.ownerId === settlers.me && a.territoryId === "shetland")?.warriorCount).toBe(2);

    const papar = claim("D10-1");
    expect(papar.result.state.christianInfluence).toBe(1);

    const empty = claim("D11-1");
    expect(empty.result.state.stores[empty.me]).toEqual(base);
  });

  it("Rich Fishing Grounds: +1 Fish every round for whoever controls the territory", () => {
    const { me, result } = claim("D4-1");
    expect(result.state.fishingGrounds).toEqual(["shetland"]);
    expect(fishingGroundsProduction(result.state)).toEqual([expect.objectContaining({ playerId: me, resource: "fish", amount: 1 })]);
  });

  it("is claimed in play when control passes at the start of the occupier's turn", () => {
    const base = game();
    const me = base.players[base.activePlayerIndex].id;
    const state: GameState = {
      ...base,
      discoveries: { ...base.discoveries, shetland: "D7-1" },
      armies: [...base.armies, { id: "explorers", ownerId: me, territoryId: "shetland", warriorCount: 1 }],
    };
    let s = state;
    do s = applyCommand(s, { type: "endTurn", playerId: s.players[s.activePlayerIndex].id }).state;
    while (s.players[s.activePlayerIndex].id !== me);
    expect(s.territories.find((t) => t.id === "shetland")!.ownerId).toBe(me);
    expect(s.discoveries!.shetland).toBeUndefined();
    expect(s.players.find((p) => p.id === me)!.discoveryVictoryPoints).toBe(1);
    expect(s.history!.some((h) => h.summary.includes("Saga of the Voyage"))).toBe(true);
    expect(discoveryType("D7-1")!.name).toBe("Saga of the Voyage");
  });
});
