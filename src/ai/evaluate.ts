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
import { getMarchDestinations, getSailDestinations } from "../engine/commands";
import { FINAL_ROUND, VP, calculateScores } from "../systems/scoring/scoring";
import { CHRISTIANISATION_VP, MIN_OWN_CONTRIBUTION, christianInfluence, hasChristianContact, influenceThreshold, lastRound } from "../systems/endgame/christianisation";
import { calculateOutpostCost } from "../systems/settlements/settlements";
import { getStore } from "../systems/resources/stores";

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
  firstLongboat: 1.6,
  /** Per unclaimed territory (up to 3) a crewed longboat can reach next action. */
  seaReach: 0.25,
  /** A first territory in a region no rival holds yet (path to regional control). */
  foothold: 0.6,
  /** Expected worth of an undiscovered site's token (about 0.6 VP or 2.5 resources). */
  discovery: 1.0,
  outpostReady: 0.8,
  /** Share of the Christianisation VP a clan expects from full progress (own share and track). */
  influenceHope: 1.5,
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
  const store = getStore(state, playerId);
  const silverHeld = store.silver;
  let value = mine.total - mine.silver + silverHeld / (state.balanceVariant?.silverPerVp ?? VP.silverPerVp);

  // Resources and warriors are worth something only while they can still be used.
  const left = roundsLeft(state);
  const saving = !me.fourActionsUnlocked && left > 3;
  // Resources have diminishing value: the first units pay for the next builds;
  // a hoard beyond that is worth little. (One central store, D-065.)
  {
    const inv = store;
    const tiered = (amount: number, high: number, cap: number) => Math.min(amount, cap) * high + Math.max(0, amount - cap) * WEIGHTS.resource;
    value += tiered(inv.timber, saving ? WEIGHTS.buildingResource : WEIGHTS.resource * 1.5, 10) * f;
    value += tiered(inv.iron, WEIGHTS.resource * 1.5, 6) * f;
    // D-063: Fish pays for Provisions, so both count together.
    value += tiered(inv.provisions + inv.fish, WEIGHTS.provisions, 12) * f;
    value += inv.silver * WEIGHTS.silverExtra * f;
  }

  const myArmies = state.armies.filter((a) => a.ownerId === playerId);
  value += myArmies.reduce((n, a) => n + a.warriorCount, 0) * WEIGHTS.warrior * f;

  // Footholds: a region where the clan holds land, no rival does, and unclaimed land remains is a
  // path to regional control (2 VP, D-052). This also draws the clan to islands and the British Isles.
  {
    const regionsHeld = new Map<string, { mine: number; rival: boolean; free: number }>();
    for (const t of state.territories) {
      const r = regionsHeld.get(t.regionId) ?? { mine: 0, rival: false, free: 0 };
      if (t.ownerId === playerId) r.mine += 1;
      else if (t.ownerId) r.rival = true;
      else r.free += 1;
      regionsHeld.set(t.regionId, r);
    }
    for (const army of state.armies) {
      if (army.ownerId !== playerId || army.longboatId) continue;
      const t = state.territories.find((x) => x.id === army.territoryId);
      if (t && !t.ownerId) {
        const r = regionsHeld.get(t.regionId)!;
        r.mine += 0.8;
      }
    }
    for (const r of regionsHeld.values()) {
      if (r.mine > 0 && r.mine < 2 && !r.rival && r.free > 0) value += WEIGHTS.foothold * f;
    }
  }

  // D-069: holding an undiscovered site means its Discovery comes with control next turn.
  for (const army of myArmies) {
    if (army.longboatId || !state.discoveries?.[army.territoryId]) continue;
    const t = state.territories.find((x) => x.id === army.territoryId);
    if (t && t.ownerId !== playerId) value += WEIGHTS.discovery;
  }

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
    const affordable = store.timber >= cost.timber && store.provisions + store.fish >= cost.provisions;
    const ready = affordable && myArmies.some((a) => {
      const t = state.territories.find((x) => x.id === a.territoryId);
      return Boolean(t && t.ownerId === playerId && !a.longboatId && !state.settlements.some((s) => s.territoryId === t.id));
    });
    if (ready) value += WEIGHTS.outpostReady;
  }

  // A first longboat opens the islands and the British Isles; its worth fades as the game ends.
  if (state.longboats.some((b) => b.ownerId === playerId)) value += WEIGHTS.firstLongboat * f;
  // A crewed longboat is worth more near unclaimed land it can reach next action (coast or one ocean crossing).
  for (const boat of state.longboats.filter((b) => b.ownerId === playerId && b.location !== "at-sea")) {
    if (!state.armies.some((a) => a.longboatId === boat.id)) continue;
    const { coastal, ocean } = getSailDestinations(state, boat.id);
    const open = new Set([...coastal.keys(), ...ocean].filter((id) => !state.territories.find((t) => t.id === id)?.ownerId));
    value += Math.min(3, open.size) * WEIGHTS.seaReach * Math.max(f, 0.5);
  }

  value += me.actionCardIds.length * WEIGHTS.card * f;
  // Christianisation (D-061): worth its VP to a clan that could trigger it, more so when
  // the clan leads (the game then ends early). Progress counts the clan's own share (3 needed)
  // and the shared track (4 per clan).
  if (!state.christianisation) {
    const own = Math.min(MIN_OWN_CONTRIBUTION, state.influenceContributed?.[playerId] ?? 0) / MIN_OWN_CONTRIBUTION;
    const track = Math.min(1, christianInfluence(state) / influenceThreshold(state));
    const leading = scores.every((s) => s.playerId === playerId || s.total <= (scores.find((x) => x.playerId === playerId)?.total ?? 0));
    const reach = hasChristianContact(state, playerId) ? 1 : 0.4;
    value += CHRISTIANISATION_VP * WEIGHTS.influenceHope * reach * (leading ? 1.5 : 1) * (0.5 * own + 0.5 * track);
  }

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
