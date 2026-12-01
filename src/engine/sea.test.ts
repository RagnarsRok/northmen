import { describe, expect, it } from "vitest";
import { createNewGame } from "./setup";
import { applyCommand, getSailDestinations, type Command } from "./commands";
import { endPlayerTurn } from "../systems/turns/turns";
import type { GameState } from "./types";

/**
 * The active clan holds Rogaland with a port, 3 warriors and plenty of
 * resources in Western & Southern Norway. Other clans are moved out of the way.
 */
function harbour(): { state: GameState; me: string; other: string } {
  const base = createNewGame(["Ragnar", "Astrid", "Bjorn"], () => 0.5);
  const me = base.players[base.activePlayerIndex].id;
  const other = base.players.find((p) => p.id !== me)!.id;
  const rich = { timber: 20, iron: 20, provisions: 30, fish: 0, silver: 20 };
  const state: GameState = {
    ...base,
    // Other clans keep a settlement and warriors far away, so nobody is eliminated.
    territories: base.territories.map((t) => ({
      ...t,
      ownerId: t.id === "rogaland" ? me : t.id === "finland" || t.id === "jutland" ? t.ownerId : undefined,
    })),
    settlements: [
      { id: "my-main", ownerId: me, territoryId: "rogaland", level: "village", isMainSettlement: true },
      ...base.players.filter((p) => p.id !== me).map((p, i) => ({
        id: `far-${i}`, ownerId: p.id, territoryId: i === 0 ? "finland" : "jutland", level: "village" as const, isMainSettlement: true,
      })),
    ],
    armies: [
      { id: "crew", ownerId: me, territoryId: "rogaland", warriorCount: 3 },
      ...base.players.filter((p) => p.id !== me).map((p, i) => ({
        id: `far-army-${i}`, ownerId: p.id, territoryId: i === 0 ? "finland" : "jutland", warriorCount: 3,
      })),
    ],
    ports: [{ id: "rogaland-port", ownerId: me, territoryId: "rogaland" }],
    regions: base.regions.map((r) => ({ ...r, storage: { ...r.storage, [me]: { ...rich } } })),
    remainingActions: 4,
  };
  return { state, me, other };
}

const provisions = (state: GameState, me: string) =>
  state.regions.find((r) => r.id === "western-southern-norway")!.storage[me].provisions;

function withBoat() {
  const h = harbour();
  const built = applyCommand(h.state, { type: "buildLongboat", playerId: h.me, portId: "rogaland-port" });
  if (!built.ok) throw new Error(built.reason);
  return { ...h, state: built.state, boatId: built.state.longboats[0].id };
}

