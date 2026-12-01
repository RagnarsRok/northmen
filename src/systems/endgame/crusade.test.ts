import { describe, expect, it } from "vitest";
import { createNewGame } from "../../engine/setup";
import { applyCommand, type Command } from "../../engine/commands";
import type { GameState } from "../../engine/types";
import { crusadeBlockers, crusadeTotals } from "./crusade";

const FULL = { timber: 10, iron: 10, provisions: 20, fish: 10, silver: 10 };

/**
 * Round 2 is the Christianisation final round. "me" (active, Christian) has 6
 * warriors in Møre next to clan A's Outpost in Sogn (A has a Village in
 * Hordaland too); clan B sits in Kievan Rus.
 */
function world(opts: { religion?: "christian" | "pagan"; warriors?: number; ragnarok?: number } = {}) {
  const base = createNewGame(["Ragnar", "Astrid", "Bjorn"], () => 0.5);
  const me = base.players[base.activePlayerIndex].id;
  const [a, b] = base.players.filter((p) => p.id !== me).map((p) => p.id);
  const owner: Record<string, string> = { more: me, sogn: a, hordaland: a, kyiv: b, pereiaslav: b };
  const state: GameState = {
    ...base,
    round: 2,
    activePlayerIndex: base.activePlayerIndex,
    christianisation: { triggeredBy: me, triggerRound: 1, finalRound: 2 },
    players: base.players.map((p) => (p.id === me ? { ...p, religion: opts.religion ?? "christian", religionChosen: true } : p)),
    territories: base.territories.map((t) => ({ ...t, ownerId: owner[t.id] })),
    settlements: [
      { id: "main", ownerId: me, territoryId: "more", level: "village", isMainSettlement: true },
      { id: "sogn", ownerId: a, territoryId: "sogn", level: "outpost", isMainSettlement: false },
      { id: "a-main", ownerId: a, territoryId: "hordaland", level: "village", isMainSettlement: true },
      { id: "b-main", ownerId: b, territoryId: "kyiv", level: "village", isMainSettlement: true },
    ],
    armies: [
      { id: "army", ownerId: me, territoryId: "more", warriorCount: opts.warriors ?? 6 },
      { id: "a-army", ownerId: a, territoryId: "hordaland", warriorCount: 3 },
      { id: "b-army", ownerId: b, territoryId: "kyiv", warriorCount: 3 },
    ],
    ports: [],
    longboats: [],
    regions: base.regions.map((r) => ({ ...r, storage: { ...r.storage, [me]: { ...FULL }, [a]: { ...FULL }, [b]: { ...FULL } } })),
    remainingActions: 4,
    turnActionAllowance: 4,
    ragnarok: opts.ragnarok ?? 2,
  };
  return { state, me, a, b };
}

const run = (state: GameState, command: Command, random: () => number = () => 0.5) => applyCommand(state, command, random);
const ok = (state: GameState, command: Command, random?: () => number) => {
  const r = run(state, command, random);
  if (!r.ok) throw new Error(r.reason);
  return r.state;
};
/** Declares with B's support; A opposes, B joins. */
function declared() {
  const w = world();
  let s = ok(w.state, { type: "declareCrusade", playerId: w.me, supporterId: w.b });
  s = ok(s, { type: "crusadeSide", playerId: w.a, side: "opposer" });
  s = ok(s, { type: "crusadeSide", playerId: w.b, side: "crusader" });
  return { ...w, state: s };
}
const winningDice = () => {
  const values = [0.99, 0.99, 0.99, 0];
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
};
/** Ends turns until the round changes; each clan picks pagan if it must choose a faith. */
function endRound(state: GameState) {
  let s = state;
  const start = s.round;
  while (s.round === start && !s.gameOver) {
    const p = s.players[s.activePlayerIndex];
    if (s.christianisation && s.round >= s.christianisation.finalRound && !p.religionChosen) s = ok(s, { type: "chooseReligion", playerId: p.id, religion: "pagan" });
    s = ok(s, { type: "endTurn", playerId: p.id });
  }
  return s;
}

describe("Declaring a Crusade (D-062)", () => {
  it("is an action in the final round by a Christian clan with 6 warriors and another clan's support; Ragnarök +7; 2 more rounds", () => {
    const { state, me, b } = world();
    expect(crusadeBlockers(state, me)).toEqual([]);
    const s = ok(state, { type: "declareCrusade", playerId: me, supporterId: b });
    expect(s.crusade).toMatchObject({ declaredBy: me, supporterId: b, declaredRound: 2, endRound: 4 });
    expect(s.crusade!.sides[me]).toBe("crusader");
    expect(s.ragnarok).toBe(9);
    expect(s.remainingActions).toBe(3);
  });

  it("is refused for a pagan clan, with fewer than 6 warriors, outside the final round, or without a supporter", () => {
    const pagan = world({ religion: "pagan" });
    expect(run(pagan.state, { type: "declareCrusade", playerId: pagan.me, supporterId: pagan.b }).ok).toBe(false);
    const small = world({ warriors: 5 });
    expect(run(small.state, { type: "declareCrusade", playerId: small.me, supporterId: small.b }).ok).toBe(false);
    const early = world();
    expect(run({ ...early.state, christianisation: null }, { type: "declareCrusade", playerId: early.me, supporterId: early.b }).ok).toBe(false);
    expect(run(early.state, { type: "declareCrusade", playerId: early.me, supporterId: early.me }).ok).toBe(false);
  });

  it("waits for every other clan to choose a side before play continues", () => {
    const { state, me, a, b } = world();
    let s = ok(state, { type: "declareCrusade", playerId: me, supporterId: b });
    expect(run(s, { type: "endTurn", playerId: me }).ok).toBe(false);
    s = ok(s, { type: "crusadeSide", playerId: a, side: "opposer" });
    s = ok(s, { type: "crusadeSide", playerId: b, side: "neutral" });
    expect(s.crusade!.pendingSideChoices).toEqual([]);
    expect(run(s, { type: "endTurn", playerId: me }).ok).toBe(true);
  });

  it("a Crusade at Ragnarök 11 brings Ragnarök and ends the game", () => {
    const { state, me, b } = world({ ragnarok: 11 });
    const s = ok(state, { type: "declareCrusade", playerId: me, supporterId: b });
    expect(s.gameOver?.reason).toBe("ragnarok");
  });
});

