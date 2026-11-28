/**
 * Builds engine game-state map data from Layout 0.5 topology and attributes.
 */
import type { PlayerId, Region, ResourceInventory, Territory, TerritoryId } from "../../engine/types";
import {
  LAYOUT_05_REGIONS,
  LAYOUT_05_TERRITORIES,
  buildConnectionIndex,
} from "./layout05";
import { LAYOUT_05_ATTRIBUTES, STARTING_CANDIDATE_IDS } from "./layout05Attributes";

const emptyInventory = (): ResourceInventory => ({
  timber: 0,
  iron: 0,
  provisions: 0,
  fish: 0,
  silver: 0,
});

/** Creates the 17 regions (with empty storage for each player) and 66 territories. */
export function createLayout05Map(playerIds: PlayerId[]): {
  regions: Region[];
  territories: Territory[];
} {
  const connections = buildConnectionIndex();

  const regions: Region[] = LAYOUT_05_REGIONS.map((region) => ({
    id: region.id,
    name: region.name,
    territoryIds: LAYOUT_05_TERRITORIES.filter((t) => t.regionId === region.id).map((t) => t.id),
    storage: Object.fromEntries(playerIds.map((id) => [id, emptyInventory()])),
  }));

  const territories: Territory[] = LAYOUT_05_TERRITORIES.map((territory) => {
    const attributes = LAYOUT_05_ATTRIBUTES[territory.id];

    if (!attributes) {
      throw new Error(`Missing attributes for territory ${territory.id}.`);
    }

    return {
      id: territory.id,
      name: territory.name,
      regionId: territory.regionId,
      terrain: attributes.terrain,
      primaryResource: attributes.primaryResource,
      secondaryResource: attributes.secondaryResource,
      portSite: attributes.portSite,
      connections: connections[territory.id],
    };
  });

  return { regions, territories };
}

/**
 * Draws one starting territory per clan at random from the candidate pool
 * (G-022). Uses an injected random source so tests and online games are
 * reproducible.
 */
export function selectStartingTerritories(
  playerCount: number,
  random: () => number = Math.random,
): TerritoryId[] {
  if (playerCount < 3 || playerCount > 5) {
    throw new Error("NORTHMEN supports 3 to 5 players.");
  }

  const pool = [...STARTING_CANDIDATE_IDS];

  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  return pool.slice(0, playerCount);
}
