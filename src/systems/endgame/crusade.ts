/**
 * Crusade (§10; D-062, approved for playtesting 1 December 2026).
 *
 * - Declared only in the Christianisation final round, by a Christian clan with
 *   at least 6 warriors on the map and the support of one other clan. It is an
 *   action with no resource cost. Ragnarök +7.
 * - Two additional rounds follow the round of declaration; every clan has 4 actions.
 * - Right after the declaration each other clan chooses Join, Oppose or Neutral.
 *   A neutral clan may still join a side during the first additional round.
 *   A participant may withdraw and become neutral (no direct switch of sides).
 * - Contribution points, only for captures from a clan on the other side, each
 *   target scored once per Crusade: territory 1; settlement Outpost 1,
 *   Village 2, Trading Post 3, Town 4.
 * - At the end: the side with the higher total wins (a tie: no reward). Each
 *   committed winner scores 3 VP plus its own points; a winner who withdrew
 *   keeps only its points. An eliminated clan's points no longer count.
 */
import type { CrusadeSide, GameState, PlayerId, SettlementLevel } from "../../engine/types";
import { RAGNAROK_TRIGGERS, moveRagnarok } from "./ragnarok";

export const CRUSADE_MIN_WARRIORS = 6;
export const CRUSADE_EXTRA_ROUNDS = 2;
export const CRUSADE_BASE_REWARD = 3;
export const CRUSADE_POINTS = {
  territory: 1,
  settlement: { outpost: 1, village: 2, "trading-post": 3, town: 4 } as Record<SettlementLevel, number>,
};

export function warriorsOnMap(state: GameState, playerId: PlayerId): number {
  return state.armies.filter((a) => a.ownerId === playerId).reduce((n, a) => n + a.warriorCount, 0);
}

/** Why the clan cannot declare a Crusade now (empty when it can). */
export function crusadeBlockers(state: GameState, playerId: PlayerId): string[] {
  const reasons: string[] = [];
  const player = state.players.find((p) => p.id === playerId);
  if (!state.christianisation || state.round !== state.christianisation.finalRound) {
    reasons.push("a Crusade can only be declared in the Christianisation final round");
  }
  if (state.crusade) reasons.push("a Crusade has already been declared");
  if (!player?.religionChosen || player.religion !== "christian") reasons.push("only a Christian clan can declare a Crusade");
  if (warriorsOnMap(state, playerId) < CRUSADE_MIN_WARRIORS) reasons.push(`you need at least ${CRUSADE_MIN_WARRIORS} warriors on the map`);
  return reasons;
}

export function declareCrusade(state: GameState, playerId: PlayerId, supporterId: PlayerId): GameState {
  const blockers = crusadeBlockers(state, playerId);
  if (blockers.length) throw new Error(`You cannot declare a Crusade: ${blockers[0]}.`);
  const supporter = state.players.find((p) => p.id === supporterId);
  if (!supporter || supporter.id === playerId || supporter.eliminated) throw new Error("Another clan still in the game must support the Crusade.");
  const others = state.players.filter((p) => p.id !== playerId && !p.eliminated).map((p) => p.id);
  const next: GameState = {
    ...state,
    crusade: {
      declaredBy: playerId,
      supporterId,
      declaredRound: state.round,
      endRound: state.round + CRUSADE_EXTRA_ROUNDS,
      sides: { [playerId]: "crusader" },
      pendingSideChoices: others,
      withdrawn: [],
      points: {},
      scoredTargets: [],
    },
  };
  return moveRagnarok(next, RAGNAROK_TRIGGERS.crusadeDeclared).state;
}

export function sideOf(state: GameState, playerId: PlayerId): CrusadeSide {
  return state.crusade?.sides[playerId] ?? "neutral";
}

/**
 * Sets a clan's side: the choice right after the declaration, joining during
 * the first additional round (neutral clans that never withdrew), or
 * withdrawing (participant → neutral).
 */
export function chooseCrusadeSide(state: GameState, playerId: PlayerId, side: CrusadeSide): GameState {
  const crusade = state.crusade;
  if (!crusade) throw new Error("There is no Crusade.");
  const active = state.players[state.activePlayerIndex]?.id;
  const current = sideOf(state, playerId);

  if (crusade.pendingSideChoices.includes(playerId)) {
    return {
      ...state,
      crusade: { ...crusade, sides: { ...crusade.sides, [playerId]: side }, pendingSideChoices: crusade.pendingSideChoices.filter((id) => id !== playerId) },
    };
  }
  if (playerId !== active) throw new Error("Change your side during your own turn.");
  if (side === "neutral") {
    if (current === "neutral") throw new Error("You are already neutral.");
    return {
      ...state,
      crusade: { ...crusade, sides: { ...crusade.sides, [playerId]: "neutral" }, withdrawn: [...crusade.withdrawn, playerId], formerSides: { ...(crusade.formerSides ?? {}), [playerId]: current } },
    };
  }
  if (current !== "neutral") throw new Error("A clan cannot switch directly from one side to the other.");
  if (crusade.withdrawn.includes(playerId)) throw new Error("A clan that withdrew cannot rejoin the Crusade.");
  if (state.round !== crusade.declaredRound + 1) throw new Error("Neutral clans may only join a side during the first additional round.");
  return { ...state, crusade: { ...crusade, sides: { ...crusade.sides, [playerId]: side } } };
}

