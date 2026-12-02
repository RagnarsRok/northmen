/**
 * Gathering (secondary production, §4). Resource Transportation was removed with
 * central stores (D-065).
 */
import type { GameState, PlayerId, RegionId } from "../../engine/types";
import { calculateSecondaryProduction, type ProductionResult } from "./production";
import { reduceGathering } from "../endgame/ragnarok";
import { applyProduction } from "./applyProduction";

/**
 * Regions where the clan gathers (D-066, 2 December 2026): every region where
 * it controls at least one territory. Replaces the "established presence" rule
 * of D-050 (main settlement's region, or 2+ territories).
 */
export function getEligibleGatheringRegions(state: GameState, playerId: PlayerId): Set<RegionId> {
  return new Set(state.territories.filter((t) => t.ownerId === playerId).map((t) => t.regionId));
}

/** What one Gathering action would produce: 1 secondary resource per controlled territory, everywhere (D-066). */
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
