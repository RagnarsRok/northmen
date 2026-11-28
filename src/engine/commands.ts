/**
 * Command layer: the only way the UI (and later AI and online clients)
 * changes the game. Every command is validated by the engine and either
 * accepted (new state + history entry) or rejected with a reason.
 *
 * Prototype scope: recruit, build Outpost, upgrade settlement, build port,
 * land march without combat, end turn. Combat, maritime, gathering, transport,
 * diplomacy and cards come later.
 */
import type { ArmyId, GameState, HistoryEntry, PlayerId, SettlementId, TerritoryId } from "./types";
import { completeAction, endPlayerTurn } from "../systems/turns/turns";
import { recruitWarriors, getRemainingRecruitmentCapacity, RECRUITMENT_COST } from "../systems/settlements/recruitment";
import { canConstructOutpost, constructOutpost, upgradeSettlement } from "../systems/settlements/settlements";
import { canConstructPort, constructPort } from "../systems/ports/port";
import { startLandExpedition, moveExpeditionGroup } from "../systems/armies/landMovement";
import { recordOccupations, resolveOccupations } from "../systems/control/occupation";
import { applyProduction } from "../systems/resources/applyProduction";
import { calculatePortProduction, calculatePrimaryProduction } from "../systems/resources/production";

export type Command =
  | { type: "recruit"; playerId: PlayerId; settlementId: SettlementId; count: number }
  | { type: "buildOutpost"; playerId: PlayerId; territoryId: TerritoryId }
  | { type: "upgradeSettlement"; playerId: PlayerId; settlementId: SettlementId }
  | { type: "buildPort"; playerId: PlayerId; territoryId: TerritoryId }
  | { type: "march"; playerId: PlayerId; armyId: ArmyId; route: TerritoryId[] }
  | { type: "endTurn"; playerId: PlayerId };

export type CommandResult =
  | { ok: true; state: GameState; summary: string }
  | { ok: false; state: GameState; reason: string };

const reject = (state: GameState, reason: string): CommandResult => ({ ok: false, state, reason });

function nameOf(state: GameState, territoryId: TerritoryId): string {
  return state.territories.find((t) => t.id === territoryId)?.name ?? territoryId;
}

function nextId(state: GameState, kind: string): string {
  return `${kind}-r${state.round}-${(state.history?.length ?? 0) + 1}`;
}

function withHistory(state: GameState, command: Command, summary: string): GameState {
  const entry: HistoryEntry = {
    round: state.round,
    playerId: command.playerId,
    commandType: command.type,
    summary,
  };
  return { ...state, history: [...(state.history ?? []), entry] };
}

/** Applies an action and spends one action from the turn allowance. */
function accept(after: GameState, command: Command, summary: string): CommandResult {
  return { ok: true, state: withHistory(completeAction(after), command, summary), summary };
}

