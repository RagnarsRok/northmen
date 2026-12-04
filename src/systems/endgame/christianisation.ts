/**
 * Christian lands, the shared Christian Influence Track and Christianisation
 * (§10; D-057, D-058, D-060, D-061 — all provisional, approved for
 * playtesting 1 December 2026).
 *
 * - Christian lands: Ireland, England & Wales, Scotland, Continental Gateway.
 * - Influence: Send Envoys (3 Silver, +1, needs contact); +1 at the end of
 *   each round per Village, Trading Post or Town in Christian lands; −1 when a
 *   settlement in Christian lands is captured.
 * - Threshold: 4 × the number of clans at the start of the game.
 * - The clan whose contribution reaches the threshold triggers Christianisation
 *   if it has contributed at least 3 itself, owns a Trading Post or Town, has
 *   contact, and owns an established Christian settlement (owned since the
 *   start of the round). It scores 3 VP; Ragnarök moves −5.
 * - The current round finishes; the next round is the final round. Every clan
 *   has 4 actions in it and must first choose, permanently, to convert or
 *   remain pagan. The game then ends with final scoring.
 */
import type { GameState, PlayerId, SettlementLevel, TerritoryId } from "../../engine/types";
import type { ProductionResult } from "../resources/production";
import { RAGNAROK_TRIGGERS, moveRagnarok } from "./ragnarok";

export const CHRISTIAN_REGION_IDS: ReadonlySet<string> = new Set(["ireland", "england-wales", "scotland", "continental-gateway"]);
export const ENVOYS_SILVER_COST = 3;
export const INFLUENCE_PER_CLAN = 4;
export const MIN_OWN_CONTRIBUTION = 3;
export const CHRISTIANISATION_VP = 3;

const DEVELOPED: ReadonlySet<SettlementLevel> = new Set(["trading-post", "town"]);
const ESTABLISHED_LEVELS: ReadonlySet<SettlementLevel> = new Set(["village", "trading-post", "town"]);

export function influenceThreshold(state: GameState): number {
  return (state.balanceVariant?.influencePerClan ?? INFLUENCE_PER_CLAN) * state.players.length;
}

export function christianInfluence(state: GameState): number {
  return state.christianInfluence ?? 0;
}

export function isChristianTerritory(state: GameState, territoryId: TerritoryId): boolean {
  const regionId = state.territories.find((t) => t.id === territoryId)?.regionId;
  return Boolean(regionId && CHRISTIAN_REGION_IDS.has(regionId));
}

/** Contact with a Christian power: a settlement or port in a Christian-land region (D-057). */
export function hasChristianContact(state: GameState, playerId: PlayerId): boolean {
  return (
    state.settlements.some((s) => s.ownerId === playerId && isChristianTerritory(state, s.territoryId)) ||
    state.ports.some((p) => p.ownerId === playerId && isChristianTerritory(state, p.territoryId))
  );
}

/** A settlement in Christian lands owned by the clan since the start of the round (D-057). */
export function hasEstablishedChristianSettlement(state: GameState, playerId: PlayerId): boolean {
  const owners = state.settlementOwnersAtRoundStart ?? {};
  return state.settlements.some(
    (s) => s.ownerId === playerId && owners[s.id] === playerId && isChristianTerritory(state, s.territoryId),
  );
}

/** The prerequisites the triggering clan still lacks (empty when it qualifies). */
export function missingPrerequisites(state: GameState, playerId: PlayerId): string[] {
  const missing: string[] = [];
  if ((state.influenceContributed?.[playerId] ?? 0) < MIN_OWN_CONTRIBUTION) {
    missing.push(`contribute at least ${MIN_OWN_CONTRIBUTION} influence yourself`);
  }
  if (!state.settlements.some((s) => s.ownerId === playerId && DEVELOPED.has(s.level))) {
    missing.push("own a Trading Post or Town");
  }
  if (!hasChristianContact(state, playerId)) missing.push("have a settlement or port in Christian lands");
  if (!hasEstablishedChristianSettlement(state, playerId)) {
    missing.push("own a settlement in Christian lands since the start of the round");
  }
  return missing;
}

export interface InfluenceResult {
  state: GameState;
  notes: string[];
}

/**
 * Adds influence for one clan and triggers Christianisation when the track is
 * at or above the threshold and that clan qualifies. Negative amounts only
 * lower the track; they never trigger anything.
 */
