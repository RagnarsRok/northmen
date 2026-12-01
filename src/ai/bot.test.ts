import { describe, expect, it } from "vitest";
import { createNewGame } from "../engine/setup";
import { applyCommand } from "../engine/commands";
import type { GameState } from "../engine/types";
import { nextComputerCommand } from "./bot";
import { battleOdds } from "./battleOdds";

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function playOut(state: GameState, random: () => number, maxSteps = 6000) {
  let s = state;
  let steps = 0;
  let rejected = 0;
  while (!s.gameOver && steps < maxSteps) {
    const command = nextComputerCommand(s, () => true);
    if (!command) break;
    const result = applyCommand(s, command, random);
    if (result.ok) s = result.state;
    else {
      rejected += 1;
      s = applyCommand(s, { type: "endTurn", playerId: s.players[s.activePlayerIndex].id }, random).state;
    }
    steps += 1;
  }
  return { state: s, steps, rejected };
}

describe("Computer player", () => {
  it.each([3, 4, 5])("plays a full %i-clan game to the end without stalling", (clans) => {
    const random = rng(clans * 97);
    const start = createNewGame(["A", "B", "C", "D", "E"].slice(0, clans), random);
    const { state, rejected } = playOut(start, random);
    expect(state.gameOver).toBeTruthy();
    expect(rejected).toBe(0);
  });

  it("waits for a human: no command when the active clan is human", () => {
    const state = createNewGame(["A", "B", "C"], rng(1));
    expect(nextComputerCommand(state, () => false)).toBeNull();
    expect(nextComputerCommand(state, () => true)).not.toBeNull();
  });

  it("battle odds favour the larger army and respect settlement defence", () => {
    expect(battleOdds(6, 2).pWin).toBeGreaterThan(battleOdds(3, 2).pWin);
    expect(battleOdds(4, 2, "town").pWin).toBeLessThan(battleOdds(4, 2, "village").pWin);
    expect(battleOdds(0, 2).pWin).toBe(0);
  });
});
