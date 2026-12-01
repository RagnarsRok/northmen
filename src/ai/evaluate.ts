/**
 * Position evaluation for the computer player (heuristic, not a rule).
 *
 * value = my projected final score
 *       + what my assets are still worth for the rest of the game
 *       − exposure of my settlements to enemy armies
 *       − a quarter of the strongest rival's score (so hurting the leader counts).
 * Weights are tuning values for the AI only; they never change the game rules.
 */
import type { GameState, PlayerId, TerritoryId } from "../engine/types";
import { getMarchDestinations } from "../engine/commands";
import { FINAL_ROUND, VP, calculateScores } from "../systems/scoring/scoring";
import { lastRound } from "../systems/endgame/christianisation";
import { calculateOutpostCost } from "../systems/settlements/settlements";

const DEVELOPMENT = { outpost: 1, village: 2, "trading-post": 3, town: 4 } as const;

export const WEIGHTS = {
  warrior: 0.6,
  resource: 0.08,
  silverExtra: 0.04,
  occupying: 0.7,
  /** Per remaining round: two extra actions a turn. */
  fourActionsPerRound: 0.6,
  /** Per remaining round, for each of the first two Outposts (progress towards 4 actions). */
  outpostProgressPerRound: 0.25,
  /** Timber, Iron and Provisions are worth more while the clan still needs Outposts. */
  buildingResource: 0.22,
  provisions: 0.12,
  /** Per remaining round: each territory produces 1 resource every round. */
  territoryIncomePerRound: 0.09,
  card: 0.25,
  outpostReady: 0.8,
  influence: 0.15,
  exposurePerWarrior: 0.35,
  rivalShare: 0.25,
};

/** 1 early in the game, falling to about 0.17 in the last round: future value of assets. */
export function roundsLeft(state: GameState): number {
  return Math.max(0, lastRound(state, FINAL_ROUND) - state.round) + 1;
}

export function futureFactor(state: GameState): number {
  return Math.min(1, roundsLeft(state) / 6);
}

/** Warriors of other clans that could reach each territory this turn (land, up to 3 steps). */
export function enemyReach(state: GameState, playerId: PlayerId): Map<TerritoryId, number> {
  const reach = new Map<TerritoryId, number>();
  for (const army of state.armies) {
    if (army.ownerId === playerId || army.longboatId) continue;
    const owner = state.players.find((p) => p.id === army.ownerId);
    if (!owner || owner.eliminated) continue;
    for (const id of getMarchDestinations(state, army.id).keys()) reach.set(id, (reach.get(id) ?? 0) + army.warriorCount);
  }
  return reach;
}

export function evaluate(state: GameState, playerId: PlayerId, reach?: Map<TerritoryId, number>): number {
  const scores = calculateScores(state);
  const mine = scores.find((s) => s.playerId === playerId);
  const me = state.players.find((p) => p.id === playerId);
  if (!mine || !me || me.eliminated) return -1000;
  const f = futureFactor(state);

  // Silver scores 1 VP per 5 (§11); the evaluation counts it smoothly so that
  // spending 1 Silver from a pile of 10 does not look like losing a whole VP.
  const silverHeld = state.regions.reduce((n, r) => n + (r.storage[playerId]?.silver ?? 0), 0);
  let value = mine.total - mine.silver + silverHeld / VP.silverPerVp;

  // Resources and warriors are worth something only while they can still be used.
  const left = roundsLeft(state);
  const saving = !me.fourActionsUnlocked && left > 3;
  // Resources have diminishing value per region: the first few units pay for the
  // next build; a hoard beyond that is worth little.
  for (const region of state.regions) {
    const inv = region.storage[playerId];
    if (!inv) continue;
    const tiered = (amount: number, high: number, cap: number) => Math.min(amount, cap) * high + Math.max(0, amount - cap) * WEIGHTS.resource;
    value += tiered(inv.timber, saving ? WEIGHTS.buildingResource : WEIGHTS.resource * 1.5, 6) * f;
    value += tiered(inv.iron, WEIGHTS.resource * 1.5, 4) * f;
    // D-063: Fish pays for Provisions, so both count together.
    value += tiered(inv.provisions + inv.fish, WEIGHTS.provisions, 8) * f;
    value += inv.silver * WEIGHTS.silverExtra * f;
  }

  const myArmies = state.armies.filter((a) => a.ownerId === playerId);
  value += myArmies.reduce((n, a) => n + a.warriorCount, 0) * WEIGHTS.warrior * f;

  // Territories being occupied (control passes after a full turn, O-002).
  const occupying = new Set<TerritoryId>();
  for (const army of myArmies) {
    if (army.longboatId) continue;
    const t = state.territories.find((x) => x.id === army.territoryId);
    if (!t || t.ownerId === playerId) continue;
    const contested =
      state.armies.some((a) => a.territoryId === t.id && a.ownerId !== playerId && !a.longboatId) ||
      state.settlements.some((s) => s.territoryId === t.id && s.ownerId !== playerId);
    if (!contested) occupying.add(t.id);
  }
  value += occupying.size * (WEIGHTS.occupying * Math.max(f, 0.6) + WEIGHTS.territoryIncomePerRound * 0.8 * (left - 1));
  value += mine.territories * WEIGHTS.territoryIncomePerRound * (left - 1);

  // The second Outpost unlocks 4 actions for the rest of the game (D-003).
  if (me.fourActionsUnlocked) value += WEIGHTS.fourActionsPerRound * (left - 1);
  else value += Math.min(2, state.settlements.filter((s) => s.ownerId === playerId && !s.isMainSettlement).length) * WEIGHTS.outpostProgressPerRound * left;

  // Being positioned to found an Outpost (warrior on an unsettled own territory in a region that can pay).
  if (!me.fourActionsUnlocked && left > 3) {
    const dev = state.settlements.filter((s) => s.ownerId === playerId).reduce((n, s) => n + DEVELOPMENT[s.level], 0);
    const cost = calculateOutpostCost(dev);
    const ready = myArmies.some((a) => {
      const t = state.territories.find((x) => x.id === a.territoryId);
      if (!t || t.ownerId !== playerId || a.longboatId || state.settlements.some((s) => s.territoryId === t.id)) return false;
      const inv = state.regions.find((r) => r.id === t.regionId)?.storage[playerId];
      return Boolean(inv && inv.timber >= cost.timber && inv.provisions >= cost.provisions);
    });
    if (ready) value += WEIGHTS.outpostReady;
  }

  value += me.actionCardIds.length * WEIGHTS.card * f;
  if (!state.christianisation) value += (state.influenceContributed?.[playerId] ?? 0) * WEIGHTS.influence;

  // Exposure: enemy warriors able to reach a settlement beyond its garrison.
  const threats = reach ?? enemyReach(state, playerId);
  for (const s of state.settlements) {
    if (s.ownerId !== playerId) continue;
    const garrison = myArmies.filter((a) => a.territoryId === s.territoryId && !a.longboatId).reduce((n, a) => n + a.warriorCount, 0);
    const exposure = Math.max(0, (threats.get(s.territoryId) ?? 0) - garrison);
    const atStake = VP.settlement[s.level] + VP.perTerritory + VP.perSettlementCaptured + (s.isMainSettlement ? 1.5 : 0.5);
    value -= Math.min(exposure * WEIGHTS.exposurePerWarrior, atStake);
  }

  const rival = Math.max(0, ...scores.filter((s) => s.playerId !== playerId && !s.eliminated).map((s) => s.total));
  value -= rival * WEIGHTS.rivalShare;
  return value;
}
