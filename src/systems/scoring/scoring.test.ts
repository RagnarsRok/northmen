import { describe, expect, it } from "vitest";
import { createNewGame } from "../../engine/setup";
import { applyCommand } from "../../engine/commands";
import type { GameState } from "../../engine/types";
import { FINAL_ROUND, calculateScores, getRegionalControllers, rankScores, type FinalScore } from "./scoring";

/** Three clans; the test places territories, settlements, ports and Silver explicitly. */
function board(setup: (s: GameState, ids: string[]) => Partial<GameState>): { state: GameState; ids: string[] } {
  const base = createNewGame(["A", "B", "C"], () => 0.5);
  const ids = base.players.map((p) => p.id);
  const cleared: GameState = {
    ...base,
    territories: base.territories.map((t) => ({ ...t, ownerId: undefined })),
    settlements: [],
    ports: [],
    regions: base.regions.map((r) => ({ ...r, storage: Object.fromEntries(ids.map((id) => [id, { timber: 0, iron: 0, provisions: 0, fish: 0, silver: 0 }])) })),
  };
  return { state: { ...cleared, ...setup(cleared, ids) }, ids };
}

const own = (s: GameState, map: Record<string, string>) => s.territories.map((t) => (map[t.id] ? { ...t, ownerId: map[t.id] } : t));
const scoreOf = (scores: FinalScore[], id: string) => scores.find((s) => s.playerId === id)!;

describe("Regional control (O-003, O-004)", () => {
  it("goes to the clan with a settlement there and the most territories", () => {
    const { state, ids: [a, b] } = board((s, [a, b]) => ({
      territories: own(s, { jutland: a, "danish-isles": a, skane: b }),
      settlements: [{ id: "s", ownerId: a, territoryId: "jutland", level: "outpost", isMainSettlement: true }],
    }));
    expect(getRegionalControllers(state).get("denmark-skane")).toBe(a);
    expect(b).toBeTruthy();
  });

  it("is contested on a tie", () => {
    const { state } = board((s, [a, b]) => ({
      territories: own(s, { jutland: a, skane: b }),
      settlements: [
        { id: "s1", ownerId: a, territoryId: "jutland", level: "outpost", isMainSettlement: true },
        { id: "s2", ownerId: b, territoryId: "skane", level: "outpost", isMainSettlement: true },
      ],
    }));
    expect(getRegionalControllers(state).get("denmark-skane")).toBeNull();
  });

  it("needs at least 2 controlled territories in the region (D-052)", () => {
    const { state } = board((s, [a]) => ({
      territories: own(s, { jutland: a }),
      settlements: [{ id: "s", ownerId: a, territoryId: "jutland", level: "village", isMainSettlement: true }],
    }));
    expect(getRegionalControllers(state).get("denmark-skane")).toBeNull();
  });

  it("goes to nobody if the leading clan has no settlement there", () => {
    const { state } = board((s, [a]) => ({ territories: own(s, { jutland: a, skane: a }) }));
    expect(getRegionalControllers(state).get("denmark-skane")).toBeNull();
  });
});

describe("Final scores (§11, D-051)", () => {
  it("adds territories, settlements, ports, regions, Silver and captures", () => {
    const { state, ids: [a] } = board((s, [a]) => ({
      territories: own(s, { jutland: a, "danish-isles": a, skane: a, rogaland: a }),
      settlements: [
        { id: "town", ownerId: a, territoryId: "jutland", level: "town", isMainSettlement: true },
        { id: "village", ownerId: a, territoryId: "skane", level: "village", isMainSettlement: false },
        { id: "outpost", ownerId: a, territoryId: "rogaland", level: "outpost", isMainSettlement: false },
      ],
      ports: [{ id: "p", ownerId: a, territoryId: "jutland" }],
      players: s.players.map((p) => (p.id === a ? { ...p, victoryPoints: 2 } : p)),
      regions: s.regions.map((r) =>
        r.id === "denmark-skane" || r.id === "western-southern-norway"
          ? { ...r, storage: { ...r.storage, [a]: { timber: 0, iron: 0, provisions: 0, fish: 0, silver: 7 } } }
          : r,
      ),
    }));
    const score = scoreOf(calculateScores(state), a);

    expect(score).toMatchObject({
      territories: 4, // 1 VP each
      settlements: 4, // Town 3 + Village 1 + Outpost 0
      ports: 1,
      regions: 2, // Denmark & Skåne (3 territories); Western & Southern Norway has only 1, so no control (D-052)
      silver: 2, // 14 Silver held in total / 5
      military: 2,
      total: 15,
    });
  });

  it("breaks a tie on territories first, then settlement development, then Silver", () => {
    const base: FinalScore = {
      playerId: "x", eliminated: false, territories: 0, settlements: 0, ports: 0, regions: 0, silver: 0, military: 0, endgame: 0, objectives: 0, total: 10,
      tiebreak: { territories: 5, completedObjectives: 0, settlementDevelopment: 3, silver: 4 },
    };
    const more = { ...base, playerId: "more", tiebreak: { ...base.tiebreak, territories: 6 } };
    expect(rankScores([base, more]).winnerIds).toEqual(["more"]);

    const richer = { ...base, playerId: "richer", tiebreak: { ...base.tiebreak, silver: 9 } };
    expect(rankScores([base, richer]).winnerIds).toEqual(["richer"]);
  });

  it("shares the victory when every tie-breaker is equal", () => {
    const one: FinalScore = {
      playerId: "one", eliminated: false, territories: 0, settlements: 0, ports: 0, regions: 0, silver: 0, military: 0, endgame: 0, objectives: 0, total: 8,
      tiebreak: { territories: 3, completedObjectives: 0, settlementDevelopment: 2, silver: 1 },
    };
    expect(rankScores([one, { ...one, playerId: "two" }]).winnerIds).toEqual(["one", "two"]);
  });

  it("never lets an eliminated clan win", () => {
    const alive: FinalScore = {
      playerId: "alive", eliminated: false, territories: 0, settlements: 0, ports: 0, regions: 0, silver: 0, military: 0, endgame: 0, objectives: 0, total: 1,
      tiebreak: { territories: 1, completedObjectives: 0, settlementDevelopment: 1, silver: 0 },
    };
    const gone = { ...alive, playerId: "gone", eliminated: true, total: 5 };
    expect(rankScores([gone, alive]).winnerIds).toEqual(["alive"]);
  });
});

describe("End of Round 15 (D-002)", () => {
  it("ends the game with final scoring when the last turn of Round 15 ends", () => {
    let state = createNewGame(["A", "B", "C"], () => 0.5);
    state = { ...state, round: FINAL_ROUND };
    let guard = 0;
    while (!state.gameOver && guard++ < 10) {
      const result = applyCommand(state, { type: "endTurn", playerId: state.players[state.activePlayerIndex].id });
      expect(result.ok).toBe(true);
      state = result.state;
    }

    expect(state.gameOver?.reason).toBe("round-limit");
    expect(state.round).toBe(FINAL_ROUND);
    expect(state.gameOver?.winnerIds.length).toBeGreaterThan(0);
    expect(state.history!.at(-1)!.summary).toMatch(/Final scoring/);
  });
});
