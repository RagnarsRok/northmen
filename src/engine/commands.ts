/**
 * Command layer: the only way the UI (and later AI and online clients)
 * changes the game. Every command is validated by the engine and either
 * accepted (new state + history entry) or rejected with a reason.
 *
 * Prototype scope: recruit, build Outpost, upgrade settlement, build port,
 * land march, land battles (one attacking army), end turn. Maritime,
 * gathering, transport, diplomacy and cards come later.
 */
import type { ArmyId, BattleRoundLog, GameState, HistoryEntry, PendingBattle, PlayerId, SettlementId, TerritoryId } from "./types";
import { MAX_ATTACKER_WARRIOR_DICE, MAX_DEFENDER_WARRIOR_DICE, resolveCombatRound } from "../systems/combat/combat";
import {
  discardResolvedSettlementEvent,
  finalizePendingSettlementCapture,
  resolveMilitaryCombat,
  type MilitaryExpedition,
} from "../systems/armies/militaryExpeditions";
import { completeAction, endPlayerTurn } from "../systems/turns/turns";
import { recruitWarriors, getRemainingRecruitmentCapacity, RECRUITMENT_COST } from "../systems/settlements/recruitment";
import { canConstructOutpost, constructOutpost, upgradeSettlement } from "../systems/settlements/settlements";
import { canConstructPort, constructPort } from "../systems/ports/port";
import { startLandExpedition, moveExpeditionGroup, LAND_MOVEMENT_LIMIT } from "../systems/armies/landMovement";
import { recordOccupations, resolveOccupations } from "../systems/control/occupation";
import { applyProduction } from "../systems/resources/applyProduction";
import { calculatePortProduction, calculatePrimaryProduction } from "../systems/resources/production";
import { applyEliminations, applyRegionalStoreLoss, NEUTRAL_OWNER } from "../systems/elimination/elimination";

export type Command =
  | { type: "recruit"; playerId: PlayerId; settlementId: SettlementId; count: number }
  | { type: "buildOutpost"; playerId: PlayerId; territoryId: TerritoryId }
  | { type: "upgradeSettlement"; playerId: PlayerId; settlementId: SettlementId }
  | { type: "buildPort"; playerId: PlayerId; territoryId: TerritoryId }
  | { type: "march"; playerId: PlayerId; armyId: ArmyId; route: TerritoryId[] }
  | { type: "endTurn"; playerId: PlayerId }
  /** Fight one round of the pending battle (dice rolled by the engine). */
  | { type: "battleRound"; playerId: PlayerId }
  /** Attacker withdraws between rounds (D-033 exception, D-034). */
  | { type: "withdraw"; playerId: PlayerId }
  /** Resolve the drawn Settlement Event card and take the settlement. */
  | { type: "resolveSettlementEvent"; playerId: PlayerId };

const BATTLE_COMMANDS = new Set(["battleRound", "withdraw", "resolveSettlementEvent"]);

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

/**
 * Applies a command, then the automatic consequences that can follow any
 * change: loss of regional stores when a clan's last settlement in a region
 * falls (O-007) and clan elimination (O-008, O-009).
 */
export function applyCommand(
  state: GameState,
  command: Command,
  random: () => number = Math.random,
): CommandResult {
  if (state.gameOver) return reject(state, "The game is over.");

  const result = applyCommandCore(state, command, random);
  if (!result.ok) return result;

  const nameOfPlayer = (id: string) => result.state.players.find((p) => p.id === id)?.name ?? id;
  const regionName = (id: string) => result.state.regions.find((r) => r.id === id)?.name ?? id;
  const notes: string[] = [];

  const stores = applyRegionalStoreLoss(state, result.state);
  for (const loss of stores.losses) {
    notes.push(`${nameOfPlayer(loss.playerId)} lost their stores in ${regionName(loss.regionId)}.`);
  }

  const outcome = applyEliminations(stores.state);
  for (const id of outcome.eliminated) notes.push(`${nameOfPlayer(id)} has been eliminated.`);

  // D-049: the game ends at once when only one clan remains; that clan wins.
  let next = outcome.state;
  const survivors = next.players.filter((p) => !p.eliminated);
  if (outcome.eliminated.length && survivors.length === 1) {
    next = { ...next, pendingBattle: null, gameOver: { reason: "last-clan-standing", winnerId: survivors[0].id, round: next.round } };
    notes.push(`${survivors[0].name} is the last clan standing and wins the game.`);
  }

  if (!notes.length) return result;

  for (const note of notes) {
    next = { ...next, history: [...(next.history ?? []), { round: next.round, playerId: command.playerId, commandType: "consequence", summary: note }] };
  }
  return { ok: true, state: next, summary: `${result.summary} ${notes.join(" ")}` };
}

