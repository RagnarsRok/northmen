import { describe, expect, it } from "vitest";
import { createNewGame } from "../../engine/setup";
import { applyCommand, type Command } from "../../engine/commands";
import type { GameState } from "../../engine/types";
import { christianSilverProduction, influenceThreshold, missingPrerequisites, recordSettlementOwners } from "./christianisation";

const FULL = { timber: 10, iron: 10, provisions: 20, fish: 10, silver: 10 };

/**
 * The active clan ("me") has its main Village in Møre and a Trading Post in
 * Wessex (Christian lands), held since the start of the round. The others sit
 * far away in Kievan Rus.
 */
function world(opts: { influence?: number; contributed?: number; wessexLevel?: "outpost" | "village" | "trading-post"; established?: boolean } = {}) {
  const base = createNewGame(["Ragnar", "Astrid", "Bjorn"], () => 0.5);
  const me = base.players[base.activePlayerIndex].id;
  const [a, b] = base.players.filter((p) => p.id !== me).map((p) => p.id);
  const owner: Record<string, string> = { more: me, wessex: me, kyiv: a, pereiaslav: b };
  let state: GameState = {
    ...base,
    territories: base.territories.map((t) => ({ ...t, ownerId: owner[t.id] })),
    settlements: [
      { id: "main", ownerId: me, territoryId: "more", level: "village", isMainSettlement: true },
      { id: "wessex", ownerId: me, territoryId: "wessex", level: opts.wessexLevel ?? "trading-post", isMainSettlement: false },
      { id: "a-main", ownerId: a, territoryId: "kyiv", level: "village", isMainSettlement: true },
      { id: "b-main", ownerId: b, territoryId: "pereiaslav", level: "village", isMainSettlement: true },
    ],
    armies: [
      { id: "army", ownerId: me, territoryId: "more", warriorCount: 3 },
      { id: "a-army", ownerId: a, territoryId: "kyiv", warriorCount: 3 },
      { id: "b-army", ownerId: b, territoryId: "pereiaslav", warriorCount: 3 },
    ],
    ports: [],
    longboats: [],
    regions: base.regions.map((r) => ({ ...r, storage: { ...r.storage, [me]: { ...FULL } } })),
    remainingActions: 4,
    christianInfluence: opts.influence ?? 0,
    influenceContributed: { [me]: opts.contributed ?? 0 },
    ragnarok: 8,
  };
  if (opts.established ?? true) state = recordSettlementOwners(state);
  return { state, me, a, b };
}

const run = (state: GameState, command: Command) => applyCommand(state, command, () => 0.5);
const ok = (state: GameState, command: Command) => {
  const r = run(state, command);
  if (!r.ok) throw new Error(r.reason);
  return r.state;
};
const endRound = (state: GameState) => {
  let s = state;
  const start = s.round;
  while (s.round === start && !s.gameOver) {
    const id = s.players[s.activePlayerIndex].id;
    if (s.players[s.activePlayerIndex].religionChosen === false || (s.christianisation && s.round >= s.christianisation.finalRound && !s.players[s.activePlayerIndex].religionChosen)) {
      s = ok(s, { type: "chooseReligion", playerId: id, religion: "pagan" });
    }
    s = ok(s, { type: "endTurn", playerId: id });
  }
  return s;
};

