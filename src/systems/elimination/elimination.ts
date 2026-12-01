/**
 * Clan elimination (O-008, O-009, Master Specification §12) and loss of
 * regional stores when a clan's final settlement in a region is lost (O-007).
 */
import type { GameState, PlayerId, RegionId } from "../../engine/types";
import { neutralizePlayerLongboats } from "../longboats/longboats";

/** Owner id used for neutral settlements, ports and territories (O-009). */
export const NEUTRAL_OWNER = "neutral";

const EMPTY = { timber: 0, iron: 0, provisions: 0, fish: 0, silver: 0 };

/** O-008: a clan with neither settlements nor warriors is eliminated. */
export function isEliminationDue(state: GameState, playerId: PlayerId): boolean {
  const player = state.players.find((p) => p.id === playerId);
  if (!player || player.eliminated) return false;
  const hasSettlement = state.settlements.some((s) => s.ownerId === playerId);
  const hasWarriors = state.armies.some((a) => a.ownerId === playerId && a.warriorCount > 0);
  return !hasSettlement && !hasWarriors;
}

/**
 * Eliminates a clan (§12):
 * - all its resources disappear;
 * - its Bonus (Action) Cards and Objective Cards are removed from play;
 * - its settlements, ports and longboats become neutral assets;
 * - territories with a neutral settlement become neutral; its other
 *   territories become uncontrolled (interpretation, OPEN-029);
 * - it is skipped in all later turns (see endPlayerTurn).
 *
 * Not yet applied because the systems do not exist: the Ragnarök tracker
 * advance and the Crusade tracker effect (OPEN-005).
 */
export function eliminatePlayer(state: GameState, playerId: PlayerId): GameState {
  const neutralSettlementTerritories = new Set(
    state.settlements.filter((s) => s.ownerId === playerId).map((s) => s.territoryId),
  );

  const withoutBoats = neutralizePlayerLongboats(state, playerId);
  const occupations = Object.fromEntries(
    Object.entries(withoutBoats.occupations ?? {}).filter(([, occupier]) => occupier !== playerId),
  );

  return {
    ...withoutBoats,
    players: withoutBoats.players.map((p) =>
      p.id === playerId ? { ...p, eliminated: true, actionCardIds: [], objectiveCardIds: [] } : p,
    ),
    regions: withoutBoats.regions.map((r) =>
      r.storage[playerId] ? { ...r, storage: { ...r.storage, [playerId]: { ...EMPTY } } } : r,
    ),
    settlements: withoutBoats.settlements.map((s) =>
      s.ownerId === playerId ? { ...s, ownerId: NEUTRAL_OWNER, isMainSettlement: false } : s,
    ),
    ports: withoutBoats.ports.map((p) => (p.ownerId === playerId ? { ...p, ownerId: NEUTRAL_OWNER } : p)),
    territories: withoutBoats.territories.map((t) => {
      if (t.ownerId !== playerId) return t;
      return neutralSettlementTerritories.has(t.id) ? { ...t, ownerId: NEUTRAL_OWNER } : { ...t, ownerId: undefined };
    }),
    occupations,
  };
}

/** Eliminates every clan that now qualifies, returning who was eliminated. */
export function applyEliminations(state: GameState): { state: GameState; eliminated: PlayerId[] } {
  const eliminated = state.players.filter((p) => isEliminationDue(state, p.id)).map((p) => p.id);
  let next = state;
  for (const id of eliminated) next = eliminatePlayer(next, id);
  return { state: next, eliminated };
}

function regionOfTerritory(state: GameState, territoryId: string): RegionId | undefined {
  return state.territories.find((t) => t.id === territoryId)?.regionId;
}

/**
 * O-007: when a clan loses a settlement and has no settlement left in that
 * region, its stored resources in that region are lost. Compares the
 * settlements before and after a change, so it works for any capture.
 */
export function applyRegionalStoreLoss(
  before: GameState,
  after: GameState,
): { state: GameState; losses: Array<{ playerId: PlayerId; regionId: RegionId }> } {
  const losses: Array<{ playerId: PlayerId; regionId: RegionId }> = [];

  for (const old of before.settlements) {
    const now = after.settlements.find((s) => s.id === old.id);
    if (!now || now.ownerId === old.ownerId || old.ownerId === NEUTRAL_OWNER) continue;

    const regionId = regionOfTerritory(after, old.territoryId);
    if (!regionId) continue;
    const stillHasOne = after.settlements.some(
      (s) => s.ownerId === old.ownerId && regionOfTerritory(after, s.territoryId) === regionId,
    );
    if (!stillHasOne && !losses.some((l) => l.playerId === old.ownerId && l.regionId === regionId)) {
      losses.push({ playerId: old.ownerId, regionId });
    }
  }

  if (!losses.length) return { state: after, losses };

  return {
    state: {
      ...after,
      regions: after.regions.map((r) => {
        const lost = losses.filter((l) => l.regionId === r.id);
        if (!lost.length) return r;
        const storage = { ...r.storage };
        for (const l of lost) if (storage[l.playerId]) storage[l.playerId] = { ...EMPTY };
        return { ...r, storage };
      }),
    },
    losses,
  };
}
