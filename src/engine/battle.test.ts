import { describe, expect, it } from "vitest";
import { createNewGame } from "./setup";
import { applyCommand, getMarchDestinations, type Command } from "./commands";
import type { GameState } from "./types";

/** Returns the given values in order, repeating the last one. */
const dice = (...values: number[]) => {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
};
const HIGH = 0.99; // rolls a 6
const LOW = 0; // rolls a 1

/**
 * Two clans face each other in Western Norway: the attacker has 6 warriors in
 * Møre; the defender has a main Village and 2 warriors in neighbouring Sogn.
 */
function battlefield(): { state: GameState; me: string; foe: string; armyId: string } {
  const base = createNewGame(["Ragnar", "Astrid", "Bjorn"], () => 0.5);
  const me = base.players[base.activePlayerIndex].id;
  const foe = base.players.find((p) => p.id !== me)!.id;
  const others = base.players.filter((p) => p.id !== me && p.id !== foe).map((p) => p.id);

  const state: GameState = {
    ...base,
    territories: base.territories.map((t) => ({
      ...t,
      ownerId: t.id === "more" ? me : t.id === "sogn" ? foe : t.ownerId === me || t.ownerId === foe ? undefined : t.ownerId,
    })),
    settlements: [
      { id: "foe-main", ownerId: foe, territoryId: "sogn", level: "village", isMainSettlement: true },
      ...base.settlements.filter((s) => others.includes(s.ownerId)),
    ],
    armies: [
      { id: "my-army", ownerId: me, territoryId: "more", warriorCount: 6 },
      { id: "foe-army", ownerId: foe, territoryId: "sogn", warriorCount: 2 },
      ...base.armies.filter((a) => others.includes(a.ownerId)),
    ],
    regions: base.regions.map((r) => ({
      ...r,
      storage: { ...r.storage, [me]: { timber: 0, iron: 0, provisions: 10, fish: 0, silver: 0 } },
    })),
  };
  return { state, me, foe, armyId: "my-army" };
}

function attack(state: GameState, me: string) {
  return applyCommand(state, { type: "march", playerId: me, armyId: "my-army", route: ["more", "sogn"] });
}

describe("Land battles through the command layer", () => {
  it("offers an enemy territory as a march target", () => {
    const { state } = battlefield();
    expect(getMarchDestinations(state, "my-army").get("sogn")).toEqual(["more", "sogn"]);
  });

  it("starts a battle when marching into an enemy army, spending one action", () => {
    const { state, me, foe } = battlefield();
    const result = attack(state, me);

    expect(result.ok).toBe(true);
    expect(result.state.remainingActions).toBe(state.remainingActions - 1);
    expect(result.state.pendingBattle).toMatchObject({
      attackerId: me, defenderId: foe, territoryId: "sogn", entryTerritoryId: "more",
      defendingArmyId: "foe-army", settlementId: "foe-main", stage: "fighting",
    });
  });

  it("blocks other commands, including ending the turn, until the battle is finished", () => {
    const { state, me } = battlefield();
    const inBattle = attack(state, me).state;

    expect(applyCommand(inBattle, { type: "endTurn", playerId: me }).ok).toBe(false);
    expect(applyCommand(inBattle, { type: "recruit", playerId: me, settlementId: "x", count: 1 } as Command).ok).toBe(false);
  });

  it("does not allow withdrawal before the first round (D-033)", () => {
    const { state, me } = battlefield();
    const inBattle = attack(state, me).state;

    expect(applyCommand(inBattle, { type: "withdraw", playerId: me }).ok).toBe(false);
  });

  it("only lets the attacker act", () => {
    const { state, me, foe } = battlefield();
    const inBattle = attack(state, me).state;

    expect(applyCommand(inBattle, { type: "battleRound", playerId: foe }).ok).toBe(false);
  });

  it("withdraws to the entry territory after a round (D-034)", () => {
    const { state, me } = battlefield();
    let s = attack(state, me).state;
    // Attacker rolls 1s, defenders and settlement roll 6s.
    s = applyCommand(s, { type: "battleRound", playerId: me }, dice(LOW, LOW, LOW, HIGH, HIGH, HIGH)).state;
    expect(s.pendingBattle?.rounds).toHaveLength(1);

    const result = applyCommand(s, { type: "withdraw", playerId: me });
    expect(result.ok).toBe(true);
    expect(result.state.pendingBattle).toBeNull();
    expect(result.state.armies.find((a) => a.id === "my-army")!.territoryId).toBe("more");
  });

  it("defeats the army, then the Village, draws a Settlement Event and captures it", () => {
    const { state, me, foe } = battlefield();
    let s = attack(state, me).state;

    // Round 1: attacker 6-6-6 vs defenders 1-1 and settlement 1(+1).
    let r = applyCommand(s, { type: "battleRound", playerId: me }, dice(HIGH, HIGH, HIGH, LOW, LOW, LOW));
    expect(r.ok).toBe(true);
    s = r.state;
    expect(s.armies.some((a) => a.id === "foe-army")).toBe(false);
    expect(s.pendingBattle?.rounds[0]).toMatchObject({ defenderLosses: 2, attackerLosses: 0, settlementDefeated: false });

    // Round 2: only the settlement defends; the attacker beats it.
    r = applyCommand(s, { type: "battleRound", playerId: me }, dice(HIGH, HIGH, HIGH, LOW));
    s = r.state;
    expect(s.pendingBattle?.stage).toBe("settlement-event");
    expect(s.activeSettlementEvent).not.toBeNull();

    r = applyCommand(s, { type: "resolveSettlementEvent", playerId: me });
    s = r.state;
    expect(s.pendingBattle).toBeNull();
    expect(s.settlements.find((x) => x.id === "foe-main")!.ownerId).toBe(me);
    expect(s.territories.find((t) => t.id === "sogn")!.ownerId).toBe(me);
    expect(s.territories.find((t) => t.id === "sogn")!.ownerId).not.toBe(foe);
    // D-051: a captured settlement is worth 1 military VP, whatever its level.
    expect(s.players.find((p) => p.id === me)!.victoryPoints).toBe(1);
  });

  it("ends the battle when every attacker falls", () => {
    const { state, me } = battlefield();
    let s = { ...state, armies: state.armies.map((a) => (a.id === "my-army" ? { ...a, warriorCount: 1 } : a)) };
    s = attack(s, me).state;

    const r = applyCommand(s, { type: "battleRound", playerId: me }, dice(LOW, HIGH, HIGH, HIGH));
    expect(r.ok).toBe(true);
    expect(r.state.pendingBattle).toBeNull();
    expect(r.state.armies.some((a) => a.id === "my-army")).toBe(false);
  });
});