describe("Send Envoys (D-058)", () => {
  it("costs 3 Silver from a region with your settlement and adds 1 influence", () => {
    const { state, me } = world();
    const after = ok(state, { type: "sendEnvoys", playerId: me, regionId: "england-wales" });
    expect(after.christianInfluence).toBe(1);
    expect(after.influenceContributed![me]).toBe(1);
    expect(after.regions.find((r) => r.id === "england-wales")!.storage[me].silver).toBe(7);
    expect(after.remainingActions).toBe(3);
  });

  it("needs contact with a Christian land, a settlement in the paying region and enough Silver", () => {
    const { state, me } = world();
    const noContact: GameState = { ...state, settlements: state.settlements.filter((s) => s.id !== "wessex") };
    expect(run(noContact, { type: "sendEnvoys", playerId: me, regionId: "western-southern-norway" }).ok).toBe(false);
    expect(run(state, { type: "sendEnvoys", playerId: me, regionId: "kievan-rus" }).ok).toBe(false);
    const poor: GameState = { ...state, regions: state.regions.map((r) => (r.id === "england-wales" ? { ...r, storage: { ...r.storage, [me]: { ...FULL, silver: 2 } } } : r)) };
    expect(run(poor, { type: "sendEnvoys", playerId: me, regionId: "england-wales" }).ok).toBe(false);
  });
});

describe("Christianisation trigger", () => {
  it("the threshold is 4 per clan", () => {
    expect(influenceThreshold(world().state)).toBe(12);
  });

  it("triggers when a qualifying clan's contribution reaches the threshold: +3 VP, Ragnarök −5, next round final", () => {
    const { state, me } = world({ influence: 11, contributed: 2 });
    const vp = state.players.find((p) => p.id === me)!.endgameVictoryPoints ?? 0;
    const after = ok(state, { type: "sendEnvoys", playerId: me, regionId: "england-wales" });
    expect(after.christianisation).toEqual({ triggeredBy: me, triggerRound: 1, finalRound: 2 });
    expect(after.players.find((p) => p.id === me)!.endgameVictoryPoints).toBe(vp + 3);
    expect(after.ragnarok).toBe(3);
  });

  it("does not trigger when the contributing clan lacks a prerequisite, but a later qualifying contribution does", () => {
    const { state, me } = world({ influence: 11, contributed: 2, wessexLevel: "village" });
    expect(missingPrerequisites(state, me)).toContain("own a Trading Post or Town");
    const first = ok(state, { type: "sendEnvoys", playerId: me, regionId: "england-wales" });
    expect(first.christianInfluence).toBe(12);
    expect(first.christianisation).toBeUndefined();
    const upgraded: GameState = { ...first, settlements: first.settlements.map((s) => (s.id === "wessex" ? { ...s, level: "trading-post" as const } : s)) };
    const second = ok(upgraded, { type: "sendEnvoys", playerId: me, regionId: "england-wales" });
    expect(second.christianisation?.triggeredBy).toBe(me);
  });

  it("needs a settlement in Christian lands held since the start of the round", () => {
    const { state, me } = world({ influence: 11, contributed: 3, established: false });
    expect(missingPrerequisites(state, me)).toEqual(["own a settlement in Christian lands since the start of the round"]);
    expect(ok(state, { type: "sendEnvoys", playerId: me, regionId: "england-wales" }).christianisation).toBeUndefined();
  });

  it("settlements in Christian lands add 1 influence each at the end of the round", () => {
    const { state, me } = world({ influence: 0 });
    const next = endRound(state);
    expect(next.round).toBe(2);
    expect(next.christianInfluence).toBe(1);
    expect(next.influenceContributed![me]).toBe(1);
  });

  it("an Outpost in Christian lands adds nothing at the end of the round", () => {
    const { state } = world({ wessexLevel: "outpost" });
    expect(endRound(state).christianInfluence ?? 0).toBe(0);
  });
});

