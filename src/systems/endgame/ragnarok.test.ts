import { describe, expect, it } from "vitest";
import { createNewGame } from "../../engine/setup";
import { applyCommand, getSailDestinations } from "../../engine/commands";
import type { GameState } from "../../engine/types";
import { moveRagnarok, ragnarokStage, reduceGathering, stageForLevel } from "./ragnarok";
import { previewGathering } from "../resources/gathering";
import { recruitWarriors } from "../settlements/recruitment";
import { startLandExpedition } from "../armies/landMovement";
import type { ProductionResult } from "../resources/production";

const FULL = { timber: 10, iron: 10, provisions: 20, fish: 10, silver: 10 };
/** Attacker rolls three 6s, then the undefended settlement rolls a 1. */
const winningDice = () => {
  const values = [0.99, 0.99, 0.99, 0];
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
};

/** The active clan holds Møre (main Village, 6 warriors); the foe holds Sogn; a third clan sits far away. */
function world(ragnarok = 0) {
  const base = createNewGame(["Ragnar", "Astrid", "Bjorn"], () => 0.5);
  const me = base.players[base.activePlayerIndex].id;
  const [foe, far] = base.players.filter((p) => p.id !== me).map((p) => p.id);
  const owner: Record<string, string> = { more: me, sogn: foe, kyiv: far, pereiaslav: far };
  const state: GameState = {
    ...base,
    ragnarok,
    territories: base.territories.map((t) => ({ ...t, ownerId: owner[t.id] })),
    settlements: [
      { id: "main", ownerId: me, territoryId: "more", level: "village", isMainSettlement: true },
      { id: "enemy", ownerId: foe, territoryId: "sogn", level: "outpost", isMainSettlement: false },
      { id: "foe-main", ownerId: foe, territoryId: "hordaland", level: "village", isMainSettlement: true },
      { id: "far", ownerId: far, territoryId: "kyiv", level: "village", isMainSettlement: true },
    ],
    armies: [
      { id: "army", ownerId: me, territoryId: "more", warriorCount: 6 },
      { id: "far-army", ownerId: far, territoryId: "kyiv", warriorCount: 3 },
    ],
    ports: [],
    longboats: [],
    regions: base.regions.map((r) => ({ ...r, storage: { ...r.storage, [me]: { ...FULL }, [foe]: { ...FULL } } })),
  };
  return { state, me, foe, far };
}

const res = (regionId: string, resource: ProductionResult["resource"], amount = 1): ProductionResult => ({
  playerId: "p", regionId, resource, amount, source: "secondary",
});

describe("Ragnarök track (D-059)", () => {
  it("has stages at 6, 12 and 18 and is clamped to 0–18", () => {
    expect([0, 5, 6, 11, 12, 17, 18].map(stageForLevel)).toEqual([0, 0, 1, 1, 2, 2, 3]);
    const { state } = world(17);
    expect(moveRagnarok(state, 5).state.ragnarok).toBe(18);
    expect(moveRagnarok(state, -30).state.ragnarok).toBe(0);
  });

  it("a settlement capture moves the track +1", () => {
    const { state, me } = world(3);
    const marched = applyCommand(state, { type: "march", playerId: me, armyId: "army", route: ["more", "sogn"] }).state;
    // Attacker rolls 6s; defender (no warriors) settlement rolls 1.
    const won = applyCommand(marched, { type: "battleRound", playerId: me }, winningDice());
    expect(won.ok).toBe(true);
    expect(won.state.settlements.find((s) => s.id === "enemy")!.ownerId).toBe(me);
    expect(won.state.ragnarok).toBe(4);
    expect(won.state.settlementCapturedThisRound).toBe(true);
  });

  it("eliminating a clan moves the track +3 (plus +1 for the capture)", () => {
    const { state, me, foe } = world(0);
    const lastOnly: GameState = { ...state, settlements: state.settlements.filter((s) => s.id !== "foe-main") };
    const marched = applyCommand(lastOnly, { type: "march", playerId: me, armyId: "army", route: ["more", "sogn"] }).state;
    const won = applyCommand(marched, { type: "battleRound", playerId: me }, winningDice());
    expect(won.state.players.find((p) => p.id === foe)!.eliminated).toBe(true);
    expect(won.state.ragnarok).toBe(4);
  });

  it("a round with no settlement captured eases the track by 1; a round with a capture does not", () => {
    const { state } = world(5);
    let s = state;
    for (let i = 0; i < 3; i += 1) s = applyCommand(s, { type: "endTurn", playerId: s.players[s.activePlayerIndex].id }).state;
    expect(s.round).toBe(2);
    expect(s.ragnarok).toBe(4);

    let busy: GameState = { ...state, settlementCapturedThisRound: true };
    for (let i = 0; i < 3; i += 1) busy = applyCommand(busy, { type: "endTurn", playerId: busy.players[busy.activePlayerIndex].id }).state;
    expect(busy.ragnarok).toBe(5);
    expect(busy.settlementCapturedThisRound).toBe(false);
  });

  it("reaching 18 ends the game at once with final scoring", () => {
    const { state, me } = world(17);
    const marched = applyCommand(state, { type: "march", playerId: me, armyId: "army", route: ["more", "sogn"] }).state;
    const won = applyCommand(marched, { type: "battleRound", playerId: me }, winningDice());
    expect(won.state.ragnarok).toBe(18);
    expect(won.state.gameOver?.reason).toBe("ragnarok");
    expect(won.state.gameOver?.winnerIds.length).toBeGreaterThan(0);
    expect(applyCommand(won.state, { type: "endTurn", playerId: me }).ok).toBe(false);
  });
});