export function addInfluence(state: GameState, playerId: PlayerId, amount: number): InfluenceResult {
  if (!amount) return { state, notes: [] };
  const level = Math.max(0, christianInfluence(state) + amount);
  let next: GameState = { ...state, christianInfluence: level };
  if (amount > 0) {
    next = {
      ...next,
      influenceContributed: { ...(state.influenceContributed ?? {}), [playerId]: (state.influenceContributed?.[playerId] ?? 0) + amount },
    };
  }
  if (amount < 0 || next.christianisation || level < influenceThreshold(next)) return { state: next, notes: [] };
  if (missingPrerequisites(next, playerId).length) return { state: next, notes: [] };
  return triggerChristianisation(next, playerId);
}

function triggerChristianisation(state: GameState, playerId: PlayerId): InfluenceResult {
  const name = state.players.find((p) => p.id === playerId)?.name ?? playerId;
  // Triggered during a turn: this round finishes, the next round is the final one.
  // Triggered at a round's end: the round that is starting is the final one.
  const finalRound = state.round + 1;
  let next: GameState = {
    ...state,
    christianisation: { triggeredBy: playerId, triggerRound: state.round, finalRound },
    players: state.players.map((p) => (p.id === playerId ? { ...p, endgameVictoryPoints: (p.endgameVictoryPoints ?? 0) + CHRISTIANISATION_VP } : p)),
  };
  next = moveRagnarok(next, RAGNAROK_TRIGGERS.christianisation).state;
  return {
    state: next,
    notes: [
      `Christianisation! ${name} brings the faith to the north and earns ${CHRISTIANISATION_VP} VP.`,
      `Round ${finalRound} will be the final round: every clan has 4 actions and must choose to convert or remain pagan. Ragnarök eases by ${-RAGNAROK_TRIGGERS.christianisation}.`,
    ],
  };
}

/**
 * Influence for the round that has just ended (+1 per Village, Trading Post or
 * Town in Christian lands), clan by clan in seat order, then records who owns
 * each settlement as the new round starts.
 */
export function endOfRoundInfluence(state: GameState, endedRound: number): InfluenceResult {
  let next = state;
  const notes: string[] = [];
  for (const player of state.players) {
    if (player.eliminated) continue;
    const count = state.settlements.filter(
      (s) => s.ownerId === player.id && (ESTABLISHED_LEVELS.has(s.level) || Boolean(state.balanceVariant?.outpostInfluence)) && isChristianTerritory(state, s.territoryId),
    ).length;
    if (!count) continue;
    // Triggering at a round's end makes the round now starting the final one.
    const result = addInfluence({ ...next, round: endedRound }, player.id, count);
    next = { ...result.state, round: state.round };
    notes.push(`${player.name} gains ${count} Christian influence from settlements in Christian lands.`, ...result.notes);
  }
  return { state: recordSettlementOwners(next), notes };
}

export function recordSettlementOwners(state: GameState): GameState {
  return { ...state, settlementOwnersAtRoundStart: Object.fromEntries(state.settlements.map((s) => [s.id, s.ownerId])) };
}

/** Last round of the game: the end of a Crusade, else the Christianisation final round, else Round 15. */
export function lastRound(state: GameState, normalFinalRound: number): number {
  if (state.crusade) return state.crusade.endRound;
  return state.christianisation ? state.christianisation.finalRound : normalFinalRound;
}

/** True while a clan must choose its religion before doing anything else this turn. */
export function mustChooseReligion(state: GameState, playerId: PlayerId): boolean {
  const player = state.players.find((p) => p.id === playerId);
  return Boolean(state.christianisation && state.round >= state.christianisation.finalRound && player && !player.religionChosen && !player.eliminated);
}

/** D-060: Christian clans gain +1 Silver per Trading Post or Town at production. */
export function christianSilverProduction(state: GameState): ProductionResult[] {
  return state.settlements
    .filter((s) => DEVELOPED.has(s.level) && state.players.find((p) => p.id === s.ownerId)?.religion === "christian")
    .flatMap((s) => {
      const regionId = state.territories.find((t) => t.id === s.territoryId)?.regionId;
      return regionId ? [{ playerId: s.ownerId, regionId, resource: "silver" as const, amount: 1, source: "primary" as const }] : [];
    });
}

/** D-060: a clan that has chosen to remain pagan recruits for 1 Provision and no Silver. */
export function paganRecruitCost(state: GameState, playerId: PlayerId): { provisions: number; silver: number } | undefined {
  const player = state.players.find((p) => p.id === playerId);
  return player?.religionChosen && player.religion === "pagan" ? { provisions: 1, silver: 0 } : undefined;
}

/** Whether the clan may Send Envoys now (contact, unless the "envoys anywhere" experiment is on). */
export function canSendEnvoys(state: GameState, playerId: PlayerId): boolean {
  return Boolean(state.balanceVariant?.envoysAnywhere) || hasChristianContact(state, playerId);
}
