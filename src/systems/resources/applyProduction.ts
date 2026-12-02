import type { GameState } from "../../engine/types";
import { addResource } from "./resourceInventory";
import type { ProductionResult } from "./production";
import { getStore, setStore } from "./stores";

/**
 * Applies production results to each clan's central store (D-065).
 * The result's region still records where the resource was produced.
 * The original game state is never modified.
 */
export function applyProduction(state: GameState, productionResults: ProductionResult[]): GameState {
  let next = state;
  for (const result of productionResults) {
    if (!next.regions.some((r) => r.id === result.regionId)) {
      throw new Error(`Region ${result.regionId} does not exist.`);
    }
    next = setStore(next, result.playerId, addResource(getStore(next, result.playerId), result.resource, result.amount));
  }
  return next;
}
