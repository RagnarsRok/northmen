/**
 * New-game setup on the Layout 0.5 map.
 */
import type { GameState, ResourceInventory, SettlementLevel } from "./types";
import { createEmptyGameState } from "./initialState";
import { createLayout05Map, selectStartingTerritories } from "../data/map/layout05Map";

/**
 * PLACEHOLDER starting conditions (OPEN-023). The specification does not yet
 * define the main settlement's starting level, starting warriors or starting
 * resources. These values exist only so the prototype is playable.
 */
export const SETUP_PLACEHOLDERS = {
  mainSettlementLevel: "village" as SettlementLevel,
  startingWarriors: 3,
  startingResources: {
    timber: 4,
    iron: 2,
    provisions: 4,
    fish: 2,
    silver: 3,
  } as ResourceInventory,
};

/**
 * Creates a new game: Layout 0.5 map, random starting territories (G-022),
 * one main settlement and one army per clan, starting resources in the home
 * region, and the first player's turn ready to begin.
 */
export function createNewGame(
  playerNames: string[],
  random: () => number = Math.random,
): GameState {
  const base = createEmptyGameState(playerNames);
  const playerIds = base.players.map((player) => player.id);
  const { regions, territories } = createLayout05Map(playerIds);
  const starts = selectStartingTerritories(playerIds.length, random);

  const startOf = new Map(playerIds.map((id, i) => [id, starts[i]]));
  const regionOf = new Map(territories.map((t) => [t.id, t.regionId]));

  return {
    ...base,
    regions: regions.map((region) => ({
      ...region,
      storage: Object.fromEntries(
        playerIds.map((id) => [
          id,
          regionOf.get(startOf.get(id)!) === region.id
            ? { ...SETUP_PLACEHOLDERS.startingResources }
            : region.storage[id],
        ]),
      ),
    })),
    territories: territories.map((territory) => {
      const owner = playerIds.find((id) => startOf.get(id) === territory.id);
      return owner ? { ...territory, ownerId: owner } : territory;
    }),
    settlements: playerIds.map((id) => ({
      id: `settlement-${id}-main`,
      ownerId: id,
      territoryId: startOf.get(id)!,
      level: SETUP_PLACEHOLDERS.mainSettlementLevel,
      isMainSettlement: true,
    })),
    armies: playerIds.map((id) => ({
      id: `army-${id}-1`,
      ownerId: id,
      territoryId: startOf.get(id)!,
      warriorCount: SETUP_PLACEHOLDERS.startingWarriors,
    })),
    occupations: {},
    history: [],
  };
}
