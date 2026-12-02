
import { describe, expect, it } from "vitest";
import {
  BASE_ACTIONS_PER_TURN,
  UNLOCKED_ACTIONS_PER_TURN,
  MAX_ACTION_CARDS,
  countOutposts,
  applyImmediateOutpostUnlock,
  getActionAllowance,
  startPlayerTurn,
  completeAction,
  discardPlayerActionCards,
  endPlayerTurn,
} from "./turns";
import type { GameState, ActionCard } from "../../engine/types";

const testCards: ActionCard[] = Array.from({ length: 12 }, (_, i) => ({
  id: `card-${i + 1}`,
  name: `Card ${i + 1}`,
  description: `Test card ${i + 1}`,
}));

function createTestState(): GameState {
  return {
    stores: {},
    version: 1,
    round: 1,
    activePlayerIndex: 0,
    remainingActions: 2,
    turnActionAllowance: 2,
    endOfTurnCardsDrawn: false,
    players: [
      {
        id: "player-1",
        name: "Player 1",
        clanName: "Clan 1",
        color: "#000000",
        religion: "pagan",
        victoryPoints: 0,
        actionCardIds: [],
        objectiveCardIds: [],
      },
      {
        id: "player-2",
        name: "Player 2",
        clanName: "Clan 2",
        color: "#ffffff",
        religion: "pagan",
        victoryPoints: 0,
        actionCardIds: [],
        objectiveCardIds: [],
      },
      {
        id: "player-3",
        name: "Player 3",
        clanName: "Clan 3",
        color: "#ff0000",
        religion: "pagan",
        victoryPoints: 0,
        actionCardIds: [],
        objectiveCardIds: [],
      },
    ],
    regions: [],
    territories: [],
    armies: [],
    longboats: [],
    settlements: [],
    recruitmentUsed: {},
    ports: [],
    actionDeck: [...testCards],
    actionDiscard: [],
    pendingActionCardSelection: null,
    settlementEventDeck: [],
    settlementEventDiscard: [],
    activeSettlementEvent: null,
  };
}

function settlement(id: string, ownerId: string, isMainSettlement = false) {
  return {
    id,
    ownerId,
    territoryId: `territory-${id}`,
    level: "outpost" as const,
    isMainSettlement,
  };
}

const card = (id: string): ActionCard => ({ id, name: id, description: id });