describe("Crusade points and sides", () => {
  it("capturing the other side's settlement scores territory 1 + Outpost 1, once", () => {
    const { state, me } = declared();
    const marched = ok(state, { type: "march", playerId: me, armyId: "army", route: ["more", "sogn"] });
    const won = ok(marched, { type: "battleRound", playerId: me }, winningDice());
    expect(won.settlements.find((s) => s.id === "sogn")!.ownerId).toBe(me);
    expect(won.crusade!.points[me]).toBe(2);
    expect(won.crusade!.scoredTargets).toEqual(expect.arrayContaining(["territory:sogn", "settlement:sogn"]));
    expect(crusadeTotals(won)).toEqual({ crusader: 2, opposer: 0 });
  });

  it("captures from a neutral clan score nothing", () => {
    const w = world();
    let s = ok(w.state, { type: "declareCrusade", playerId: w.me, supporterId: w.b });
    s = ok(s, { type: "crusadeSide", playerId: w.a, side: "neutral" });
    s = ok(s, { type: "crusadeSide", playerId: w.b, side: "crusader" });
    const marched = ok(s, { type: "march", playerId: w.me, armyId: "army", route: ["more", "sogn"] });
    const won = ok(marched, { type: "battleRound", playerId: w.me }, winningDice());
    expect(won.settlements.find((x) => x.id === "sogn")!.ownerId).toBe(w.me);
    expect(won.crusade!.points[w.me] ?? 0).toBe(0);
  });

  it("no direct switch of sides; withdrawing makes a clan neutral for good", () => {
    const { state, me } = declared();
    expect(run(state, { type: "crusadeSide", playerId: me, side: "opposer" }).ok).toBe(false);
    const out = ok(state, { type: "crusadeSide", playerId: me, side: "neutral" });
    expect(out.crusade!.sides[me]).toBe("neutral");
    expect(out.crusade!.withdrawn).toContain(me);
    expect(run(out, { type: "crusadeSide", playerId: me, side: "crusader" }).ok).toBe(false);
  });

  it("a neutral clan may join only during the first additional round", () => {
    const w = world();
    let s = ok(w.state, { type: "declareCrusade", playerId: w.me, supporterId: w.b });
    s = ok(s, { type: "crusadeSide", playerId: w.a, side: "neutral" });
    s = ok(s, { type: "crusadeSide", playerId: w.b, side: "neutral" });
    const round3 = endRound(s);
    expect(round3.round).toBe(3);
    const aTurn = { ...round3, activePlayerIndex: round3.players.findIndex((p) => p.id === w.a) };
    expect(ok(aTurn, { type: "crusadeSide", playerId: w.a, side: "opposer" }).crusade!.sides[w.a]).toBe("opposer");
    const round4 = { ...aTurn, round: 4 };
    expect(run(round4, { type: "crusadeSide", playerId: w.a, side: "opposer" }).ok).toBe(false);
  });
});

describe("End of the Crusade", () => {
  it("the game ends after the two extra rounds; committed winners score 3 VP + their points", () => {
    const { state, me, a, b } = declared();
    const marched = ok(state, { type: "march", playerId: me, armyId: "army", route: ["more", "sogn"] });
    let s = ok(marched, { type: "battleRound", playerId: me }, winningDice());
    s = endRound(s);
    expect(s.round).toBe(3);
    s = endRound(s);
    expect(s.round).toBe(4);
    s = endRound(s);
    expect(s.gameOver?.reason).toBe("crusade");
    expect(s.gameOver?.round).toBe(4);
    const vp = (id: string) => s.players.find((p) => p.id === id)!.endgameVictoryPoints ?? 0;
    expect(vp(me)).toBe(3 + 2);
    expect(vp(b)).toBe(3);
    expect(vp(a)).toBe(0);
  });

  it("a draw gives no reward", () => {
    const { state, me, b } = declared();
    let s = state;
    for (let i = 0; i < 3; i += 1) s = endRound(s);
    expect(s.gameOver?.reason).toBe("crusade");
    expect(s.players.find((p) => p.id === me)!.endgameVictoryPoints ?? 0).toBe(0);
    expect(s.players.find((p) => p.id === b)!.endgameVictoryPoints ?? 0).toBe(0);
  });
});
