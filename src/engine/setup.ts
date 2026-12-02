/**
 * New-game setup on the Layout 0.5 map.
 */
import type { GameState, ResourceInventory, SettlementLevel } from "./types";
import { createEmptyGameState } from "./initialState";
import { createLayout05Map, selectStartingTerritories } from "../data/map/layout05Map";
import { createBonusCardDeck } from "../data/cards/bonusCards";
import { createActionCardDeck } from "../systems/cards/actionCards";
import { placeDiscoveries } from "../systems/exploration/discoveries";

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
/** Developer test mode (D-027): generous starting resources for playtesting. Not a game rule. */
export const DEVELOPER_TEST_RESOURCES: ResourceInventory = {
  timber: 20,
  iron: 20,
  provisions: 20,
  fish: 20,
  silver: 20,
};

export function createNewGame(
  playerNames: string[],
  random: () => number = Math.random,
  /** startPool: balance tests only, an alternative pool of starting territories. */
  options: { developerTestMode?: boolean; startPool?: string[] } = {},
): GameState {
  const startingResources = options.developerTestMode
    ? DEVELOPER_TEST_RESOURCES
    : SETUP_PLACEHOLDERS.startingResources;
  const base = createEmptyGameState(playerNames);
  const playerIds = base.players.map((player) => player.id);
  const { regions, territories } = createLayout05Map(playerIds);
  const starts = selectStartingTerritories(playerIds.length, random, options.startPool);

  const startOf = new Map(playerIds.map((id, i) => [id, starts[i]]));

  const game: GameState = {
    ...base,
    regions,
    // D-065: each clan starts with its resources in one central store.
    stores: Object.fromEntries(playerIds.map((id) => [id, { ...startingResources }])),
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
    // D-055: the 47-card Bonus Card deck, shuffled.
    actionDeck: createActionCardDeck(createBonusCardDeck(), random),
    actionDiscard: [],
    occupations: {},
    history: [],
  };
  // D-069: Discovery tokens, face down on the remote sites.
  return placeDiscoveries(game, random);
}