describe("Action allowance (D-003)", () => {
  it("defines 2 base actions and 4 unlocked actions", () => {
    expect(BASE_ACTIONS_PER_TURN).toBe(2);
    expect(UNLOCKED_ACTIONS_PER_TURN).toBe(4);
  });

  it("starts a turn with 2 actions for a clan without 2 Outposts", () => {
    const state = createTestState();
    state.remainingActions = 0;
    state.settlements = [settlement("main", "player-1", true), settlement("o1", "player-1")];

    const result = startPlayerTurn(state);

    expect(result.remainingActions).toBe(2);
    expect(result.turnActionAllowance).toBe(2);
  });

  it("does not count the main settlement as an Outpost", () => {
    const state = createTestState();
    state.settlements = [settlement("main", "player-1", true), settlement("o1", "player-1")];

    expect(countOutposts(state, "player-1")).toBe(1);
  });

  it("starts a turn with 4 actions for a clan owning 2 Outposts", () => {
    const state = createTestState();
    state.settlements = [settlement("o1", "player-1"), settlement("o2", "player-1")];

    const result = startPlayerTurn(state);

    expect(result.remainingActions).toBe(4);
    expect(result.players[0].fourActionsUnlocked).toBe(true);
  });

  it("unlocks immediately when the 2nd Outpost is built: +2 actions, no cards (D-054)", () => {
    let state = createTestState();
    state.settlements = [settlement("o1", "player-1")];
    state = startPlayerTurn(state);
    state = completeAction(state); // one action used building the Outpost
    state = { ...state, settlements: [...state.settlements, settlement("o2", "player-1")] };

    state = applyImmediateOutpostUnlock(state, "player-1");

    expect(state.remainingActions).toBe(3);
    expect(state.players[0].fourActionsUnlocked).toBe(true);
    expect(state.players[0].actionCardIds).toEqual([]);

    // End of this turn draws the usual single Bonus Card.
    state = endPlayerTurn(state);
    expect(state.players[0].actionCardIds).toHaveLength(1);
  });

  it("does not grant the unlock bonus twice", () => {
    let state = createTestState();
    state.settlements = [settlement("o1", "player-1"), settlement("o2", "player-1")];
    state = applyImmediateOutpostUnlock(state, "player-1");
    state = { ...state, settlements: [...state.settlements, settlement("o3", "player-1")] };

    const again = applyImmediateOutpostUnlock(state, "player-1");

    expect(again.remainingActions).toBe(4);
    expect(again.players[0].actionCardIds).toHaveLength(0);
  });

  it("does nothing with only 1 Outpost", () => {
    const state = createTestState();
    state.settlements = [settlement("o1", "player-1")];

    expect(applyImmediateOutpostUnlock(state, "player-1")).toBe(state);
  });

  it("gives 4 actions on the following turns", () => {
    const state = createTestState();
    state.players[0].fourActionsUnlocked = true;

    expect(startPlayerTurn(state).remainingActions).toBe(4);
  });

  it("keeps 4 actions permanently after an Outpost is lost", () => {
    const state = createTestState();
    state.players[0].fourActionsUnlocked = true;
    state.settlements = [];

    expect(getActionAllowance(state, "player-1")).toBe(4);
  });

  it("has no Round 8 rule: a clan without 2 Outposts keeps 2 actions", () => {
    const state = createTestState();
    state.round = 8;

    expect(startPlayerTurn(state).remainingActions).toBe(2);
  });
});

