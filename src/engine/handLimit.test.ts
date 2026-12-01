import { describe, expect, it } from "vitest";
import { createNewGame } from "./setup";
import { applyCommand } from "./commands";
import type { GameState } from "./types";

const ok = (state: GameState, command: Parameters<typeof applyCommand>[1]) => {
  const result = applyCommand(state, command);
  if (!result.ok) throw new Error(result.reason);
  return result.state;
};

describe("hand limit and chronicle rounds", () => {
  it("asks for a discard when the hand exceeds 7, then the discard lets the turn end", () => {
    const base = createNewGame(["Ragnar", "Astrid", "Bjorn"], () => 0.5);
    const me = base.players[base.activePlayerIndex];
    const hand = base.actionDeck.slice(0, 7).map((c) => c.id);
    const state: GameState = {
      ...base,
      actionDeck: base.actionDeck.slice(7),
      players: base.players.map((p) => (p.id === me.id ? { ...p, actionCardIds: hand } : p)),
    };

    const ended = applyCommand(state, { type: "endTurn", playerId: me.id });
    expect(ended.ok).toBe(true);
    expect(ended.state.pendingActionCardSelection?.discardCount).toBe(1);
    expect(ended.state.activePlayerIndex).toBe(state.activePlayerIndex);

    // Other actions are blocked until the discard is made.
    expect(applyCommand(ended.state, { type: "gather", playerId: me.id }).ok).toBe(false);
    // Discarding the wrong number is refused.
    expect(applyCommand(ended.state, { type: "discardCards", playerId: me.id, cardIds: hand.slice(0, 2) }).ok).toBe(false);

    const discarded = ok(ended.state, { type: "discardCards", playerId: me.id, cardIds: [hand[0]] });
    expect(discarded.pendingActionCardSelection).toBeNull();
    expect(discarded.actionDiscard.map((c) => c.id)).toContain(hand[0]);
    const player = discarded.players.find((p) => p.id === me.id)!;
    expect(player.actionCardIds).toHaveLength(7);

    const next = ok(discarded, { type: "endTurn", playerId: me.id });
    expect(next.players[next.activePlayerIndex].id).not.toBe(me.id);
    // No second draw when the turn is completed after the discard.
    expect(next.players.find((p) => p.id === me.id)!.actionCardIds).toHaveLength(7);
  });

  it("is refused when no discard is pending", () => {
    const base = createNewGame(["Ragnar", "Astrid", "Bjorn"], () => 0.5);
    const me = base.players[base.activePlayerIndex];
    expect(applyCommand(base, { type: "discardCards", playerId: me.id, cardIds: [] }).ok).toBe(false);
  });

  it("records the round that was played, not the next one, when a round closes", () => {
    let state = createNewGame(["Ragnar", "Astrid", "Bjorn"], () => 0.5);
    for (let i = 0; i < 3; i += 1) {
      state = ok(state, { type: "endTurn", playerId: state.players[state.activePlayerIndex].id });
    }
    expect(state.round).toBe(2);
    expect(state.history!.map((h) => h.round)).toEqual([1, 1, 1]);
  });
});
