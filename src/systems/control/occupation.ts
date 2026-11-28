/**
 * Ordinary territory control (O-002): a clan gains control of a territory
 * after its warriors have remained there for one full turn.
 *
 * Interpretation (OPEN-024, pending confirmation):
 * - At the end of a clan's turn, every territory where it has land warriors
 *   but no control is recorded as occupied by that clan, provided no enemy
 *   army or enemy settlement is present.
 * - At the start of that clan's next turn, control transfers if its warriors
 *   are still there and still unopposed.
 * - Territories containing an enemy settlement are never taken this way;
 *   settlement capture goes through combat (O-001).
 */
import type { GameState, PlayerId, TerritoryId } from "../../engine/types";

function hasLandWarriors(state: GameState, playerId: PlayerId, territoryId: TerritoryId): boolean {
  return state.armies.some(
    (army) =>
      army.ownerId === playerId &&
      army.territoryId === territoryId &&
      !army.longboatId &&
      army.warriorCount > 0,
  );
}

function isContested(state: GameState, playerId: PlayerId, territoryId: TerritoryId): boolean {
  return (
    state.armies.some(
      (army) =>
        army.ownerId !== playerId &&
        army.territoryId === territoryId &&
        !army.longboatId &&
        army.warriorCount > 0,
    ) ||
    state.settlements.some(
      (settlement) => settlement.territoryId === territoryId && settlement.ownerId !== playerId,
    )
  );
}

/** Records the active clan's unopposed occupations at the end of its turn. */
export function recordOccupations(state: GameState, playerId: PlayerId): GameState {
  const occupations = { ...(state.occupations ?? {}) };

  for (const [territoryId, occupier] of Object.entries(occupations)) {
    if (occupier === playerId) delete occupations[territoryId];
  }

  for (const territory of state.territories) {
    if (
      territory.ownerId !== playerId &&
      hasLandWarriors(state, playerId, territory.id) &&
      !isContested(state, playerId, territory.id)
    ) {
      occupations[territory.id] = playerId;
    }
  }

  return { ...state, occupations };
}

/** Transfers control of the clan's held occupations at the start of its turn. */
export function resolveOccupations(state: GameState, playerId: PlayerId): GameState {
  const occupations = { ...(state.occupations ?? {}) };
  const gained = new Set<TerritoryId>();

  for (const [territoryId, occupier] of Object.entries(occupations)) {
    if (occupier !== playerId) continue;
    delete occupations[territoryId];

    if (hasLandWarriors(state, playerId, territoryId) && !isContested(state, playerId, territoryId)) {
      gained.add(territoryId);
    }
  }

  return {
    ...state,
    occupations,
    territories: state.territories.map((territory) =>
      gained.has(territory.id) ? { ...territory, ownerId: playerId } : territory,
    ),
  };
}