describe("Turn Management", () => {
  it("completes an action without drawing a card", () => {
    const state = createTestState();

    const result = completeAction(state);

    expect(result.remainingActions).toBe(1);
    expect(result.players[0].actionCardIds).toEqual([]);
    expect(result.actionDeck).toHaveLength(12);
  });

  it("does not modify the original state when completing an action", () => {
    const state = createTestState();

    const result = completeAction(state);

    expect(state.remainingActions).toBe(2);
    expect(result).not.toBe(state);
  });

  it("does not allow actions when none remain", () => {
    const state = createTestState();
    state.remainingActions = 0;

    expect(() => completeAction(state)).toThrow();
  });

  it("draws 1 Bonus Card at the end of a 2-action turn (D-054)", () => {
    const state = createTestState();
    state.remainingActions = 0;

    const result = endPlayerTurn(state);

    expect(result.players[0].actionCardIds).toEqual(["card-1"]);
    expect(result.actionDeck).toHaveLength(11);
  });

  it("also draws only 1 Bonus Card at the end of a 4-action turn (D-054)", () => {
    const state = createTestState();
    state.remainingActions = 0;
    state.turnActionAllowance = 4;

    const result = endPlayerTurn(state);

    expect(result.players[0].actionCardIds).toHaveLength(1);
  });

  it("lets unused actions expire and still draws 1 card", () => {
    const state = createTestState();
    state.remainingActions = 2;

    const result = endPlayerTurn(state);

    expect(result.activePlayerIndex).toBe(1);
    expect(result.players[0].actionCardIds).toHaveLength(1);
  });

  it("discards selected cards from the active player's hand", () => {
    const state = createTestState();
    state.players[0].actionCardIds = ["card-1", "card-2"];

    const result = discardPlayerActionCards(state, [testCards[0]]);

    expect(result.players[0].actionCardIds).toEqual(["card-2"]);
    expect(result.actionDiscard.map((item) => item.id)).toContain("card-1");
  });

  it("does not allow discarding a card the player does not own", () => {
    const state = createTestState();

    expect(() =>
      discardPlayerActionCards(state, [testCards[0]])
    ).toThrow();
  });

  it("advances to the next player and starts their turn", () => {
    const state = createTestState();
    state.remainingActions = 0;

    const result = endPlayerTurn(state);

    expect(result.activePlayerIndex).toBe(1);
    expect(result.round).toBe(1);
    expect(result.remainingActions).toBe(2);
    expect(result.endOfTurnCardsDrawn).toBe(false);
  });

  it("rotates the starting player when a new round begins", () => {
    const state = createTestState();
    state.activePlayerIndex = 2;
    state.remainingActions = 0;

    const result = endPlayerTurn(state);

    expect(result.round).toBe(2);
    expect(result.activePlayerIndex).toBe(1);
    expect(result.remainingActions).toBe(2);
  });

  it("resets recruitment capacity for the player whose turn ended", () => {
    const state = createTestState();
    state.remainingActions = 0;
    state.settlements = [
      { ...settlement("settlement-1", "player-1") },
      { ...settlement("settlement-2", "player-2"), level: "village" },
    ];
    state.recruitmentUsed = {
      "settlement-1": 1,
      "settlement-2": 1,
    };

    const result = endPlayerTurn(state);

    expect(result.recruitmentUsed["settlement-1"]).toBe(0);
    expect(result.recruitmentUsed["settlement-2"]).toBe(1);
  });

  it("prevents ending a turn while any longboat remains in open ocean", () => {
    const state = createTestState();
    state.remainingActions = 0;
    state.longboats = [{
      id: "boat-1",
      ownerId: "player-1",
      territoryId: "territory-1",
      location: "at-sea",
    }];

    expect(() => endPlayerTurn(state)).toThrow(/open ocean/);
  });

  it("defines the seven-card hand limit", () => {
    expect(MAX_ACTION_CARDS).toBe(7);
  });

  it("ends the turn normally when the hand stays within seven cards", () => {
    const state = createTestState();
    state.remainingActions = 0;
    state.players[0].actionCardIds = ["x-1", "x-2", "x-3", "x-4", "x-5", "x-6"];

    const result = endPlayerTurn(state);

    expect(result.activePlayerIndex).toBe(1);
    expect(result.players[0].actionCardIds).toHaveLength(7);
    expect(result.pendingActionCardSelection).toBeNull();
  });

  it("requires a discard when the end-of-turn draw exceeds seven cards", () => {
    const state = createTestState();
    state.remainingActions = 0;
    state.players[0].actionCardIds = ["x-1", "x-2", "x-3", "x-4", "x-5", "x-6", "x-7"];

    const result = endPlayerTurn(state);

    expect(result.activePlayerIndex).toBe(0);
    expect(result.players[0].actionCardIds).toHaveLength(8);
    expect(result.pendingActionCardSelection).toEqual({
      playerId: "player-1",
      discardCount: 1,
    });
  });

  it("does not draw again when the turn is completed after the discard", () => {
    const state = createTestState();
    state.remainingActions = 0;
    state.players[0].actionCardIds = ["x-1", "x-2", "x-3", "x-4", "x-5", "x-6", "x-7"];

    const pending = endPlayerTurn(state);
    const discarded = discardPlayerActionCards(pending, [card("x-1")]);
    const result = endPlayerTurn(discarded);

    expect(result.activePlayerIndex).toBe(1);
    expect(result.players[0].actionCardIds).toHaveLength(7);
    expect(result.actionDeck).toHaveLength(11);
  });

  it("clears the pending selection after the required cards are discarded", () => {
    const state = createTestState();

    state.players[0].actionCardIds = [
      "x-1", "x-2", "x-3", "x-4", "x-5", "x-6", "x-7", "x-8",
    ];

    state.pendingActionCardSelection = {
      playerId: "player-1",
      discardCount: 1,
    };

    const result = discardPlayerActionCards(state, [card("x-8")]);

    expect(result.players[0].actionCardIds).toHaveLength(7);
    expect(result.pendingActionCardSelection).toBeNull();
  });
});