function applyCommandCore(
  state: GameState,
  command: Command,
  random: () => number,
): CommandResult {
  const active = state.players[state.activePlayerIndex];

  if (!active || active.id !== command.playerId) {
    return reject(state, "It is not this clan's turn.");
  }

  if (state.pendingBattle && !BATTLE_COMMANDS.has(command.type)) {
    return reject(state, "Finish the battle first.");
  }

  if (BATTLE_COMMANDS.has(command.type)) {
    return battleCommand(state, command, random);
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
          const target = moved.encounter.territoryId;
          if (
            moved.encounter.enemyArmyIds.length === 0 &&
            moved.state.settlements.some((x) => x.territoryId === target && x.ownerId === NEUTRAL_OWNER)
          ) {
            return reject(state, "Neutral settlements cannot be attacked or entered yet: the rules for neutral assets are still open (OPEN-007).");
          }
          const entry = command.route[command.route.indexOf(target) - 1];
          const defenders = moved.state.armies
            .filter((a) => moved.encounter!.enemyArmyIds.includes(a.id))
            .sort((a, b) => b.warriorCount - a.warriorCount);
          const settlement = moved.state.settlements.find((s) => s.territoryId === target && s.ownerId !== command.playerId);
          const pendingBattle: PendingBattle = {
            attackerId: command.playerId,
            defenderId: defenders[0]?.ownerId ?? settlement!.ownerId,
            territoryId: target,
            entryTerritoryId: entry,
            attackingArmyId: command.armyId,
            defendingArmyId: defenders[0]?.id,
            settlementId: settlement?.id,
            stage: "fighting",
            rounds: [],
          };
          return accept(
            { ...moved.state, pendingBattle },
            command,
            `Attacked ${nameOf(state, target)} (${start.expedition.provisionsPaid} Provisions).`,
          );
        }
        const destination = moved.expedition.groups[0].territoryId;
        return accept(moved.state, command, `Marched to ${nameOf(state, destination)} (${start.expedition.provisionsPaid} Provisions).`);
      } catch (error) {
        return reject(state, (error as Error).message);
      }
    }

    default:
      return reject(state, "Unknown command.");
  }
}

const rollD6 = (random: () => number) => 1 + Math.floor(random() * 6);
const rollDice = (count: number, random: () => number) => Array.from({ length: count }, () => rollD6(random));