describe("Longboats and sea movement", () => {
  it("builds a longboat at an owned port for 3 Timber, 1 Iron, 2 Provisions, 2 Silver (M-001)", () => {
    const { state, me, boatId } = withBoat();
    const store = state.regions.find((r) => r.id === "western-southern-norway")!.storage[me];

    expect(state.longboats).toHaveLength(1);
    expect(state.longboats[0]).toMatchObject({ id: boatId, ownerId: me, territoryId: "rogaland", location: "at-port" });
    expect(store).toMatchObject({ timber: 17, iron: 19, provisions: 28, silver: 18 });
  });

  it("allows only one longboat per port (M-002)", () => {
    const { state, me } = withBoat();
    expect(applyCommand(state, { type: "buildLongboat", playerId: me, portId: "rogaland-port" }).ok).toBe(false);
  });

  it("embarks an army and sails along the coast, paying 1 Provision for the army (D-064)", () => {
    const { state, me, boatId } = withBoat();
    const before = provisions(state, me);
    const result = applyCommand(state, { type: "sail", playerId: me, longboatId: boatId, destinationId: "more", embarkArmyId: "crew" });

    expect(result.ok).toBe(true);
    expect(result.state.longboats[0]).toMatchObject({ territoryId: "more", location: "anchored" });
    expect(result.state.armies[0]).toMatchObject({ territoryId: "more", longboatId: boatId });
    expect(provisions(result.state, me)).toBe(before - 1);
  });

  it("can end the turn anchored at a coast whose terrain is not Coastal (Møre is Mountains)", () => {
    const { state, me, boatId } = withBoat();
    const sailed = applyCommand(state, { type: "sail", playerId: me, longboatId: boatId, destinationId: "more", embarkArmyId: "crew" }).state;

    expect(() => endPlayerTurn(sailed)).not.toThrow();
  });

  it("limits coastal movement to 5 links (D-048)", () => {
    const { state, boatId } = withBoat();
    const { coastal, ocean } = getSailDestinations(state, boatId);

    expect([...coastal.values()].every((links) => links <= 5)).toBe(true);
    expect(coastal.get("more")).toBe(3);
    expect(ocean.has("mercia")).toBe(true);
  });

  it("rejects a coastal destination more than 5 links away", () => {
    const { state, me, boatId } = withBoat();
    const result = applyCommand(state, { type: "sail", playerId: me, longboatId: boatId, destinationId: "finnmark", embarkArmyId: "crew" });

    expect(result.ok).toBe(false);
  });

  it("lands the army on arrival when asked", () => {
    const { state, me, boatId } = withBoat();
    const result = applyCommand(state, { type: "sail", playerId: me, longboatId: boatId, destinationId: "hordaland", embarkArmyId: "crew", land: true });

    expect(result.ok).toBe(true);
    expect(result.state.armies[0]).toMatchObject({ territoryId: "hordaland" });
    expect(result.state.armies[0].longboatId).toBeUndefined();
  });

  it("crosses one open-ocean connection with a Voyage Event and pays crew + surcharge", () => {
    const { state, me, boatId } = withBoat();
    const before = provisions(state, me);
    const result = applyCommand(
      state,
      { type: "oceanVoyage", playerId: me, longboatId: boatId, destinationId: "mercia", embarkArmyId: "crew" },
      () => 0.5,
    );

    expect(result.ok, result.ok ? "" : result.reason).toBe(true);
    expect(result.state.longboats[0].territoryId).toBe("mercia");
    expect(result.state.armies[0].territoryId).toBe("mercia");
    // Crew army 1 (D-064) + placeholder base surcharge 2 (placeholder events adjust by 0).
    expect(provisions(result.state, me)).toBe(before - 3);
    expect(result.state.voyageEventDiscard).toHaveLength(1);
  });

  it("rejects an ocean voyage to a coast that is not one open-ocean connection away", () => {
    const { state, me, boatId } = withBoat();
    const result = applyCommand(state, { type: "oceanVoyage", playerId: me, longboatId: boatId, destinationId: "west-iceland" } as Command);

    expect(result.ok).toBe(false);
  });

  it("refuses an ocean voyage without Provisions for the maximum surcharge (M-014)", () => {
    const { state, me, boatId } = withBoat();
    const poor: GameState = {
      ...state,
      regions: state.regions.map((r) => (r.id === "western-southern-norway" ? { ...r, storage: { ...r.storage, [me]: { ...r.storage[me], provisions: 7, fish: 0 } } } : r)),
    };
    // Needs crew army 1 (D-064) + base 2 + maximum event +5 = 8; Fish would count too (D-063).
    const result = applyCommand(poor, { type: "oceanVoyage", playerId: me, longboatId: boatId, destinationId: "mercia", embarkArmyId: "crew" });

    expect(result.ok).toBe(false);
  });

  it("starts a battle when landing at an enemy settlement, and withdraws back to the longboat", () => {
    const { state, me, other, boatId } = withBoat();
    const defended: GameState = {
      ...state,
      territories: state.territories.map((t) => (t.id === "hordaland" ? { ...t, ownerId: other } : t)),
      settlements: [...state.settlements, { id: "enemy", ownerId: other, territoryId: "hordaland", level: "outpost", isMainSettlement: false }],
      armies: [...state.armies, { id: "guards", ownerId: other, territoryId: "hordaland", warriorCount: 2 }],
    };
    let s = applyCommand(defended, { type: "sail", playerId: me, longboatId: boatId, destinationId: "hordaland", embarkArmyId: "crew", land: true }).state;
    expect(s.pendingBattle).toMatchObject({ territoryId: "hordaland", seaLongboatId: boatId, defendingArmyId: "guards" });

    // One round: attacker 6-1-1 vs defenders 6-6 (2 losses); the settlement rolls 1(+1) and loses
    // to the attacker's 6, so one attacker survives. Then withdraw.
    const lows = [0.99, 0, 0, 0.99, 0.99, 0];
    let i = 0;
    s = applyCommand(s, { type: "battleRound", playerId: me }, () => lows[Math.min(i++, lows.length - 1)]).state;
    const result = applyCommand(s, { type: "withdraw", playerId: me });

    expect(result.ok).toBe(true);
    const crew = result.state.armies.find((a) => a.id === "crew");
    expect(crew?.longboatId).toBe(boatId);
    expect(crew?.territoryId).toBe("hordaland");
  });
});
