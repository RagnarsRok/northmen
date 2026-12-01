/**
 * Command layer: the only way the UI (and later AI and online clients)
 * changes the game. Every command is validated by the engine and either
 * accepted (new state + history entry) or rejected with a reason.
 *
 * Prototype scope: recruit, build Outpost, upgrade settlement, build port,
 * land march, land battles (one attacking army), end turn. Maritime,
 * gathering, transport, diplomacy and cards come later.
 */
import type { ArmyId, BattleRoundLog, GameState, HistoryEntry, PendingBattle, PlayerId, RegionId, ResourceInventory, SettlementId, TerritoryId } from "./types";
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
import { canConstructLongboat, constructLongboat, loadArmyOntoLongboat, unloadArmyFromLongboat, LONGBOAT_WARRIOR_CAPACITY } from "../systems/longboats/longboats";
import {
  COASTAL_MOVEMENT_LIMIT,
  OCEAN_BASE_SURCHARGE_PLACEHOLDER,
  beginOceanVoyage,
  findMaritimePath,
  moveLongboatAlongCoast,
  resolvePendingOceanVoyage,
} from "../systems/maritime/maritimeMovement";
import { drawVoyageEventCards } from "../systems/maritime/voyageEvents";
import { gather, transportResources } from "../systems/resources/gathering";
import { FINAL_ROUND, VP, calculateScores, rankScores } from "../systems/scoring/scoring";
import { PROVISIONS_PER_WARRIOR_PER_EXPEDITION } from "../systems/armies/landMovement";

