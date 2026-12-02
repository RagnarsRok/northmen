
import type { GameState, ResourceType } from "../../engine/types";

export interface ProductionResult {
  playerId: string;
  regionId: string;
  resource: ResourceType;
  amount: number;
  source: "primary" | "secondary" | "port";
}

/**
 * Calculates automatic primary production.
 * Each owned territory produces one unit of its primary resource.
 * Silver is excluded from territorial production.
 */
export function calculatePrimaryProduction(
  state: GameState
): ProductionResult[] {
  const results: ProductionResult[] = [];

  for (const territory of state.territories) {
    if (!territory.ownerId) continue;
    if (territory.primaryResource === "silver") continue;

    results.push({
      playerId: territory.ownerId,
      regionId: territory.regionId,
      resource: territory.primaryResource,
      amount: 1,
      source: "primary",
    });
  }

  return results;
}

/**
 * Calculates secondary production for a gathering action.
 * Each eligible owned territory produces one unit.
 */
export function calculateSecondaryProduction(
  state: GameState,
  playerId: string,
  territoryIds: string[]
): ProductionResult[] {
  const results: ProductionResult[] = [];

  for (const territoryId of territoryIds) {
    const territory = state.territories.find(
      (item) => item.id === territoryId
    );

    if (!territory || territory.ownerId !== playerId) continue;
    if (territory.secondaryResource === "silver") continue;

    results.push({
      playerId,
      regionId: territory.regionId,
      resource: territory.secondaryResource,
      amount: 1,
      source: "secondary",
    });
  }

  return results;
}

/**
 * Calculates automatic Fish production from owned ports.
 * Each owned port produces one Fish per round.
 */
export function calculatePortProduction(
  state: GameState
): ProductionResult[] {
  return state.ports
    .map((port): ProductionResult => {
      const territory = state.territories.find(
        (item) => item.id === port.territoryId
      );

      return {
        playerId: port.ownerId,
        regionId: territory?.regionId ?? "",
        resource: "fish",
        amount: 1,
        source: "port",
      };
    })
    .filter((result) => result.regionId !== "");
}

/**
 * Applies production results to each clan's central store (D-065).
 *
 * Returns a new GameState without modifying the original.
 */
export function applyProductionResults(state: GameState, results: ProductionResult[]): GameState {
  const stores = { ...state.stores };
  for (const result of results) {
    const store = { ...(stores[result.playerId] ?? { timber: 0, iron: 0, provisions: 0, fish: 0, silver: 0 }) };
    store[result.resource] = (store[result.resource] ?? 0) + result.amount;
    stores[result.playerId] = store;
  }
  return { ...state, stores };
}