export function applyCommand(
  state: GameState,
  command: Command,
  random: () => number = Math.random,
): CommandResult {
  const active = state.players[state.activePlayerIndex];

  if (!active || active.id !== command.playerId) {
    return reject(state, "It is not this clan's turn.");
  }

  if (state.pendingActionCardSelection && command.type !== "endTurn") {
    return reject(state, "Discard down to 7 Action Cards first.");
  }

  if (command.type === "endTurn") {
    return endTurn(state, command, random);
  }

  if (state.remainingActions <= 0) {
    return reject(state, "No actions remaining this turn. End your turn.");
  }

  switch (command.type) {
    case "recruit": {
      const settlement = state.settlements.find((s) => s.id === command.settlementId);
      if (!settlement || settlement.ownerId !== command.playerId) return reject(state, "You can only recruit at your own settlement.");
      const capacity = getRemainingRecruitmentCapacity(state, settlement.id);
      if (command.count > capacity) return reject(state, `This settlement can recruit at most ${capacity} more warrior(s) this turn.`);
      const after = recruitWarriors(state, command.playerId, settlement.id, command.count, nextId(state, "army"));
      if (after === state) {
        return reject(state, `Not enough resources: each warrior costs ${RECRUITMENT_COST.provisions} Provisions and ${RECRUITMENT_COST.silver} Silver (placeholder).`);
      }
      return accept(after, command, `Recruited ${command.count} warrior(s) in ${nameOf(state, settlement.territoryId)}.`);
    }

    case "buildOutpost": {
      if (!canConstructOutpost(state, command.playerId, command.territoryId)) {
        return reject(state, "An Outpost needs a territory you control, with no settlement and at least one of your warriors present.");
      }
      const after = constructOutpost(state, command.playerId, command.territoryId, nextId(state, "settlement"), random);
      if (after === state) return reject(state, "Not enough resources in this region to build an Outpost.");
      return accept(after, command, `Built an Outpost in ${nameOf(state, command.territoryId)}.`);
    }

    case "upgradeSettlement": {
      const settlement = state.settlements.find((s) => s.id === command.settlementId);
      if (!settlement || settlement.ownerId !== command.playerId) return reject(state, "You can only upgrade your own settlement.");
      const after = upgradeSettlement(state, command.playerId, command.settlementId);
      if (after === state) return reject(state, "This settlement cannot be upgraded: it is a Town already or the region lacks the resources.");
      const level = after.settlements.find((s) => s.id === command.settlementId)?.level;
      return accept(after, command, `Upgraded ${nameOf(state, settlement.territoryId)} to ${level}.`);
    }

    case "buildPort": {
      if (!canConstructPort(state, command.playerId, command.territoryId)) {
        return reject(state, "A port needs a designated port site you control, no existing port, one of your warriors present, and the resources in this region.");
      }
      const after = constructPort(state, command.playerId, command.territoryId, nextId(state, "port"));
      return accept(after, command, `Built a port in ${nameOf(state, command.territoryId)}.`);
    }

    case "march": {
      if (command.route.length < 2) return reject(state, "Choose a destination.");
      try {
        const start = startLandExpedition(state, command.playerId, [command.armyId], nextId(state, "expedition"));
        const moved = moveExpeditionGroup(start.state, start.expedition, command.armyId, command.route);
        if (moved.encounter) {
          return reject(state, "That route meets an enemy army or settlement. Battles are not playable in this prototype yet.");
        }
        const destination = moved.expedition.groups[0].territoryId;
        return accept(moved.state, command, `Marched to ${nameOf(state, destination)} (${moved.provisionsPaid} Provisions).`);
      } catch (error) {
        return reject(state, (error as Error).message);
      }
    }
  }
}

function endTurn(state: GameState, command: Command, random: () => number): CommandResult {
  let next: GameState;

  try {
    next = endPlayerTurn(recordOccupations(state, command.playerId), random);
  } catch (error) {
    return reject(state, (error as Error).message);
  }

  if (next.pendingActionCardSelection) {
    return { ok: true, state: next, summary: "Discard down to 7 Action Cards to finish the turn." };
  }

  // PROVISIONAL timing (OPEN-025): primary and port production are applied at
  // the start of each new round, before the first clan acts.
  if (next.round > state.round) {
    next = applyProduction(next, [...calculatePrimaryProduction(next), ...calculatePortProduction(next)]);
  }

  const incoming = next.players[next.activePlayerIndex];
  next = resolveOccupations(next, incoming.id);

  return { ok: true, state: withHistory(next, command, "Ended turn."), summary: "Ended turn." };
}

/**
 * Lists every territory an army can reach by land this action, with the
 * shortest route (D-047): it may pass through territories its clan controls,
 * and the route ends at the first territory it does not control. Enemy armies
 * and settlements are excluded (combat is not in the prototype). Cost is
 * (route length − 1) × warriors Provisions.
 */
export function getMarchDestinations(state: GameState, armyId: ArmyId): Map<TerritoryId, TerritoryId[]> {
  const army = state.armies.find((a) => a.id === armyId);
  const routes = new Map<TerritoryId, TerritoryId[]>();
  if (!army || army.longboatId) return routes;

  const hostile = (id: TerritoryId) =>
    state.armies.some((a) => a.territoryId === id && a.ownerId !== army.ownerId && !a.longboatId) ||
    state.settlements.some((s) => s.territoryId === id && s.ownerId !== army.ownerId);

  const queue: TerritoryId[][] = [[army.territoryId]];
  const seen = new Set([army.territoryId]);

  while (queue.length) {
    const path = queue.shift()!;
    const here = state.territories.find((t) => t.id === path[path.length - 1]);
    for (const c of here?.connections ?? []) {
      if (c.type !== "land" || seen.has(c.territoryId) || hostile(c.territoryId)) continue;
      seen.add(c.territoryId);
      const route = [...path, c.territoryId];
      routes.set(c.territoryId, route);
      const next = state.territories.find((t) => t.id === c.territoryId);
      if (next?.ownerId === army.ownerId) queue.push(route);
    }
  }

  return routes;
}