function battleCommand(state: GameState, command: Command, random: () => number): CommandResult {
  const battle = state.pendingBattle;
  if (!battle) return reject(state, "There is no battle in progress.");
  if (battle.attackerId !== command.playerId) return reject(state, "Only the attacker can act in this battle.");

  const where = nameOf(state, battle.territoryId);
  const done = (next: GameState, summary: string): CommandResult => ({
    ok: true,
    state: withHistory({ ...next, pendingBattle: null }, command, summary),
    summary,
  });

  if (command.type === "resolveSettlementEvent") {
    if (battle.stage !== "settlement-event" || !battle.settlementId) return reject(state, "There is no Settlement Event to resolve.");
    const card = state.activeSettlementEvent;
    try {
      // Placeholder cards have no effect yet (D-018 / OPEN-015).
      const resolved = discardResolvedSettlementEvent(state);
      const captured = finalizePendingSettlementCapture(resolved, battle.attackerId, battle.territoryId, battle.settlementId);
      return done(captured, `Settlement Event "${card?.name ?? "?"}" resolved. Captured the settlement in ${where}.`);
    } catch (error) {
      return done(discardResolvedSettlementEvent(state), `Settlement Event resolved; the settlement in ${where} was not captured (${(error as Error).message}).`);
    }
  }

  if (battle.stage !== "fighting") return reject(state, "Resolve the Settlement Event first.");

  if (command.type === "withdraw") {
    if (battle.rounds.length === 0) return reject(state, "The first round must be fought before the attacker can withdraw (D-033).");
    const next = {
      ...state,
      armies: state.armies.map((a) => (a.id === battle.attackingArmyId ? { ...a, territoryId: battle.entryTerritoryId } : a)),
    };
    return done(next, `Withdrew from ${where} to ${nameOf(state, battle.entryTerritoryId)}.`);
  }

  // battleRound
  const attacker = state.armies.find((a) => a.id === battle.attackingArmyId);
  if (!attacker) return done(state, `The attack on ${where} has ended.`);
  const defender = battle.defendingArmyId ? state.armies.find((a) => a.id === battle.defendingArmyId) : undefined;
  const settlement = battle.settlementId ? state.settlements.find((s) => s.id === battle.settlementId) : undefined;
  const settlementLevel = settlement && settlement.ownerId !== battle.attackerId ? settlement.level : undefined;

  const attackerRolls = rollDice(Math.min(attacker.warriorCount, MAX_ATTACKER_WARRIOR_DICE), random);
  const defenderRolls = rollDice(Math.min(defender?.warriorCount ?? 0, MAX_DEFENDER_WARRIOR_DICE), random);
  const settlementRoll = settlementLevel ? rollD6(random) : undefined;

  const round = resolveCombatRound({
    attackerWarriors: attacker.warriorCount,
    defenderWarriors: defender?.warriorCount ?? 0,
    attackerRolls,
    defenderRolls,
    settlementLevel,
    settlementRoll,
  });

  const expedition: MilitaryExpedition = {
    id: `battle-${battle.territoryId}`,
    playerId: battle.attackerId,
    provisionsPaid: 0,
    groups: [{ armyId: attacker.id, entryTerritoryId: battle.entryTerritoryId, active: false }],
  };
  const result = resolveMilitaryCombat(state, expedition, battle.territoryId, [attacker.id], defender?.id, [{
    attackerRolls,
    defenderRolls,
    settlementRoll,
    attackerCasualtyArmyIds: Array(round.attackerCasualties).fill(attacker.id),
    continueAttack: true,
  }]);

  const log: BattleRoundLog = {
    attackerRolls: [...attackerRolls].sort((a, b) => b - a),
    defenderRolls: [...defenderRolls].sort((a, b) => b - a),
    settlementRoll,
    settlementTotal: round.settlementComparison?.defenderRoll,
    attackerLosses: round.attackerCasualties,
    defenderLosses: round.defenderCasualties,
    settlementDefeated: round.settlementDefeated,
  };
  const rounds = [...battle.rounds, log];
  const losses = `lost ${log.attackerLosses}, killed ${log.defenderLosses}`;

  if (result.outcome === "attacker-eliminated") {
    return done(result.state, `Round ${rounds.length} at ${where}: ${losses}. The attack failed; all attackers fell.`);
  }

  if (result.outcome === "attacker-wins") {
    if (result.settlementEventPending) {
      const next = { ...result.state, pendingBattle: { ...battle, rounds, stage: "settlement-event" as const } };
      const summary = `Round ${rounds.length} at ${where}: ${losses}. The settlement has fallen; draw a Settlement Event.`;
      return { ok: true, state: withHistory(next, command, summary), summary };
    }
    const captured = settlementLevel ? " and captured the Outpost" : "";
    return done(result.state, `Round ${rounds.length} at ${where}: ${losses}. Victory${captured}.`);
  }

  const next = { ...result.state, pendingBattle: { ...battle, rounds } };
  const summary = `Round ${rounds.length} at ${where}: ${losses}. Fight on or withdraw?`;
  return { ok: true, state: withHistory(next, command, `Round ${rounds.length} at ${where}: ${losses}.`), summary };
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
 * shortest route: at most LAND_MOVEMENT_LIMIT territories (D-048). A
 * territory with an enemy army or settlement is a valid destination (an
 * attack) but movement cannot continue through it.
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
      if (c.type !== "land" || seen.has(c.territoryId)) continue;
      // Neutral settlements cannot be entered until OPEN-007 is decided.
      if (state.settlements.some((s) => s.territoryId === c.territoryId && s.ownerId === NEUTRAL_OWNER)) continue;
      seen.add(c.territoryId);
      const route = [...path, c.territoryId];
      routes.set(c.territoryId, route);
      if (!hostile(c.territoryId) && route.length - 1 < LAND_MOVEMENT_LIMIT) queue.push(route);
    }
  }

  return routes;
}
