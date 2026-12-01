
import { applyImmediateOutpostUnlock } from "../turns/turns";
import type {
  GameState,
  PlayerId,
  SettlementLevel,
} from "../../engine/types";

/** Reduces every resource of a cost by `discount`, never below 0. */
function discountCost(cost: SettlementCost, discount: number): SettlementCost {
  if (!discount) return cost;
  return {
    timber: Math.max(0, cost.timber - discount),
    iron: Math.max(0, cost.iron - discount),
    provisions: Math.max(0, cost.provisions - discount),
    silver: Math.max(0, cost.silver - discount),
  };
}

/**
 * The development order of settlements in NORTHMEN.
 */
export const SETTLEMENT_LEVELS: readonly SettlementLevel[] = [
  "outpost",
  "village",
  "trading-post",
  "town",
];

/**
 * Returns the next development level.
 *
 * Returns null if the settlement is already a Town.
 */
export function getNextSettlementLevel(
  currentLevel: SettlementLevel
): SettlementLevel | null {
  const currentIndex = SETTLEMENT_LEVELS.indexOf(currentLevel);

  if (currentIndex === -1 || currentIndex === SETTLEMENT_LEVELS.length - 1) {
    return null;
  }

  return SETTLEMENT_LEVELS[currentIndex + 1];
}

/**
 * Checks whether a settlement can be upgraded further.
 */
export function canUpgradeSettlement(
  currentLevel: SettlementLevel
): boolean {
  return getNextSettlementLevel(currentLevel) !== null;
}

/**
 * Resource costs for constructing or upgrading a settlement.
 */
export interface SettlementCost {
  timber: number;
  iron: number;
  provisions: number;
  silver: number;
}

/**
 * Calculates the total development level across all settlements.
 * This will be used to determine increasing construction costs.
 */
export function calculateTotalSettlementDevelopment(
  levels: SettlementLevel[]
): number {
  const developmentValues: Record<SettlementLevel, number> = {
    outpost: 1,
    village: 2,
    "trading-post": 3,
    town: 4,
  };

  return levels.reduce(
    (total, level) => total + developmentValues[level],
    0
  );
}

/**
 * Checks whether a player has at least one warrior
 * stationed in a territory, as required to construct an Outpost.
 */
export function canConstructOutpost(
  state: GameState,
  playerId: PlayerId,
  territoryId: string
): boolean {
  const territory = state.territories.find(
    (item) => item.id === territoryId
  );

  if (!territory || territory.ownerId !== playerId) {
    return false;
  }

  if (
    state.settlements.some(
      (settlement) => settlement.territoryId === territoryId
    )
  ) {
    return false;
  }

  return state.armies.some(
    (army) =>
      army.ownerId === playerId &&
      army.territoryId === territoryId &&
      army.warriorCount >= 1
  );
}

/**
 * Calculates the resource costs for upgrading a settlement.
 *
 * Costs are based on:
 * - The next settlement development level.
 * - The player's total settlement development.
 *
 * Silver is required from Trading Post upgrades onwards.
 */
export function calculateSettlementUpgradeCost(
  currentLevel: SettlementLevel,
  totalDevelopment: number
): SettlementCost | null {
  const nextLevel = getNextSettlementLevel(currentLevel);

  if (nextLevel === null) {
    return null;
  }

  const developmentMultiplier = Math.max(1, totalDevelopment);

  const baseCosts: Record<SettlementLevel, SettlementCost> = {
    outpost: {
      timber: 2,
      iron: 0,
      provisions: 1,
      silver: 0,
    },
    village: {
      timber: 3,
      iron: 1,
      provisions: 2,
      silver: 0,
    },
    "trading-post": {
      timber: 4,
      iron: 2,
      provisions: 2,
      silver: 2,
    },
    town: {
      timber: 5,
      iron: 3,
      provisions: 3,
      silver: 4,
    },
  };

  const baseCost = baseCosts[nextLevel];

  return {
    timber: baseCost.timber * developmentMultiplier,
    iron: baseCost.iron * developmentMultiplier,
    provisions: baseCost.provisions * developmentMultiplier,
    silver: baseCost.silver * developmentMultiplier,
  };
}

/** Cost of founding a new Outpost: the Outpost base cost × total development (OPEN-011 values). */
export function calculateOutpostCost(totalDevelopment: number): SettlementCost {
  const multiplier = Math.max(1, totalDevelopment);
  return { timber: 2 * multiplier, iron: 0, provisions: 1 * multiplier, silver: 0 };
}

/**
 * Constructs a new Outpost.
 *
 * Requires:
 * - At least one stationed warrior.
 * - Sufficient regional resources.
 * - No existing settlement in the territory.
 *
 * Returns a new GameState without modifying the original.
 */