describe("Ragnarök stage effects", () => {
  it("Omens: Gathering gives 1 less per region, taken from the largest resource", () => {
    const { state } = world(6);
    const out = reduceGathering(state, [res("a", "timber"), res("a", "timber"), res("a", "iron"), res("b", "fish")]);
    expect(out).toEqual(expect.arrayContaining([expect.objectContaining({ regionId: "a", resource: "timber", amount: 1 }), expect.objectContaining({ regionId: "a", resource: "iron", amount: 1 })]));
    expect(out.find((r) => r.regionId === "b")).toBeUndefined();
  });

  it("Fimbulwinter: Gathering is halved per region, rounded down", () => {
    const { state } = world(12);
    const out = reduceGathering(state, [res("a", "timber", 3), res("a", "iron", 2)]);
    expect(out.reduce((n, r) => n + r.amount, 0)).toBe(2);
  });

  it("calm: Gathering is unchanged", () => {
    const { state, me } = world(0);
    const calm = previewGathering(state, me);
    expect(reduceGathering(state, calm)).toBe(calm);
  });

  it("Omens: each recruit costs 1 more Provision", () => {
    const { state, me } = world(6);
    const before = state.regions.find((r) => r.id === "western-southern-norway")!.storage[me].provisions;
    const after = recruitWarriors(state, me, "main", 1, "new-army");
    expect(after.regions.find((r) => r.id === "western-southern-norway")!.storage[me].provisions).toBe(before - 2);
  });

  it("Fimbulwinter: expeditions cost 2 Provisions per warrior", () => {
    const { state, me } = world(12);
    expect(ragnarokStage(state)).toBe(2);
    const started = startLandExpedition(state, me, ["army"], "x");
    expect(started.expedition.provisionsPaid).toBe(12);
  });

  it("Fimbulwinter: the open ocean is closed and ports produce no Fish", () => {
    const { state, me } = world(12);
    const withBoat: GameState = {
      ...state,
      longboats: [{ id: "boat", ownerId: me, territoryId: "more", location: "at-port", homePortId: "port", portId: "port" }],
      ports: [{ id: "port", ownerId: me, territoryId: "more" }],
    };
    expect(getSailDestinations({ ...withBoat, ragnarok: 0 }, "boat").ocean.has("shetland")).toBe(true);
    expect(getSailDestinations(withBoat, "boat").ocean.size).toBe(0);
    expect(applyCommand(withBoat, { type: "oceanVoyage", playerId: me, longboatId: "boat", destinationId: "shetland" }).ok).toBe(false);

    const fish = (s: GameState) => s.regions.find((r) => r.id === "western-southern-norway")!.storage[me].fish;
    const nextRound = (start: GameState) => {
      let s = start;
      for (let i = 0; i < 3; i += 1) s = applyCommand(s, { type: "endTurn", playerId: s.players[s.activePlayerIndex].id }).state;
      return s;
    };
    const winter = nextRound(withBoat);
    const calm = nextRound({ ...withBoat, ragnarok: 0 });
    expect(winter.round).toBe(2);
    // The port's 1 Fish is missing in Fimbulwinter; primary production is unaffected.
    expect(fish(calm) - fish(winter)).toBe(1);
  });
});
