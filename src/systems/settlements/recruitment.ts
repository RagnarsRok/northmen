
import type {
  GameState,
  PlayerId,
  SettlementLevel,
} from "../../engine/types";
import { recruitmentProvisionsSurcharge } from "../endgame/ragnarok";
import { availableProvisions, spendProvisions } from "../resources/provisions";
import { getStore, setStore } from "../resources/stores";

// Provisional recruitment capacities.
// These values can be adjusted during balancing.
export const RECRUITMENT_CAPACITY: Record<SettlementLevel, number> = {
  outpost: 1,
  village: 1,
  "trading-post": 2,
  town: 3,
};

// Provisional cost per recruited warrior.
export const RECRUITMENT_COST = {
  provisions: 1,
  silver: 1,
};

/**
 * Returns the recruitment capacity of a settlement.
 */
export function getRecruitmentCapacity(
  level: SettlementLevel
): number {
  return RECRUITMENT_CAPACITY[level];
}

/**
 * Returns how many recruitment spaces remain
 * at a settlement during the current turn.
 */
export function getRemainingRecruitmentCapacity(
  state: GameState,
  settlementId: string
): number {
  const settlement = state.settlements.find(
    (item) => item.id === settlementId
  );

  if (!settlement) {
    return 0;
  }

  const capacity = getRecruitmentCapacity(settlement.level);
  const used = state.recruitmentUsed[settlementId] ?? 0;

  return Math.max(0, capacity - used);
  
}

/**
 * Recruits warriors at an owned settlement.
 *
 * Warriors join an existing friendly army in the territory.
 * If no friendly army exists, a new army is created.
 *
 * The supplied newArmyId is used only when a new army
 * needs to be created.
 */
export function recruitWarriors(
  state: GameState,
  playerId: PlayerId,
  settlementId: string,
  warriorCount: number,
  newArmyId: string,
  /** Bonus Cards: Call to Arms (+1 capacity), Mercenaries (2 Silver per warrior). */
  options: { extraCapacity?: number; costPerWarrior?: { provisions: number; silver: number } } = {}
): GameState {
  const settlement = state.settlements.find(
    (item) => item.id === settlementId
  );

  if (
    !settlement ||
    settlement.ownerId !== playerId ||
    !Number.isInteger(warriorCount) ||
    warriorCount <= 0
  ) {
    return state;
  }

  const remainingCapacity =
    getRemainingRecruitmentCapacity(state, settlementId) + (options.extraCapacity ?? 0);

  if (warriorCount > remainingCapacity) {
    return state;
  }

  const territory = state.territories.find(
    (item) => item.id === settlement.territoryId
  );

  if (!territory) {
    return state;
  }

  // D-065: paid from the clan's central store.
  const inventory = getStore(state, playerId);

  const baseCost = options.costPerWarrior ?? RECRUITMENT_COST;
  // The Omens and Fimbulwinter (Ragnarök Stages 1–2) add Provisions to every recruit.
  const perWarrior = { ...baseCost, provisions: baseCost.provisions + recruitmentProvisionsSurcharge(state) };
  const totalProvisions =
    perWarrior.provisions * warriorCount;
  const totalSilver =
    perWarrior.silver * warriorCount;

  if (
    availableProvisions(inventory) < totalProvisions ||
    inventory.silver < totalSilver
  ) {
    return state;
  }

  const existingArmy = state.armies.find(
    (army) =>
      army.ownerId === playerId &&
      army.territoryId === settlement.territoryId
  );

  const updatedArmies = existingArmy
    ? state.armies.map((army) =>
        army.id === existingArmy.id
          ? {
              ...army,
              warriorCount: army.warriorCount + warriorCount,
            }
          : army
      )
    : [
        ...state.armies,
        {
          id: newArmyId,
          ownerId: playerId,
          territoryId: settlement.territoryId,
          warriorCount,
        },
      ];

  return {
    ...setStore(state, playerId, {
      ...(spendProvisions(inventory, totalProvisions) ?? inventory),
      silver: inventory.silver - totalSilver,
    }),
    armies: updatedArmies,
    recruitmentUsed: {
      ...state.recruitmentUsed,
      [settlementId]:
        (state.recruitmentUsed[settlementId] ?? 0) +
        warriorCount,
    },
  };
}
