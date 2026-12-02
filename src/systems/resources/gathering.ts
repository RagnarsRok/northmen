/**
 * Gathering (secondary production, §4). Resource Transportation was removed with
 * central stores (D-065).
 */
import type { GameState, PlayerId, RegionId } from "../../engine/types";
import { calculateSecondaryProduction, type ProductionResult } from "./production";
import { reduceGathering } from "../endgame/ragnarok";
import { applyProduction } from "./applyProduction";

/** D-050: established presence = controlling at least this many territories in a region. */
export const ESTABLISHED_PRESENCE_TERRITORIES = 2;

/**
 * Regions where the clan may gather (§4, D-050): the region of its main
 * settlement, plus every region where it controls at least 2 territories.
 */
export function getEligibleGatheringRegions(state: GameState, playerId: PlayerId): Set<RegionId> {
  const eligible = new Set<RegionId>();
  const main = state.settlements.find((s) => s.ownerId === playerId && s.isMainSettlement);
  const mainRegion = main && state.territories.find((t) => t.id === main.territoryId)?.regionId;
  if (mainRegion) eligible.add(mainRegion);

  const counts = new Map<RegionId, number>();
  for (const t of state.territories) {
    if (t.ownerId === playerId) counts.set(t.regionId, (counts.get(t.regionId) ?? 0) + 1);
  }
  for (const [regionId, count] of counts) {
    if (count >= ESTABLISHED_PRESENCE_TERRITORIES) eligible.add(regionId);
  }
  return eligible;
}

/** What one Gathering action would produce: 1 secondary resource per controlled territory in every eligible region. */
export function previewGathering(state: GameState, playerId: PlayerId): ProductionResult[] {
  const eligible = getEligibleGatheringRegions(state, playerId);
  const territoryIds = state.territories
    .filter((t) => t.ownerId === playerId && eligible.has(t.regionId))
    .map((t) => t.id);
  // The Omens and Fimbulwinter (Ragnarök) reduce what each region yields.
  return reduceGathering(state, calculateSecondaryProduction(state, playerId, territoryIds));
}

/** Performs one Gathering action. Settlement development bonuses are not applied yet (values open). */
export function gather(state: GameState, playerId: PlayerId): { state: GameState; results: ProductionResult[] } {
  const results = previewGathering(state, playerId);
  return { state: applyProduction(state, results), results };
}
