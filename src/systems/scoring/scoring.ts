/**
 * Victory points and final scoring (§11, D-051).
 *
 * All VP values here are PROVISIONAL (D-051, 1 Dec 2026) and open to
 * balancing. Confirmed: 1 VP per territory (§11), 5 Silver = 1 VP (D-021),
 * highest total wins (D-020), the tie-breaker order (§11).
 *
 * Not yet scored because the systems do not exist: Objective Cards, raids,
 * maritime achievements, Christianisation bonus, special endgame bonuses.
 */
import type { GameState, PlayerId, RegionId, SettlementLevel } from "../../engine/types";
import { calculateTotalSettlementDevelopment } from "../settlements/settlements";
import { NEUTRAL_OWNER } from "../elimination/elimination";

/** D-002: the normal game lasts at most 15 rounds. */
export const FINAL_ROUND = 15;

export const VP = {
  /** Confirmed (§11). */
  perTerritory: 1,
  /** Confirmed (D-021): 1 VP per 5 Silver. */
  silverPerVp: 5,
  /** Provisional (D-051). */
  settlement: { outpost: 0, village: 1, "trading-post": 2, town: 3 } as Record<SettlementLevel, number>,
  /** Provisional (D-051). */
  perPort: 1,
  /** Provisional (D-051, OPEN-001). */
  perControlledRegion: 2,
  /** Provisional (D-051): military VP for each enemy settlement captured, whatever its level. */
  perSettlementCaptured: 1,
};

/** D-052: regional control needs at least this many controlled territories in the region. */
export const MIN_TERRITORIES_FOR_REGIONAL_CONTROL = 2;

export interface FinalScore {
  playerId: PlayerId;
  eliminated: boolean;
  territories: number;
  settlements: number;
  ports: number;
  regions: number;
  silver: number;
  /** Military VP earned during play (settlement captures), kept on the player. */
  military: number;
  /** Christianisation bonus and (later) Crusade rewards. */
  endgame: number;
  /** VP from Discoveries (D-069). */
  discoveries: number;
  /** Objective Cards are not implemented yet. */
  objectives: number;
  total: number;
  /** Tie-breaker values (§11). */
  tiebreak: { territories: number; completedObjectives: number; settlementDevelopment: number; silver: number };
}

/**
 * Regional control (O-003, D-052): the clan that owns at least one settlement
 * in the region, controls at least 2 territories there, and controls more
 * territories there than any rival. A tie for the highest count means the
 * region is contested (O-004) and nobody controls it.
 */
export function getRegionalControllers(state: GameState): Map<RegionId, PlayerId | null> {
  const result = new Map<RegionId, PlayerId | null>();
  for (const region of state.regions) {
    const counts = new Map<PlayerId, number>();
    for (const t of state.territories) {
      if (t.regionId === region.id && t.ownerId && t.ownerId !== NEUTRAL_OWNER) {
        counts.set(t.ownerId, (counts.get(t.ownerId) ?? 0) + 1);
      }
    }
    const ranked = [...counts].sort((a, b) => b[1] - a[1]);
    const [leader, second] = ranked;
    let controller: PlayerId | null = null;
    if (leader && leader[1] >= MIN_TERRITORIES_FOR_REGIONAL_CONTROL && (!second || leader[1] > second[1])) {
      const hasSettlement = state.settlements.some(
        (s) => s.ownerId === leader[0] && state.territories.find((t) => t.id === s.territoryId)?.regionId === region.id,
      );
      if (hasSettlement) controller = leader[0];
    }
    result.set(region.id, controller);
  }
  return result;
}

/** Scores every clan as if the game ended now. */
export function calculateScores(state: GameState): FinalScore[] {
  const controllers = getRegionalControllers(state);
  return state.players.map((player) => {
    const territories = state.territories.filter((t) => t.ownerId === player.id).length;
    const mySettlements = state.settlements.filter((s) => s.ownerId === player.id);
    const settlementVp = mySettlements.reduce((sum, s) => sum + VP.settlement[s.level], 0);
    const ports = state.ports.filter((p) => p.ownerId === player.id).length;
    const regions = [...controllers.values()].filter((id) => id === player.id).length;
    const silverHeld = state.stores?.[player.id]?.silver ?? 0;
    const silver = Math.floor(silverHeld / (state.balanceVariant?.silverPerVp ?? VP.silverPerVp));
    const military = player.victoryPoints;

    const breakdown = {
      territories: territories * VP.perTerritory,
      settlements: settlementVp,
      ports: ports * VP.perPort,
      regions: regions * VP.perControlledRegion,
      silver,
      military,
      endgame: player.endgameVictoryPoints ?? 0,
      discoveries: player.discoveryVictoryPoints ?? 0,
      objectives: 0,
    };

    return {
      playerId: player.id,
      eliminated: Boolean(player.eliminated),
      ...breakdown,
      total: Object.values(breakdown).reduce((a, b) => a + b, 0),
      tiebreak: {
        territories,
        completedObjectives: 0,
        settlementDevelopment: calculateTotalSettlementDevelopment(mySettlements.map((s) => s.level)),
        silver: silverHeld,
      },
    };
  });
}

/** Compares two scores: higher total first, then the §11 tie-breakers in order. */
function compare(a: FinalScore, b: FinalScore): number {
  return (
    b.total - a.total ||
    b.tiebreak.territories - a.tiebreak.territories ||
    b.tiebreak.completedObjectives - a.tiebreak.completedObjectives ||
    b.tiebreak.settlementDevelopment - a.tiebreak.settlementDevelopment ||
    b.tiebreak.silver - a.tiebreak.silver
  );
}

/**
 * Ranks the clans and returns the winners. Eliminated clans are ranked but
 * cannot win (D-053). If every tie-breaker is equal, the victory is shared (§11).
 */
export function rankScores(scores: FinalScore[]): { ranked: FinalScore[]; winnerIds: PlayerId[] } {
  const ranked = [...scores].sort((a, b) => Number(a.eliminated) - Number(b.eliminated) || compare(a, b));
  const contenders = ranked.filter((s) => !s.eliminated);
  const best = contenders[0];
  const winnerIds = best ? contenders.filter((s) => compare(s, best) === 0).map((s) => s.playerId) : [];
  return { ranked, winnerIds };
}
