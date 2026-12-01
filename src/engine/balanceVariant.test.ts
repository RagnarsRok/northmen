import { describe, expect, it } from "vitest";
import { createNewGame } from "./setup";
import { applyCommand } from "./commands";
import type { GameState } from "./types";
import { expeditionCost } from "../systems/endgame/ragnarok";
import { applyProduction } from "../systems/resources/applyProduction";

describe("OPEN-039 balance experiments (simulation switches; absent in normal games)", () => {
  const base = createNewGame(["A", "B", "C"], () => 0.5);

  it("normal games are unchanged: expeditions cost 1 per warrior and Fish stays Fish", () => {
    expect(base.balanceVariant).toBeUndefined();
    expect(expeditionCost(base, 4)).toBe(4);
    const region = base.regions[0].id;
    const p = base.players[0].id;
    const after = applyProduction(base, [{ playerId: p, regionId: region, resource: "fish", amount: 2, source: "port" }]);
    expect(after.regions[0].storage[p].fish - (base.regions[0].storage[p]?.fish ?? 0)).toBe(2);
  });

  it("B: an expedition costs once per army", () => {
    const state: GameState = { ...base, balanceVariant: { expeditionCostPerArmy: true } };
    expect(expeditionCost(state, 4)).toBe(1);
    expect(expeditionCost(state, 0)).toBe(0);
  });

  it("C: Fish is produced as Provisions", () => {
    const state: GameState = { ...base, balanceVariant: { fishAsProvisions: true } };
    const region = base.regions[0].id;
    const p = base.players[0].id;
    const before = state.regions[0].storage[p] ?? { provisions: 0, fish: 0 };
    const after = applyProduction(state, [{ playerId: p, regionId: region, resource: "fish", amount: 2, source: "port" }]);
    expect(after.regions[0].storage[p].provisions - (before.provisions ?? 0)).toBe(2);
    expect(after.regions[0].storage[p].fish).toBe(before.fish ?? 0);
  });

  it("A: each main settlement adds Provisions at the start of every round", () => {
    const provisions = (s: GameState, id: string) => s.regions.reduce((n, r) => n + (r.storage[id]?.provisions ?? 0), 0);
    const end = (s0: GameState) => {
      let s = s0;
      for (let i = 0; i < 3; i += 1) s = applyCommand(s, { type: "endTurn", playerId: s.players[s.activePlayerIndex].id }).state;
      return s;
    };
    const plain = end(base);
    const boosted = end({ ...base, balanceVariant: { mainSettlementProvisions: 2 } });
    for (const p of base.players) expect(provisions(boosted, p.id) - provisions(plain, p.id)).toBe(2);
  });
});
