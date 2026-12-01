/**
 * Gathering (secondary production) and Resource Transportation (§4).
 */
import type { GameState, PlayerId, RegionId, ResourceInventory, ResourceType } from "../../engine/types";
import { calculateSecondaryProduction, type ProductionResult } from "./production";
import { reduceGathering } from "../endgame/ragnarok";
import { applyProduction } from "./applyProduction";

const RESOURCES: ResourceType[] = ["timber", "iron", "provisions", "fish", "silver"];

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

function hasSettlementInRegion(state: GameState, playerId: PlayerId, regionId: RegionId): boolean {
  return state.settlements.some(
    (s) => s.ownerId === playerId && state.territories.find((t) => t.id === s.territoryId)?.regionId === regionId,
  );
}

/**
 * One Resource Transportation action (§4): moves any quantities from one of the
 * clan's regional pools to another. The clan must own a settlement in both
 * regions. No physical transport is needed; enemy territory does not block it.
 */
export function transportResources(
  state: GameState,
  playerId: PlayerId,
  fromRegionId: RegionId,
  toRegionId: RegionId,
  amounts: Partial<ResourceInventory>,
  /** Swift Carts (Bonus Card): the destination needs only a controlled territory, not a settlement. */
  options: { destinationNeedsOnlyControl?: boolean } = {},
): GameState {
  if (fromRegionId === toRegionId) throw new Error("Choose two different regions.");
  const from = state.regions.find((r) => r.id === fromRegionId);
  const to = state.regions.find((r) => r.id === toRegionId);
  if (!from || !to) throw new Error("Both regions must exist.");
  const destinationOk = options.destinationNeedsOnlyControl
    ? state.territories.some((t) => t.regionId === toRegionId && t.ownerId === playerId)
    : hasSettlementInRegion(state, playerId, toRegionId);
  if (!hasSettlementInRegion(state, playerId, fromRegionId) || !destinationOk) {
    throw new Error(
      options.destinationNeedsOnlyControl
        ? "You need a settlement in the origin region and a controlled territory in the destination region."
        : "You need a settlement in both regions to transport resources.",
    );
  }
  const source = from.storage[playerId];
  const target = to.storage[playerId] ?? { timber: 0, iron: 0, provisions: 0, fish: 0, silver: 0 };
  if (!source) throw new Error("You have no stores in the origin region.");

  let total = 0;
  for (const resource of RESOURCES) {
    const amount = amounts[resource] ?? 0;
    if (!Number.isInteger(amount) || amount < 0) throw new Error("Quantities must be whole numbers of 0 or more.");
    if (amount > source[resource]) throw new Error(`Not enough ${resource} in ${from.name}.`);
    total += amount;
  }
  if (total === 0) throw new Error("Choose something to transport.");

  const nextSource = { ...source };
  const nextTarget = { ...target };
  for (const resource of RESOURCES) {
    const amount = amounts[resource] ?? 0;
    nextSource[resource] -= amount;
    nextTarget[resource] += amount;
  }

  return {
    ...state,
    regions: state.regions.map((r) =>
      r.id === fromRegionId
        ? { ...r, storage: { ...r.storage, [playerId]: nextSource } }
        : r.id === toRegionId
          ? { ...r, storage: { ...r.storage, [playerId]: nextTarget } }
          : r,
    ),
  };
}