describe("The final round", () => {
  /** Triggered at the end of Round 1 by the Wessex Trading Post. */
  function finalRound() {
    const w = world({ influence: 11, contributed: 3 });
    const s = endRound(w.state);
    return { ...w, state: s };
  }

  it("a round-end trigger makes the next round final; every clan has 4 actions and must choose first", () => {
    const { state } = finalRound();
    expect(state.christianisation).toMatchObject({ triggerRound: 1, finalRound: 2 });
    expect(state.round).toBe(2);
    expect(state.remainingActions).toBe(4);
    const active = state.players[state.activePlayerIndex].id;
    expect(run(state, { type: "endTurn", playerId: active }).ok).toBe(false);
    const chosen = ok(state, { type: "chooseReligion", playerId: active, religion: "christian" });
    const player = chosen.players.find((p) => p.id === active)!;
    expect(player.religion).toBe("christian");
    expect(player.religionChosen).toBe(true);
    expect(chosen.remainingActions).toBe(4);
    expect(run(chosen, { type: "chooseReligion", playerId: active, religion: "pagan" }).ok).toBe(false);
  });

  it("the game ends with final scoring after the final round, even before Round 15", () => {
    const { state } = finalRound();
    const done = endRound(state);
    expect(done.gameOver?.reason).toBe("christianisation");
    expect(done.gameOver?.round).toBe(2);
  });

  it("the final round runs past Round 15 when Christianisation triggers at the end of Round 15", () => {
    const w = world({ influence: 11, contributed: 3 });
    const late = endRound({ ...w.state, round: 15 });
    expect(late.gameOver).toBeFalsy();
    expect(late.round).toBe(16);
    expect(endRound(late).gameOver?.reason).toBe("christianisation");
  });
});

describe("Religion advantages (D-060) and sacking (D-058)", () => {
  it("a pagan clan recruits for 1 Provision and no Silver; an undecided clan pays the normal cost", () => {
    const { state, me } = world();
    const pagan: GameState = { ...state, players: state.players.map((p) => (p.id === me ? { ...p, religion: "pagan" as const, religionChosen: true } : p)) };
    const store = (s: GameState) => s.regions.find((r) => r.id === "western-southern-norway")!.storage[me];
    const recruited = ok(pagan, { type: "recruit", playerId: me, settlementId: "main", count: 1 });
    expect(store(recruited).silver).toBe(10);
    expect(store(recruited).provisions).toBe(18); // 1 + 1 Omens surcharge (Ragnarök 8)
    const normal = ok(state, { type: "recruit", playerId: me, settlementId: "main", count: 1 });
    expect(store(normal).silver).toBe(9);
  });

  it("a Christian clan's Trading Posts and Towns produce +1 Silver", () => {
    const { state, me } = world();
    expect(christianSilverProduction(state)).toEqual([]);
    const christian: GameState = { ...state, players: state.players.map((p) => (p.id === me ? { ...p, religion: "christian" as const, religionChosen: true } : p)) };
    expect(christianSilverProduction(christian)).toEqual([expect.objectContaining({ playerId: me, regionId: "england-wales", resource: "silver", amount: 1 })]);
  });

  it("capturing a settlement in Christian lands lowers the track by 1", () => {
    const { state, a } = world({ influence: 5 });
    // Clan A attacks the Wessex Trading Post from Mercia with 6 warriors; no defenders.
    const attack: GameState = {
      ...state,
      activePlayerIndex: state.players.findIndex((p) => p.id === a),
      territories: state.territories.map((t) => (t.id === "mercia" ? { ...t, ownerId: a } : t)),
      armies: [...state.armies, { id: "raiders", ownerId: a, territoryId: "mercia", warriorCount: 6 }],
      regions: state.regions.map((r) => ({ ...r, storage: { ...r.storage, [a]: { ...FULL } } })),
      remainingActions: 2,
    };
    const marched = ok(attack, { type: "march", playerId: a, armyId: "raiders", route: ["mercia", "wessex"] });
    const dice = [0.99, 0.99, 0.99, 0];
    let i = 0;
    let s = marched;
    for (let round = 0; round < 6 && s.pendingBattle; round += 1) {
      const r = applyCommand(s, s.pendingBattle.stage === "fighting" ? { type: "battleRound", playerId: a } : { type: "resolveSettlementEvent", playerId: a }, () => dice[Math.min(i++, dice.length - 1)]);
      if (!r.ok) throw new Error(r.reason);
      s = r.state;
    }
    expect(s.settlements.find((x) => x.id === "wessex")!.ownerId).toBe(a);
    expect(s.christianInfluence).toBe(4);
  });
});
