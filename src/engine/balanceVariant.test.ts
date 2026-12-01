import { describe, expect, it } from "vitest";
import { createNewGame } from "./setup";
import { applyCommand } from "./commands";
import type { GameState } from "./types";
import { expeditionCost } from "../systems/endgame/ragnarok";
import { availableProvisions, payCost, spendProvisions } from "../systems/resources/provisions";

describe("D-064: an expedition costs 1 Provision per army", () => {
  const base = createNewGame(["A", "B", "C"], () => 0.5);
  it("whatever the army's size; 2 in Fimbulwinter; nothing without warriors", () => {
    expect(expeditionCost(base, 1)).toBe(1);
    expect(expeditionCost(base, 6)).toBe(1);
    expect(expeditionCost({ ...base, ragnarok: 12 }, 6)).toBe(2);
    expect(expeditionCost(base, 0)).toBe(0);
  });
});

describe("D-063: Fish may be spent in place of Provisions", () => {
  const base = createNewGame(["A", "B", "C"], () => 0.5);
  const inv = { timber: 5, iron: 1, provisions: 1, fish: 3, silver: 2 };
  it("Provisions are spent first, then Fish", () => {
    expect(availableProvisions(inv)).toBe(4);
    expect(spendProvisions(inv, 3)).toEqual({ ...inv, provisions: 0, fish: 1 });
    expect(spendProvisions(inv, 5)).toBeNull();
  });
  it("a full cost can use Fish only for its Provisions part", () => {
    expect(payCost(inv, { timber: 4, provisions: 2 })).toEqual({ timber: 1, iron: 1, provisions: 0, fish: 2, silver: 2 });
    expect(payCost(inv, { provisions: 2, fish: 3 })).toBeNull();
    expect(payCost(inv, { timber: 6 })).toBeNull();
  });
  it("recruiting can be paid with Fish when Provisions run out", () => {
    const me = base.players[base.activePlayerIndex].id;
    const main = base.settlements.find((s) => s.ownerId === me)!;
    const regionId = base.territories.find((t) => t.id === main.territoryId)!.regionId;
    const poor: GameState = { ...base, regions: base.regions.map((r) => (r.id === regionId ? { ...r, storage: { ...r.storage, [me]: { timber: 0, iron: 0, provisions: 0, fish: 2, silver: 2 } } } : r)) };
    const result = applyCommand(poor, { type: "recruit", playerId: me, settlementId: main.id, count: 1 });
    expect(result.ok).toBe(true);
    expect(result.state.regions.find((r) => r.id === regionId)!.storage[me]).toMatchObject({ provisions: 0, fish: 1, silver: 1 });
  });
});

describe("Balance experiment switch (simulations only)", () => {
  it("A: each main settlement adds Provisions at the start of every round; absent in normal games", () => {
    const base = createNewGame(["A", "B", "C"], () => 0.5);
    expect(base.balanceVariant).toBeUndefined();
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