const opposite = (a: CrusadeSide, b: CrusadeSide) => (a === "crusader" && b === "opposer") || (a === "opposer" && b === "crusader");

/**
 * Credits contribution points for territories and settlements that changed
 * hands between two states, to the new owner, when the previous owner was on
 * the other side. Each target scores once per Crusade.
 */
export function scoreCrusadeCaptures(before: GameState, after: GameState): { state: GameState; notes: string[] } {
  const crusade = after.crusade;
  if (!crusade) return { state: after, notes: [] };
  const points = { ...crusade.points };
  const scored = new Set(crusade.scoredTargets);
  const notes: string[] = [];
  const name = (id: string) => after.players.find((p) => p.id === id)?.name ?? id;
  const credit = (key: string, from: string | undefined, to: string | undefined, amount: number, what: string) => {
    if (!from || !to || from === to || scored.has(key)) return;
    if (!opposite(sideOf(after, to), sideOf(before, from))) return;
    scored.add(key);
    points[to] = (points[to] ?? 0) + amount;
    notes.push(`${name(to)} earns ${amount} Crusade point${amount > 1 ? "s" : ""} for ${what}.`);
  };
  for (const t of before.territories) {
    const now = after.territories.find((x) => x.id === t.id);
    credit(`territory:${t.id}`, t.ownerId, now?.ownerId, CRUSADE_POINTS.territory, `taking ${t.name}`);
  }
  for (const s of before.settlements) {
    const now = after.settlements.find((x) => x.id === s.id);
    const where = before.territories.find((t) => t.id === s.territoryId)?.name ?? s.territoryId;
    credit(`settlement:${s.id}`, s.ownerId, now?.ownerId, CRUSADE_POINTS.settlement[s.level], `capturing the settlement in ${where}`);
  }
  if (!notes.length) return { state: after, notes };
  return { state: { ...after, crusade: { ...crusade, points, scoredTargets: [...scored] } }, notes };
}

/** Members of a side for the final count: current members and those who withdrew from it; eliminated clans excluded. */
function membersOf(state: GameState, side: "crusader" | "opposer"): PlayerId[] {
  const crusade = state.crusade!;
  return state.players
    .filter((p) => !p.eliminated)
    .filter((p) => crusade.sides[p.id] === side || crusade.formerSides?.[p.id] === side)
    .map((p) => p.id);
}

export function crusadeTotals(state: GameState): { crusader: number; opposer: number } {
  const points = state.crusade?.points ?? {};
  const sum = (side: "crusader" | "opposer") => membersOf(state, side).reduce((n, id) => n + (points[id] ?? 0), 0);
  return { crusader: state.crusade ? sum("crusader") : 0, opposer: state.crusade ? sum("opposer") : 0 };
}

/** Applies the Crusade rewards as endgame VP (called once, when the game ends after the Crusade). */
export function applyCrusadeRewards(state: GameState): { state: GameState; notes: string[] } {
  const crusade = state.crusade;
  if (!crusade || crusade.rewarded) return { state, notes: [] };
  const totals = crusadeTotals(state);
  const marked: GameState = { ...state, crusade: { ...crusade, rewarded: true } };
  if (totals.crusader === totals.opposer) {
    return { state: marked, notes: [`The Crusade ends in a draw (${totals.crusader}–${totals.opposer}): no reward.`] };
  }
  const winner = totals.crusader > totals.opposer ? "crusader" : "opposer";
  const label = winner === "crusader" ? "The Crusaders" : "The opponents of the Crusade";
  const rewards = new Map<PlayerId, number>();
  for (const id of membersOf(state, winner)) {
    const committed = crusade.sides[id] === winner;
    rewards.set(id, (committed ? CRUSADE_BASE_REWARD : 0) + (crusade.points[id] ?? 0));
  }
  const notes = [`${label} win the Crusade, ${Math.max(totals.crusader, totals.opposer)} to ${Math.min(totals.crusader, totals.opposer)}.`];
  for (const [id, vp] of rewards) {
    if (vp) notes.push(`${state.players.find((p) => p.id === id)?.name} scores ${vp} VP from the Crusade.`);
  }
  return {
    state: { ...marked, players: marked.players.map((p) => (rewards.has(p.id) ? { ...p, endgameVictoryPoints: (p.endgameVictoryPoints ?? 0) + rewards.get(p.id)! } : p)) },
    notes,
  };
}
