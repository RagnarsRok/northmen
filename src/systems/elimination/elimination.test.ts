import { describe, expect, it } from "vitest";
import { createNewGame } from "../../engine/setup";
import { applyCommand } from "../../engine/commands";
import { endPlayerTurn } from "../turns/turns";
import type { GameState } from "../../engine/types";
import { applyEliminations, isEliminationDue, NEUTRAL_OWNER } from "./elimination";

const HIGH = 0.99;
const LOW = 0;
const dice = (...values: number[]) => {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
};

/** Attacker with 6 warriors in Møre; defender with a main Village and 2 warriors in Sogn. */
function battlefield(extra?: (s: GameState, me: string, foe: string) => GameState) {
  const base = createNewGame(["Ragnar", "Astrid", "Bjorn"], () => 0.5);
  const me = base.players[base.activePlayerIndex].id;
  const foe = base.players.find((p) => p.id !== me)!.id;
  const others = base.players.filter((p) => p.id !== me && p.id !== foe).map((p) => p.id);
  let state: GameState = {
    ...base,
    territories: base.territories.map((t) => ({
      ...t,
      ownerId: t.id === "more" ? me : t.id === "sogn" ? foe : t.ownerId === me || t.ownerId === foe ? undefined : t.ownerId,
    })),
    settlements: [
      { id: "foe-main", ownerId: foe, territoryId: "sogn", level: "outpost", isMainSettlement: true },
      ...base.settlements.filter((s) => others.includes(s.ownerId)),
    ],
    armies: [
      { id: "my-army", ownerId: me, territoryId: "more", warriorCount: 6 },
      { id: "foe-army", ownerId: foe, territoryId: "sogn", warriorCount: 2 },
      ...base.armies.filter((a) => others.includes(a.ownerId)),
    ],
    stores: {
      ...base.stores,
      [me]: { timber: 0, iron: 0, provisions: 10, fish: 0, silver: 0 },
      [foe]: { timber: 5, iron: 5, provisions: 5, fish: 5, silver: 5 },
    },
  };
  if (extra) state = extra(state, me, foe);
  return { state, me, foe };
}

/** Attacks Sogn and wins: round 1 kills both defenders, round 2 takes the Outpost. */
function conquerSogn(state: GameState, me: string): GameState {
  let s = applyCommand(state, { type: "march", playerId: me, armyId: "my-army", route: ["more", "sogn"] }).state;
  s = applyCommand(s, { type: "battleRound", playerId: me }, dice(HIGH, HIGH, HIGH, LOW, LOW, LOW)).state;
  return applyCommand(s, { type: "battleRound", playerId: me }, dice(HIGH, HIGH, HIGH, LOW)).state;
}

describe("Clan elimination (O-008, O-009, §12)", () => {
  it("is due only when a clan has neither settlements nor warriors", () => {
    const { state, foe } = battlefield();
    expect(isEliminationDue(state, foe)).toBe(false);
    const noArmy = { ...state, armies: state.armies.filter((a) => a.ownerId !== foe) };
    expect(isEliminationDue(noArmy, foe)).toBe(false);
    const nothing = { ...noArmy, settlements: noArmy.settlements.filter((s) => s.ownerId !== foe) };
    expect(isEliminationDue(nothing, foe)).toBe(true);
  });

  it("eliminates a clan whose last army and settlement fall in battle", () => {
    const { state, me, foe } = battlefield();
    const after = conquerSogn(state, me);
    const player = after.players.find((p) => p.id === foe)!;

    expect(after.settlements.find((s) => s.id === "foe-main")!.ownerId).toBe(me);
    expect(player.eliminated).toBe(true);
    expect(after.history!.some((h) => h.summary.includes("has been eliminated"))).toBe(true);
  });

  it("removes all resources and cards of the eliminated clan", () => {
    const { state, foe } = battlefield((s, _me, f) => ({
      ...s,
      players: s.players.map((p) => (p.id === f ? { ...p, actionCardIds: ["c1"], objectiveCardIds: ["o1"] } : p)),
      settlements: s.settlements.filter((x) => x.ownerId !== f),
      armies: s.armies.filter((a) => a.ownerId !== f),
    }));
    const { state: after, eliminated } = applyEliminations(state);
    const player = after.players.find((p) => p.id === foe)!;

    expect(eliminated).toEqual([foe]);
    expect(player.actionCardIds).toEqual([]);
    expect(player.objectiveCardIds).toEqual([]);
    expect(Object.values(after.stores[foe]).every((v) => v === 0)).toBe(true);
  });

  it("turns the clan's ports and longboats neutral and releases its other territories", () => {
    const { state, foe } = battlefield((s, _me, f) => ({
      ...s,
      settlements: s.settlements.filter((x) => x.ownerId !== f),
      armies: s.armies.filter((a) => a.ownerId !== f),
      ports: [{ id: "foe-port", ownerId: f, territoryId: "sogn" }],
      longboats: [{ id: "foe-boat", ownerId: f, territoryId: "sogn", location: "at-port", portId: "foe-port" }],
    }));
    const { state: after } = applyEliminations(state);

    expect(after.ports[0].ownerId).toBe(NEUTRAL_OWNER);
    expect(after.longboats[0].ownerId).toBeUndefined();
    expect(after.territories.find((t) => t.id === "sogn")!.ownerId).toBeUndefined();
    expect(after.territories.some((t) => t.ownerId === foe)).toBe(false);
  });

  it("skips an eliminated clan in later turns", () => {
    const base = createNewGame(["A", "B", "C"], () => 0.5);
    const order = [0, 1, 2].map((i) => base.players[i].id);
    const skipped = order[(base.activePlayerIndex + 1) % 3];
    const state: GameState = {
      ...base,
      players: base.players.map((p) => (p.id === skipped ? { ...p, eliminated: true } : p)),
    };
    const next = endPlayerTurn(state);

    expect(next.players[next.activePlayerIndex].id).not.toBe(skipped);
    expect(next.players[next.activePlayerIndex].id).toBe(order[(base.activePlayerIndex + 2) % 3]);
  });

  it("keeps rounds advancing when the round's first clan is eliminated", () => {
    let state = createNewGame(["A", "B", "C"], () => 0.5);
    const startOfRound2 = state.players[1].id;
    state = { ...state, players: state.players.map((p) => (p.id === startOfRound2 ? { ...p, eliminated: true } : p)) };
    const seen: string[] = [];
    for (let i = 0; i < 6; i++) {
      seen.push(state.players[state.activePlayerIndex].id);
      state = endPlayerTurn(state);
    }

    expect(seen).not.toContain(startOfRound2);
    expect(state.round).toBe(4);
  });
});

