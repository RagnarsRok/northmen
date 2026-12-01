
import type {
  GameState,
  PlayerId,
  PortId,
  ResourceInventory,
  ResourceType,
} from "../../engine/types";
import { captureDockedLongboatByPortOccupation } from "../longboats/longboats";

const RESOURCE_TYPES: ResourceType[] = ["timber", "iron", "provisions", "fish", "silver"];

/**
 * PLACEHOLDER base port construction cost (OPEN-011): not an approved value.
 * 2 Timber, 1 Iron, 1 Provision.
 */
export const PORT_CONSTRUCTION_COST: ResourceInventory = {
  timber: 2,
  iron: 1,
  provisions: 1,
  fish: 0,
  silver: 0,
};

/**
 * PLACEHOLDER surcharge added to the port cost when another clan already has a
 * settlement or port in the same region. The rule is confirmed in the Master
 * Specification (§3.5); the amount is not and must be balanced.
 */
export const PORT_RIVAL_PRESENCE_SURCHARGE: ResourceInventory = {
  timber: 0,
  iron: 0,
  provisions: 0,
  fish: 0,
  silver: 1,
};

/** True when another clan has a settlement or port in the territory's region. */
export function hasRivalPresenceInRegion(
  state: GameState,
  playerId: PlayerId,
  regionId: string,
): boolean {
  const regionTerritoryIds = new Set(
    state.territories
      .filter((territory) => territory.regionId === regionId)
      .map((territory) => territory.id),
  );

  return (
    state.settlements.some(
      (settlement) =>
        settlement.ownerId !== playerId &&
        regionTerritoryIds.has(settlement.territoryId),
    ) ||
    state.ports.some(
      (port) =>
        port.ownerId !== playerId && regionTerritoryIds.has(port.territoryId),
    )
  );
}

/** Returns the full cost of a port in the given territory for the player. */
/** Harbour Masons (Bonus Card): no rival surcharge and 1 less Timber. */
export interface PortCostOptions {
  ignoreSurcharge?: boolean;
  timberDiscount?: number;
}

export function getPortConstructionCost(
  state: GameState,
  playerId: PlayerId,
  territoryId: string,
  options: PortCostOptions = {},
): ResourceInventory {
  const territory = state.territories.find((item) => item.id === territoryId);
  const surcharge =
    !options.ignoreSurcharge && territory && hasRivalPresenceInRegion(state, playerId, territory.regionId);

  const cost = { ...PORT_CONSTRUCTION_COST };
  cost.timber = Math.max(0, cost.timber - (options.timberDiscount ?? 0));

  if (surcharge) {
    for (const resource of RESOURCE_TYPES) {
      cost[resource] += PORT_RIVAL_PRESENCE_SURCHARGE[resource];
    }
  }

  return cost;
}

/**
 * Checks whether a player can construct a port
 * in the specified territory.
 *
 * Requirements:
 * - Territory exists and is a designated port site (§3.5).
 * - Player controls the territory (D-042, confirmed 28 Nov 2026).
 * - At least one of the player's warriors is present in the territory when
 *   building; it need not stay afterwards (D-042).
 * - No port already exists there.
 * - The player can pay the cost, including any rival-presence surcharge,
 *   from their storage in that region.
 */
export function canConstructPort(
  state: GameState,
  playerId: PlayerId,
  territoryId: string,
  options: PortCostOptions = {}
): boolean {
  const territory = state.territories.find(
    (item) => item.id === territoryId
  );

  if (
    !territory ||
    territory.portSite !== true ||
    territory.ownerId !== playerId
  ) {
    return false;
  }

  if (
    state.ports.some(
      (port) => port.territoryId === territoryId
    )
  ) {
    return false;
  }

  const hasWarrior = state.armies.some(
    (army) =>
      army.ownerId === playerId &&
      army.territoryId === territoryId &&
      army.warriorCount >= 1 &&
      !army.longboatId
  );

  if (!hasWarrior) {
    return false;
  }

  const region = state.regions.find(
    (item) => item.id === territory.regionId
  );

  if (!region) {
    return false;
  }

  const inventory = region.storage[playerId];

  if (!inventory) {
    return false;
  }

  const cost = getPortConstructionCost(state, playerId, territoryId, options);

  return RESOURCE_TYPES.every((resource) => inventory[resource] >= cost[resource]);
}

/**
 * Constructs a port in a valid coastal territory.
 *
 * Returns the original state if construction is invalid.
 * Otherwise, deducts resources and adds the new port.
 */
export function constructPort(
  state: GameState,
  playerId: PlayerId,
  territoryId: string,
  portId: PortId,
  options: PortCostOptions = {}
): GameState {
  if (!canConstructPort(state, playerId, territoryId, options)) {
    return state;
  }

  if (state.ports.some((port) => port.id === portId)) {
    return state;
  }

  const territory = state.territories.find(
    (item) => item.id === territoryId
  );

  if (!territory) {
    return state;
  }

  const region = state.regions.find(
    (item) => item.id === territory.regionId
  );

  if (!region) {
    return state;
  }

  const inventory = region.storage[playerId];

  if (!inventory) {
    return state;
  }

  const cost = getPortConstructionCost(state, playerId, territoryId, options);
  const remaining = { ...inventory };

  for (const resource of RESOURCE_TYPES) {
    remaining[resource] -= cost[resource];
  }

  return {
    ...state,
    regions: state.regions.map((item) =>
      item.id === region.id
        ? {
            ...item,
            storage: {
              ...item.storage,
              [playerId]: remaining,
            },
          }
        : item
    ),
    ports: [
      ...state.ports,
      {
        id: portId,
        ownerId: playerId,
        territoryId,
      },
    ],
  };
}

/**
 * Transfers ownership of a port after successful combat.
 * This function does not resolve combat or change territory/settlement ownership.
 * A docked longboat is also captured when the new owner has a warrior occupying
 * the port territory, as required by the maritime rules.
 */
export function capturePort(
  state: GameState,
  newOwnerId: PlayerId,
  portId: PortId
): GameState {
  const port = state.ports.find(
    (item) => item.id === portId
  );

  if (!port || port.ownerId === newOwnerId) {
    return state;
  }

  const updatedState: GameState = {
    ...state,
    ports: state.ports.map((item) =>
      item.id === portId
        ? { ...item, ownerId: newOwnerId }
        : item
    ),
  };

  // A docked longboat is captured only when the new owner also has a
  // warrior occupying the port territory.
  return captureDockedLongboatByPortOccupation(updatedState, newOwnerId, portId);
}
