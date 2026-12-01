import type { GameState, ActionCard, PlayerId } from "../../engine/types";
import {
  drawActionCards,
  discardActionCards,
} from "../cards/actionCards";
import { validateLongboatsAtTurnEnd } from "../longboats/longboats";

/** D-003: every clan starts with 2 actions per turn. */
export const BASE_ACTIONS_PER_TURN = 2;
/** D-003 (revised 28 Nov 2026): building the 2nd Outpost permanently unlocks 4 actions immediately. */
export const UNLOCKED_ACTIONS_PER_TURN = 4;
export const OUTPOSTS_REQUIRED_FOR_UNLOCK = 2;
export const MAX_ACTION_CARDS = 7;

/**
 * Counts the clan's Outposts for the action unlock (D-044): every settlement
 * other than the main settlement counts, whatever its development level.
 */
export function countOutposts(state: GameState, playerId: PlayerId): number {
  return state.settlements.filter(
    (settlement) =>
      settlement.ownerId === playerId && !settlement.isMainSettlement,
  ).length;
}

function qualifiesForUnlock(state: GameState, playerId: PlayerId): boolean {
  return countOutposts(state, playerId) >= OUTPOSTS_REQUIRED_FOR_UNLOCK;
}

/** Returns the action allowance a clan would receive if its turn started now. */
export function getActionAllowance(state: GameState, playerId: PlayerId): number {
  const player = state.players.find((item) => item.id === playerId);

  if (!player) {
    throw new Error("Player does not exist.");
  }

  return player.fourActionsUnlocked || qualifiesForUnlock(state, playerId)
    ? UNLOCKED_ACTIONS_PER_TURN
    : BASE_ACTIONS_PER_TURN;
}

/** Records the permanent unlock for a clan that currently owns 2 Outposts. */
function recordUnlock(state: GameState, playerId: PlayerId): GameState {
  if (!qualifiesForUnlock(state, playerId)) {
    return state;
  }

  return {
    ...state,
    players: state.players.map((item) =>
      item.id === playerId && !item.fourActionsUnlocked
        ? { ...item, fourActionsUnlocked: true }
        : item,
    ),
  };
}

/** Extra actions and immediate Action Cards granted when the unlock happens mid-turn. */
export const UNLOCK_BONUS_ACTIONS = UNLOCKED_ACTIONS_PER_TURN - BASE_ACTIONS_PER_TURN;
export const UNLOCK_IMMEDIATE_CARD_DRAW = 2;

/**
 * Applies the unlock the moment a clan's 2nd Outpost is built (D-003, revised).
 * Call after an Outpost has been added to the state.
 *
 * - The clan is permanently unlocked for 4 actions.
 * - If it is that clan's turn, it gains 2 actions this turn and immediately
 *   draws 2 Action Cards.
 * - The end-of-turn draw for this turn becomes 4, so the clan receives 6 cards
 *   in total this turn: 2 immediately and 4 at the end (D-045).
 *
 * Has no effect if the clan was already unlocked or owns fewer than 2 Outposts.
 */
export function applyImmediateOutpostUnlock(
  state: GameState,
  playerId: PlayerId,
  random: () => number = Math.random,
): GameState {
  const playerIndex = state.players.findIndex((item) => item.id === playerId);
  const player = state.players[playerIndex];

  if (!player || player.fourActionsUnlocked || !qualifiesForUnlock(state, playerId)) {
    return state;
  }

  const unlocked = recordUnlock(state, playerId);

  if (playerIndex !== state.activePlayerIndex) {
    return unlocked;
  }

  const drawResult = drawActionCards(unlocked, UNLOCK_IMMEDIATE_CARD_DRAW, random);

  return {
    ...drawResult.state,
    players: drawResult.state.players.map((item, index) =>
      index === playerIndex
        ? {
            ...item,
            actionCardIds: [
              ...item.actionCardIds,
              ...drawResult.drawnCards.map((card) => card.id),
            ],
          }
        : item,
    ),
    remainingActions: unlocked.remainingActions + UNLOCK_BONUS_ACTIONS,
    turnActionAllowance: UNLOCKED_ACTIONS_PER_TURN,
  };
}

/**
 * Starts the active player's turn with 2 actions, or 4 once unlocked.
 * The allowance recorded here also sets the end-of-turn card draw.
 */
export function startPlayerTurn(state: GameState): GameState {
  if (state.players.length < 3 || state.players.length > 5) {
    throw new Error("NORTHMEN supports 3 to 5 players.");
  }

  const player = state.players[state.activePlayerIndex];

  if (!player) {
    throw new Error("Active player does not exist.");
  }

  const unlockedState = recordUnlock(state, player.id);
  const allowance = getActionAllowance(unlockedState, player.id);

  return {
    ...unlockedState,
    remainingActions: allowance,
    turnActionAllowance: allowance,
    endOfTurnCardsDrawn: false,
  };
}

/**
 * Completes one action, successful or failed.
 * Action Cards are no longer drawn here; they are drawn at the end of the turn.
 */