describe("Last clan standing (D-049)", () => {
  it("ends the game at once when only one clan remains, and that clan wins", () => {
    const { state, me, foe } = battlefield((s, m, f) => ({
      ...s,
      // The third clan is already out; only the attacker and the defender remain.
      players: s.players.map((p) => (p.id !== m && p.id !== f ? { ...p, eliminated: true } : p)),
      settlements: s.settlements.filter((x) => x.ownerId === m || x.ownerId === f),
      armies: s.armies.filter((a) => a.ownerId === m || a.ownerId === f),
    }));
    const after = conquerSogn(state, me);

    expect(after.players.find((p) => p.id === foe)!.eliminated).toBe(true);
    expect(after.gameOver).toEqual({ reason: "last-clan-standing", winnerIds: [me], round: after.round });
    expect(after.history!.some((h) => h.summary.includes("wins the game"))).toBe(true);
  });

  it("accepts no further commands once the game is over", () => {
    const { state, me } = battlefield();
    const over: GameState = { ...state, gameOver: { reason: "last-clan-standing", winnerIds: [me], round: 1 } };

    expect(applyCommand(over, { type: "endTurn", playerId: me }).ok).toBe(false);
  });

  it("does not end the game while two or more clans remain", () => {
    const { state, me } = battlefield();
    const after = conquerSogn(state, me);

    expect(after.gameOver).toBeFalsy();
  });
});

describe("Spoils of capture (D-065, replaces O-007)", () => {
  /** The defender keeps a second settlement elsewhere, so it is not eliminated. */
  const survivor = () =>
    battlefield((s, _me, f) => ({
      ...s,
      settlements: [...s.settlements, { id: "foe-far", ownerId: f, territoryId: "finnmark", level: "outpost", isMainSettlement: false }],
    }));

  it("capturing an Outpost takes 1 resource from the loser's store, Silver first by default", () => {
    const { state, me, foe } = survivor();
    const after = conquerSogn(state, me);
    expect(after.settlements.find((x) => x.id === "foe-main")!.ownerId).toBe(me);
    expect(after.stores[foe]).toEqual({ timber: 5, iron: 5, provisions: 5, fish: 5, silver: 4 });
    expect(after.stores[me].silver).toBe(1);
    expect(after.history!.some((h) => h.summary.includes("took 1 Silver"))).toBe(true);
  });

  it("the attacker chooses which resource to take first", () => {
    const { state, me, foe } = survivor();
    let s = applyCommand(state, { type: "march", playerId: me, armyId: "my-army", route: ["more", "sogn"] }).state;
    s = applyCommand(s, { type: "battleRound", playerId: me }, dice(HIGH, HIGH, HIGH, LOW, LOW, LOW)).state;
    s = applyCommand(s, { type: "battleRound", playerId: me, spoilsFirst: "timber" }, dice(HIGH, HIGH, HIGH, LOW)).state;
    expect(s.stores[foe].timber).toBe(4);
    expect(s.stores[foe].silver).toBe(5);
  });

  it("takes 1 per settlement level and moves on to other resources when one runs out", () => {
    const { state, me, foe } = survivor();
    const village: GameState = {
      ...state,
      settlements: state.settlements.map((x) => (x.id === "foe-main" ? { ...x, level: "village" as const } : x)),
      stores: { ...state.stores, [foe]: { timber: 0, iron: 0, provisions: 0, fish: 3, silver: 1 } },
    };
    let s = applyCommand(village, { type: "march", playerId: me, armyId: "my-army", route: ["more", "sogn"] }).state;
    s = applyCommand(s, { type: "battleRound", playerId: me }, dice(HIGH, HIGH, HIGH, LOW, LOW, LOW)).state;
    s = applyCommand(s, { type: "battleRound", playerId: me }, dice(HIGH, HIGH, HIGH, LOW)).state;
    if (s.pendingBattle?.stage === "settlement-event") s = applyCommand(s, { type: "resolveSettlementEvent", playerId: me }, () => 0.5).state;
    expect(s.settlements.find((x) => x.id === "foe-main")!.ownerId).toBe(me);
    // Village = 2: the only Silver, then 1 Fish.
    expect(s.stores[foe]).toMatchObject({ silver: 0, fish: 2 });
  });

  it("takes nothing when no settlement changes hands", () => {
    const { state, me, foe } = survivor();
    const after = applyCommand(state, { type: "endTurn", playerId: me }).state;
    expect(after.stores[foe]).toEqual(state.stores[foe]);
  });
});