export function constructOutpost(
  state: GameState,
  playerId: PlayerId,
  territoryId: string,
  settlementId: string,
  /** Master Builders (Bonus Card): each resource costs this much less (minimum 0). */
  options: { discount?: number } = {}
): GameState {
  const territory = state.territories.find(
    (item) => item.id === territoryId
  );

  if (!territory || territory.ownerId !== playerId) {
    return state;
  }

  if (state.settlements.some(
    (settlement) => settlement.territoryId === territoryId
  )) {
    return state;
  }

  if (!canConstructOutpost(state, playerId, territoryId)) {
    return state;
  }

  const region = state.regions.find(
    (item) => item.id === territory.regionId
  );

  if (!region) {
    return state;
  }

  // Building an Outpost costs the Outpost cost (2 Timber, 1 Provision) × total
  // development. (Fixed 1 Dec 2026: this previously charged the Village cost,
  // the cost of upgrading *from* an Outpost.)
  const rawCost = calculateOutpostCost(
    calculateTotalSettlementDevelopment(
      state.settlements
        .filter((settlement) => settlement.ownerId === playerId)
        .map((settlement) => settlement.level)
    )
  );

if (!rawCost) {
  return state;
}
  const cost = discountCost(rawCost, options.discount ?? 0);

  const inventory = region.storage[playerId];

  if (
    !inventory ||
    inventory.timber < cost.timber ||
    inventory.iron < cost.iron ||
    inventory.provisions < cost.provisions ||
    inventory.silver < cost.silver
  ) {
    return state;
  }

  const built: GameState = {
    ...state,
    regions: state.regions.map((item) =>
      item.id === region.id
        ? {
            ...item,
            storage: {
              ...item.storage,
              [playerId]: {
                timber: inventory.timber - cost.timber,
                iron: inventory.iron - cost.iron,
                provisions: inventory.provisions - cost.provisions,
                fish: inventory.fish,
                silver: inventory.silver - cost.silver,
              },
            },
          }
        : item
    ),
    settlements: [
      ...state.settlements,
      {
        id: settlementId,
        ownerId: playerId,
        territoryId,
        level: "outpost",
        isMainSettlement: false,
      },
    ],
  };

  // D-003 (revised): building the 2nd Outpost unlocks 4 actions immediately.
  return applyImmediateOutpostUnlock(built, playerId);
}


/**
 * Upgrades an existing settlement by one development level.
 *
 * Requires:
 * - The settlement belongs to the player.
 * - The settlement is below Town level.
 * - Sufficient regional resources.
 *
 * Returns a new GameState without modifying the original.
 */
export function upgradeSettlement(
  state: GameState,
  playerId: PlayerId,
  settlementId: string,
  /** Master Builders (Bonus Card): each resource costs this much less (minimum 0). */
  options: { discount?: number } = {}
): GameState {
  const settlement = state.settlements.find(
    (item) => item.id === settlementId
  );

  if (!settlement || settlement.ownerId !== playerId) {
    return state;
  }

  const nextLevel = getNextSettlementLevel(settlement.level);

  if (nextLevel === null) {
    return state;
  }

  const territory = state.territories.find(
    (item) => item.id === settlement.territoryId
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

  const totalDevelopment = calculateTotalSettlementDevelopment(
    state.settlements
      .filter((item) => item.ownerId === playerId)
      .map((item) => item.level)
  );

  const rawCost = calculateSettlementUpgradeCost(
    settlement.level,
    totalDevelopment
  );

  if (rawCost === null) {
    return state;
  }
  const cost = discountCost(rawCost, options.discount ?? 0);

  const inventory = region.storage[playerId];

  if (
    !inventory ||
    inventory.timber < cost.timber ||
    inventory.iron < cost.iron ||
    inventory.provisions < cost.provisions ||
    inventory.silver < cost.silver
  ) {
    return state;
  }

  return {
    ...state,
    regions: state.regions.map((item) =>
      item.id === region.id
        ? {
            ...item,
            storage: {
              ...item.storage,
              [playerId]: {
                ...inventory,
                timber: inventory.timber - cost.timber,
                iron: inventory.iron - cost.iron,
                provisions: inventory.provisions - cost.provisions,
                silver: inventory.silver - cost.silver,
              },
            },
          }
        : item
    ),
    settlements: state.settlements.map((item) =>
      item.id === settlementId
        ? {
            ...item,
            level: nextLevel,
          }
        : item
    ),
  };
}

/**
 * Transfers a captured settlement to another player.
 *
 * The settlement keeps its current development level.
 * Returns a new GameState without modifying the original.
 */

/**
 * Transfers a captured settlement to another player.
 *
 * The settlement keeps its current development level.
 * The attacker receives main-settlement status only if they
 * do not already have a main settlement.
 *
 * If the captured settlement was the defender's main settlement,
 * the defender may nominate one of their remaining Outposts
 * as their replacement main settlement.
 *
 * Returns a new GameState without modifying the original.
 */
export function captureSettlement(
  state: GameState,
  newOwnerId: PlayerId,
  settlementId: string,
  replacementMainSettlementId?: string
): GameState {
  const settlement = state.settlements.find(
    (item) => item.id === settlementId
  );

  if (!settlement || settlement.ownerId === newOwnerId) {
    return state;
  }

  const territory = state.territories.find(
    (item) => item.id === settlement.territoryId
  );

  if (!territory) {
    return state;
  }

  const previousOwnerId = settlement.ownerId;
  const previousOwnerLostMain = settlement.isMainSettlement;

  const attackerAlreadyHasMain = state.settlements.some(
    (item) =>
      item.ownerId === newOwnerId &&
      item.isMainSettlement
  );

  // Validate the defender's chosen replacement, if provided.
  if (replacementMainSettlementId) {
    const replacement = state.settlements.find(
      (item) => item.id === replacementMainSettlementId
    );

    if (
      !previousOwnerLostMain ||
      !replacement ||
      replacement.ownerId !== previousOwnerId ||
      replacement.level !== "outpost" ||
      replacement.id === settlementId
    ) {
      return state;
    }
  }

  return {
    ...state,

    territories: state.territories.map((item) =>
      item.id === territory.id
        ? { ...item, ownerId: newOwnerId }
        : item
    ),

    settlements: state.settlements.map((item) => {
      if (item.id === settlementId) return { ...item, ownerId: newOwnerId, isMainSettlement: !attackerAlreadyHasMain };
      if (replacementMainSettlementId && item.id === replacementMainSettlementId) return { ...item, isMainSettlement: true };
      return item;
    }),
    // A port in a settlement territory transfers with the settlement.
    ports: state.ports.map((port) => port.territoryId === territory.id && port.ownerId === previousOwnerId ? { ...port, ownerId: newOwnerId } : port),
  };
}