export function completeAction(state: GameState): GameState {
  if (state.remainingActions <= 0) {
    throw new Error("No actions remaining this turn.");
  }

  if (!state.players[state.activePlayerIndex]) {
    throw new Error("Active player does not exist.");
  }

  return {
    ...state,
    remainingActions: state.remainingActions - 1,
  };
}

/**
 * Discards selected Action Cards from the active player's hand.
 * If a hand-limit discard is pending, exactly the required number
 * of cards must be discarded before the selection is cleared.
 */
export function discardPlayerActionCards(
  state: GameState,
  cards: ActionCard[],
): GameState {
  const player = state.players[state.activePlayerIndex];

  if (!player) {
    throw new Error("Active player does not exist.");
  }

  const handIds = new Set(player.actionCardIds);
  const selectedIds = new Set(cards.map((card) => card.id));

  if (selectedIds.size !== cards.length) {
    throw new Error("The same card cannot be discarded twice.");
  }

  if (cards.some((card) => !handIds.has(card.id))) {
    throw new Error("A selected card is not in the active player's hand.");
  }

  const pending = state.pendingActionCardSelection;

  if (pending) {
    if (pending.playerId !== player.id) {
      throw new Error("The pending discard belongs to another player.");
    }

    if (cards.length !== pending.discardCount) {
      throw new Error(
        `You must discard exactly ${pending.discardCount} Action Card(s).`,
      );
    }
  }

  const result = discardActionCards(state, cards);

  return {
    ...result,
    pendingActionCardSelection: pending ? null : result.pendingActionCardSelection,
  };
}

/**
 * Ends the active player's turn.
 *
 * 1. Unused actions expire.
 * 2. The player draws as many Action Cards as their action allowance for the
 *    turn (2 or 4), regardless of how many actions were used.
 * 3. If the hand exceeds 7 cards, a discard is required; calling this again
 *    after discarding completes the turn without drawing again.
 * 4. A clan owning 2 Outposts is permanently unlocked for 4 actions.
 * 5. Recruitment capacity resets and play passes to the next player, whose
 *    turn is started with their own allowance.
 *
 * The starting player rotates by one position each round.
 */
export function endPlayerTurn(
  state: GameState,
  random: () => number = Math.random,
): GameState {
  const playerCount = state.players.length;

  if (playerCount < 3 || playerCount > 5) {
    throw new Error("NORTHMEN supports 3 to 5 players.");
  }

  const currentPlayer = state.players[state.activePlayerIndex];

  if (!currentPlayer) {
    throw new Error("Active player does not exist.");
  }

  if (state.pendingOceanVoyage) {
    throw new Error("The player must resolve the pending ocean voyage before ending the turn.");
  }

  if (!validateLongboatsAtTurnEnd(state)) {
    throw new Error("Every longboat must finish the turn at a port or coastal anchorage, not in open ocean.");
  }

  let working: GameState = state;

  if (!state.endOfTurnCardsDrawn) {
    // An eliminated clan draws nothing (§12).
    const drawCount = currentPlayer.eliminated
      ? 0
      : state.turnActionAllowance ?? getActionAllowance(state, currentPlayer.id);
    const drawResult = drawActionCards(state, drawCount, random);

    working = {
      ...drawResult.state,
      players: drawResult.state.players.map((item, index) =>
        index === state.activePlayerIndex
          ? {
              ...item,
              actionCardIds: [
                ...item.actionCardIds,
                ...drawResult.drawnCards.map((card) => card.id),
              ],
            }
          : item,
      ),
      remainingActions: 0,
      endOfTurnCardsDrawn: true,
    };
  }

  working = recordUnlock(working, currentPlayer.id);

  const handSize =
    working.players[state.activePlayerIndex].actionCardIds.length;
  const excessCards = handSize - MAX_ACTION_CARDS;

  if (excessCards > 0) {
    return {
      ...working,
      pendingActionCardSelection: {
        playerId: currentPlayer.id,
        discardCount: excessCards,
      },
    };
  }

  const updatedRecruitmentUsed = {
    ...working.recruitmentUsed,
  };

  working.settlements
    .filter((settlement) => settlement.ownerId === currentPlayer.id)
    .forEach((settlement) => {
      updatedRecruitmentUsed[settlement.id] = 0;
    });

  // Advance to the next seat; the starting player rotates each round.
  // Eliminated clans are skipped (§12).
  let round = working.round;
  let index = working.activePlayerIndex;
  const step = () => {
    const start = (round - 1) % playerCount;
    const position = (index - start + playerCount) % playerCount;
    if (position === playerCount - 1) {
      round += 1;
      index = (start + 1) % playerCount;
    } else {
      index = (index + 1) % playerCount;
    }
  };
  step();
  for (let guard = 0; working.players[index].eliminated && guard < playerCount * 2; guard++) step();

  const advanced: GameState = {
    ...working,
    round,
    activePlayerIndex: index,
    recruitmentUsed: updatedRecruitmentUsed,
    pendingActionCardSelection: null,
  };

  return startPlayerTurn(advanced);
}