export type Command =
  | { type: "recruit"; playerId: PlayerId; settlementId: SettlementId; count: number }
  | { type: "buildOutpost"; playerId: PlayerId; territoryId: TerritoryId }
  | { type: "upgradeSettlement"; playerId: PlayerId; settlementId: SettlementId }
  | { type: "buildPort"; playerId: PlayerId; territoryId: TerritoryId }
  | { type: "march"; playerId: PlayerId; armyId: ArmyId; route: TerritoryId[] }
  /** One Gathering action: secondary resources from all eligible regions (§4, D-050). */
  | { type: "gather"; playerId: PlayerId }
  /** One Resource Transportation action between two regions with a settlement each (§4). */
  | { type: "transport"; playerId: PlayerId; fromRegionId: RegionId; toRegionId: RegionId; amounts: Partial<ResourceInventory> }
  /** Build a longboat at an owned port (M-001, M-002). */
  | { type: "buildLongboat"; playerId: PlayerId; portId: string }
  /**
   * One Military Expedition by sea (M-004, M-005, D-048): optionally embark an
   * army in the boat's territory, follow up to 5 coastal links, and optionally
   * land at the destination (which may start a battle).
   */
  | { type: "sail"; playerId: PlayerId; longboatId: string; destinationId: TerritoryId; embarkArmyId?: ArmyId; land?: boolean }
  /** One open-ocean crossing per action (D-048), with a Voyage Event (M-013). */
  | { type: "oceanVoyage"; playerId: PlayerId; longboatId: string; destinationId: TerritoryId; embarkArmyId?: ArmyId; land?: boolean }
  /** Land the army aboard an anchored or docked longboat (may start a battle). */
  | { type: "land"; playerId: PlayerId; longboatId: string }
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

  // §11, D-051: capturing an enemy settlement awards military VP, kept for the rest of the game.
  const captured = state.settlements.filter((before) => {
    const after = stores.state.settlements.find((s) => s.id === before.id);
    return after && after.ownerId === command.playerId && before.ownerId !== command.playerId && before.ownerId !== NEUTRAL_OWNER;
  }).length;
  let scored = stores.state;
  if (captured) {
    const gained = captured * VP.perSettlementCaptured;
    scored = {
      ...scored,
      players: scored.players.map((p) => (p.id === command.playerId ? { ...p, victoryPoints: p.victoryPoints + gained } : p)),
    };
    notes.push(`${nameOfPlayer(command.playerId)} earned ${gained} VP for the capture.`);
  }

  const outcome = applyEliminations(scored);
  for (const id of outcome.eliminated) notes.push(`${nameOfPlayer(id)} has been eliminated.`);

  // D-049: the game ends at once when only one clan remains; that clan wins.
  let next = outcome.state;
  const survivors = next.players.filter((p) => !p.eliminated);
  if (outcome.eliminated.length && survivors.length === 1) {
    next = { ...next, pendingBattle: null, gameOver: { reason: "last-clan-standing", winnerIds: [survivors[0].id], round: next.round } };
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
      const levelName = { outpost: "Outpost", village: "Village", "trading-post": "Trading Post", town: "Town" }[level ?? "outpost"];
      return accept(after, command, `Upgraded ${nameOf(state, settlement.territoryId)} to ${levelName}.`);
    }

    case "buildPort": {
      if (!canConstructPort(state, command.playerId, command.territoryId)) {
        return reject(state, "A port needs a designated port site you control, no existing port, one of your warriors present, and the resources in this region.");
      }
      const after = constructPort(state, command.playerId, command.territoryId, nextId(state, "port"));
      return accept(after, command, `Built a port in ${nameOf(state, command.territoryId)}.`);
    }

    case "gather": {
      const { state: after, results } = gather(state, command.playerId);
      if (!results.length) return reject(state, "There is nothing to gather: you control no territories in an eligible region.");
      const totals = new Map<string, number>();
      for (const r of results) totals.set(r.resource, (totals.get(r.resource) ?? 0) + r.amount);
      const list = [...totals].map(([res, n]) => `${n} ${res[0].toUpperCase()}${res.slice(1)}`).join(", ");
      return accept(after, command, `Gathered ${list}.`);
    }

    case "transport": {
      try {
        const after = transportResources(state, command.playerId, command.fromRegionId, command.toRegionId, command.amounts);
        const regionName = (id: string) => state.regions.find((r) => r.id === id)?.name ?? id;
        const list = Object.entries(command.amounts)
          .filter(([, n]) => (n ?? 0) > 0)
          .map(([res, n]) => `${n} ${res[0].toUpperCase()}${res.slice(1)}`)
          .join(", ");
        return accept(after, command, `Transported ${list} from ${regionName(command.fromRegionId)} to ${regionName(command.toRegionId)}.`);
      } catch (error) {
        return reject(state, (error as Error).message);
      }
    }

    case "buildLongboat": {
      if (!canConstructLongboat(state, command.playerId, command.portId)) {
        return reject(state, "A longboat needs a port you own without a longboat, and 3 Timber, 1 Iron, 2 Provisions and 2 Silver in that region.");
      }
      const port = state.ports.find((p) => p.id === command.portId)!;
      const after = constructLongboat(state, command.playerId, command.portId, nextId(state, "longboat"));
      return accept(after, command, `Built a longboat at ${nameOf(state, port.territoryId)}.`);
    }

    case "sail":
    case "oceanVoyage": {
      const prepared = prepareVoyage(state, command);
      if ("reason" in prepared) return reject(state, prepared.reason);
      const { state: ready, boatId, cost } = prepared;
      const start = ready.longboats.find((b) => b.id === boatId)!.territoryId;
      let moved: GameState;
      let note = "";

      if (command.type === "sail") {
        if (command.destinationId === start) {
          moved = ready;
        } else {
          const path = findMaritimePath(ready, start, command.destinationId, "coastal");
          if (!path || path.length - 1 > COASTAL_MOVEMENT_LIMIT) {
            return reject(state, `No coastal route of at most ${COASTAL_MOVEMENT_LIMIT} links to ${nameOf(state, command.destinationId)}.`);
          }
          moved = moveLongboatAlongCoast(ready, command.playerId, boatId, command.destinationId, cost);
          if (moved === ready) return reject(state, `Not enough Provisions: sailing with this crew costs ${cost}.`);
        }
      } else {
        const direct = state.territories.find((t) => t.id === start)?.connections.some(
          (c) => c.territoryId === command.destinationId && c.type === "open-ocean",
        );
        if (!direct) return reject(state, "An ocean voyage crosses one open-ocean connection from the boat's current coast.");
        const begun = beginOceanVoyage(ready, command.playerId, boatId, command.destinationId, cost, [OCEAN_BASE_SURCHARGE_PLACEHOLDER]);
        if (!begun) {
          const needed = cost + OCEAN_BASE_SURCHARGE_PLACEHOLDER + 5;
          return reject(state, `Not enough Provisions: an ocean voyage needs ${needed} available (crew ${cost} + up to ${OCEAN_BASE_SURCHARGE_PLACEHOLDER + 5} surcharge).`);
        }
        const drawn = drawVoyageEventCards(begun, 1, random);
        const card = drawn.drawnCards[0];
        if (!card) return reject(state, "The Voyage Event deck is empty.");
        if (card.choices?.length) return reject(state, "Voyage Events with choices are not supported yet.");
        const resolution = resolvePendingOceanVoyage(drawn.state, [card]);
        if (!resolution) return reject(state, "The voyage could not be resolved.");
        moved = resolution.state;
        note = resolution.destroyed
          ? ` Voyage Event "${card.name}": shipwreck — the longboat and its crew are lost.`
          : ` Voyage Event "${card.name}" (surcharge ${resolution.surchargePaid}).`;
        if (resolution.destroyed) {
          return accept(moved, command, `Set sail for ${nameOf(state, command.destinationId)}.${note}`);
        }
      }

      const destination = moved.longboats.find((b) => b.id === boatId)!.territoryId;
      const verb = command.type === "sail" ? "Sailed to" : "Crossed the ocean to";
      if (command.land) {
        const landed = landArmy(moved, command.playerId, boatId);
        if ("reason" in landed) return reject(state, landed.reason);
        return accept(landed.state, command, `${verb} ${nameOf(state, destination)} and ${landed.summary}${note}`);
      }
      return accept(moved, command, `${verb} ${nameOf(state, destination)}.${note}`);
    }

    case "land": {
      const landed = landArmy(state, command.playerId, command.longboatId);
      if ("reason" in landed) return reject(state, landed.reason);
      const boat = state.longboats.find((b) => b.id === command.longboatId)!;
      return accept(landed.state, command, `At ${nameOf(state, boat.territoryId)}: ${landed.summary}`);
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

/** Embarks an army if requested and works out the crew's Provisions cost. */
function prepareVoyage(
  state: GameState,
  command: { playerId: PlayerId; longboatId: string; embarkArmyId?: ArmyId },
): { state: GameState; boatId: string; cost: number } | { reason: string } {
  const boat = state.longboats.find((b) => b.id === command.longboatId);
  if (!boat || boat.ownerId !== command.playerId || boat.location === "at-sea") return { reason: "Choose one of your longboats." };
  let next = state;
  if (command.embarkArmyId) {
    const army = state.armies.find((a) => a.id === command.embarkArmyId);
    if (!army || army.ownerId !== command.playerId || army.territoryId !== boat.territoryId || army.longboatId) {
      return { reason: "Only one of your armies in the boat's territory can board." };
    }
    if (army.warriorCount > LONGBOAT_WARRIOR_CAPACITY) return { reason: `A longboat carries at most ${LONGBOAT_WARRIOR_CAPACITY} warriors (M-003).` };
    next = loadArmyOntoLongboat(state, command.playerId, boat.id, army.id);
    if (next === state) return { reason: "The longboat already carries an army." };
  }
  const crew = next.armies.find((a) => a.longboatId === boat.id);
  return { state: next, boatId: boat.id, cost: (crew?.warriorCount ?? 0) * PROVISIONS_PER_WARRIOR_PER_EXPEDITION };
}

/** Lands the army aboard a longboat. A hostile army or settlement there starts a battle (sea-origin, D-034). */
function landArmy(
  state: GameState,
  playerId: PlayerId,
  longboatId: string,
): { state: GameState; summary: string } | { reason: string } {
  const boat = state.longboats.find((b) => b.id === longboatId);
  const crew = state.armies.find((a) => a.longboatId === longboatId);
  if (!boat || boat.ownerId !== playerId || !crew) return { reason: "There is no army aboard to land." };
  const where = boat.territoryId;
  const neutral = state.settlements.some((s) => s.territoryId === where && s.ownerId === NEUTRAL_OWNER);
  if (neutral) return { reason: "Neutral settlements cannot be attacked or entered yet (OPEN-007)." };
  const landed = unloadArmyFromLongboat(state, playerId, longboatId);
  const defenders = landed.armies
    .filter((a) => a.territoryId === where && a.ownerId !== playerId && !a.longboatId)
    .sort((a, b) => b.warriorCount - a.warriorCount);
  const settlement = landed.settlements.find((s) => s.territoryId === where && s.ownerId !== playerId);
  if (!defenders.length && !settlement) return { state: landed, summary: "landed." };
  const pendingBattle: PendingBattle = {
    attackerId: playerId,
    defenderId: defenders[0]?.ownerId ?? settlement!.ownerId,
    territoryId: where,
    entryTerritoryId: where,
    attackingArmyId: crew.id,
    defendingArmyId: defenders[0]?.id,
    settlementId: settlement?.id,
    seaLongboatId: longboatId,
    stage: "fighting",
    rounds: [],
  };
  return { state: { ...landed, pendingBattle }, summary: "landed to attack." };
}

/**
 * Where a longboat can go this action: coastal destinations within 5 links
 * (with the number of links) and open-ocean destinations one crossing away.
 */
export function getSailDestinations(
  state: GameState,
  longboatId: string,
): { coastal: Map<TerritoryId, number>; ocean: Set<TerritoryId> } {
  const coastal = new Map<TerritoryId, number>();
  const ocean = new Set<TerritoryId>();
  const boat = state.longboats.find((b) => b.id === longboatId);
  if (!boat || boat.location === "at-sea") return { coastal, ocean };

  const queue: Array<[TerritoryId, number]> = [[boat.territoryId, 0]];
  const seen = new Set([boat.territoryId]);
  while (queue.length) {
    const [id, links] = queue.shift()!;
    if (links >= COASTAL_MOVEMENT_LIMIT) continue;
    for (const c of state.territories.find((t) => t.id === id)?.connections ?? []) {
      if (c.type !== "coastal" || seen.has(c.territoryId)) continue;
      seen.add(c.territoryId);
      coastal.set(c.territoryId, links + 1);
      queue.push([c.territoryId, links + 1]);
    }
  }
  for (const c of state.territories.find((t) => t.id === boat.territoryId)?.connections ?? []) {
    if (c.type === "open-ocean") ocean.add(c.territoryId);
  }
  return { coastal, ocean };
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
    // A sea-origin force withdraws to its longboat (D-034).
    const boat = battle.seaLongboatId
      ? state.longboats.find((b) => b.id === battle.seaLongboatId && b.ownerId === battle.attackerId && b.location !== "at-sea")
      : undefined;
    const next = {
      ...state,
      armies: state.armies.map((a) =>
        a.id !== battle.attackingArmyId
          ? a
          : boat
            ? { ...a, territoryId: boat.territoryId, longboatId: boat.id }
            : { ...a, territoryId: battle.entryTerritoryId },
      ),
    };
    return done(next, boat ? `Withdrew from ${where} to the longboat.` : `Withdrew from ${where} to ${nameOf(state, battle.entryTerritoryId)}.`);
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

  // D-002: after Round 15 the game ends with final scoring (§11).
  if (next.round > FINAL_ROUND) {
    const finished: GameState = { ...next, round: FINAL_ROUND };
    const { winnerIds } = rankScores(calculateScores(finished));
    const names = winnerIds.map((id) => finished.players.find((p) => p.id === id)?.name ?? id).join(" and ");
    const summary = `Round ${FINAL_ROUND} is over. Final scoring: ${names} ${winnerIds.length > 1 ? "share the victory" : "wins"}.`;
    return {
      ok: true,
      state: withHistory({ ...finished, gameOver: { reason: "round-limit", winnerIds, round: FINAL_ROUND } }, command, summary),
      summary,
    };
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
