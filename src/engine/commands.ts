/**
 * Command layer: the only way the UI (and later AI and online clients)
 * changes the game. Every command is validated by the engine and either
 * accepted (new state + history entry) or rejected with a reason.
 *
 * Prototype scope: recruit, build Outpost, upgrade settlement, build port,
 * land march, land battles (one attacking army), end turn. Maritime,
 * gathering, transport, diplomacy and cards come later.
 */
import type { ArmyId, BattleRoundLog, CrusadeSide, GameState, HistoryEntry, PendingBattle, PlayerId, ResourceType, SettlementId, TerritoryId } from "./types";
import { MAX_DEFENDER_WARRIOR_DICE, resolveCombatRound } from "../systems/combat/combat";
import {
  discardResolvedSettlementEvent,
  finalizePendingSettlementCapture,
  resolveMilitaryCombat,
  type MilitaryExpedition,
} from "../systems/armies/militaryExpeditions";
import { completeAction, discardPlayerActionCards, endPlayerTurn, startPlayerTurn } from "../systems/turns/turns";
import {
  ENVOYS_SILVER_COST,
  addInfluence,
  christianSilverProduction,
  endOfRoundInfluence,
  hasChristianContact,
  isChristianTerritory,
  lastRound,
  mustChooseReligion,
  paganRecruitCost,
} from "../systems/endgame/christianisation";
import { applyCrusadeRewards, chooseCrusadeSide, declareCrusade, scoreCrusadeCaptures } from "../systems/endgame/crusade";
import { claimDiscoveries, fishingGroundsProduction } from "../systems/exploration/discoveries";
import { recruitWarriors, getRemainingRecruitmentCapacity, RECRUITMENT_COST } from "../systems/settlements/recruitment";
import { canConstructOutpost, constructOutpost, upgradeSettlement } from "../systems/settlements/settlements";
import { canConstructPort, constructPort } from "../systems/ports/port";
import { startLandExpedition, moveExpeditionGroup, LAND_MOVEMENT_LIMIT } from "../systems/armies/landMovement";
import { recordOccupations, resolveOccupations } from "../systems/control/occupation";
import { applyProduction } from "../systems/resources/applyProduction";
import { calculatePortProduction, calculatePrimaryProduction } from "../systems/resources/production";
import { applyEliminations, NEUTRAL_OWNER } from "../systems/elimination/elimination";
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
import { gather } from "../systems/resources/gathering";
import { addToStore, describeResources, getStore, SPOILS_PER_LEVEL, takeSpoils } from "../systems/resources/stores";
import { FINAL_ROUND, VP, calculateScores, rankScores } from "../systems/scoring/scoring";
import { cardObject, cardType, type BonusCardKind, type CardContext } from "../data/cards/bonusCards";
import { attackerDiceCount, type CombatModifiers } from "../systems/combat/combat";
import { discardVoyageEventCards } from "../systems/maritime/voyageEvents";
import { getVoyageEventAdjustment } from "../systems/maritime/voyageCosts";
import {
  RAGNAROK_STAGE_NAMES,
  RAGNAROK_TRIGGERS,
  expeditionCost,
  moveRagnarok,
  oceanClosed,
  portsProduceFish,
  ragnarokStage,
  recruitmentProvisionsSurcharge,
} from "../systems/endgame/ragnarok";
import { mergeArmies, splitArmy } from "../systems/armies/armyOperations";

/** Optional Bonus Card played with the action (§9, D-054): its instance id, e.g. "B01-2". */
type WithCard = { cardId?: string };

export type Command =
  | (CommandBase & WithCard)
  | { type: "defend"; playerId: PlayerId; cardId: string }
  /** Hand limit 7 (§9): discard the excess so the turn can end. */
  | { type: "discardCards"; playerId: PlayerId; cardIds: string[]; cardId?: undefined };

type CommandBase =
  | { type: "recruit"; playerId: PlayerId; settlementId: SettlementId; count: number }
  | { type: "buildOutpost"; playerId: PlayerId; territoryId: TerritoryId }
  | { type: "upgradeSettlement"; playerId: PlayerId; settlementId: SettlementId }
  | { type: "buildPort"; playerId: PlayerId; territoryId: TerritoryId }
  /** `warriors`: send only part of the army; the rest stays behind as a separate army (§6: armies may split). */
  | { type: "march"; playerId: PlayerId; armyId: ArmyId; route: TerritoryId[]; warriors?: number }
  /** One Gathering action: secondary resources from all eligible regions (§4, D-050). */
  | { type: "gather"; playerId: PlayerId }
  /** Build a longboat at an owned port (M-001, M-002). */
  | { type: "buildLongboat"; playerId: PlayerId; portId: string }
  /**
   * One Military Expedition by sea (M-004, M-005, D-048): optionally embark an
   * army in the boat's territory, follow up to 5 coastal links, and optionally
   * land at the destination (which may start a battle).
   */
  | { type: "sail"; playerId: PlayerId; longboatId: string; destinationId: TerritoryId; embarkArmyId?: ArmyId; embarkWarriors?: number; land?: boolean }
  /** One open-ocean crossing per action (D-048), with a Voyage Event (M-013). */
  | { type: "oceanVoyage"; playerId: PlayerId; longboatId: string; destinationId: TerritoryId; embarkArmyId?: ArmyId; embarkWarriors?: number; land?: boolean }
  /** Land the army aboard an anchored or docked longboat (may start a battle). */
  | { type: "land"; playerId: PlayerId; longboatId: string }
  | { type: "endTurn"; playerId: PlayerId }
  /** Diplomacy action (D-058): 3 Silver for +1 Christian influence. */
  | { type: "sendEnvoys"; playerId: PlayerId }
  /** Crusade (D-062): an action in the Christianisation final round, with another clan's support. */
  | { type: "declareCrusade"; playerId: PlayerId; supporterId: PlayerId }
  /** Crusade side: the choice after the declaration, joining in the first extra round, or withdrawing. Not an action. */
  | { type: "crusadeSide"; playerId: PlayerId; side: CrusadeSide }
  /** Christianisation final round (§10): the permanent choice, made before anything else that turn. Not an action. */
  | { type: "chooseReligion"; playerId: PlayerId; religion: "christian" | "pagan" }
  /** Fight one round of the pending battle (dice rolled by the engine). */
  /** `spoilsFirst`: the resource the attacker takes first if a settlement is captured (D-065). */
  | { type: "battleRound"; playerId: PlayerId; spoilsFirst?: ResourceType }
  /** Attacker withdraws between rounds (D-033 exception, D-034). */
  | { type: "withdraw"; playerId: PlayerId }
  /** Resolve the drawn Settlement Event card and take the settlement. */
  | { type: "resolveSettlementEvent"; playerId: PlayerId; spoilsFirst?: ResourceType };

const BATTLE_COMMANDS = new Set(["battleRound", "withdraw", "resolveSettlementEvent", "defend"]);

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

function withHistory(state: GameState, command: Command, summary: string, round: number = state.round): GameState {
  const entry: HistoryEntry = {
    round,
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

  const cardCheck = validateCard(state, command);
  if (cardCheck) return reject(state, cardCheck);

  let result: CommandResult;
  try {
    result = applyCommandCore(state, command, random);
  } catch (error) {
    // A rule check deep in a system threw: report it as a rejection rather than crash the game.
    return reject(state, (error as Error).message);
  }
  if (!result.ok) return result;

  // A played Bonus Card goes to the public discard pile (§9).
  if (command.cardId) {
    const name = cardType(command.cardId)!.name;
    const spent: GameState = {
      ...result.state,
      players: result.state.players.map((p) =>
        p.id === command.playerId ? { ...p, actionCardIds: p.actionCardIds.filter((id) => id !== command.cardId) } : p,
      ),
      actionDiscard: [...result.state.actionDiscard, cardObject(command.cardId)],
    };
    const history = spent.history ?? [];
    const last = history[history.length - 1];
    const withNote = last && last.playerId === command.playerId
      ? [...history.slice(0, -1), { ...last, summary: `${last.summary} [${name}]` }]
      : history;
    result = { ok: true, state: { ...spent, history: withNote }, summary: `${result.summary} [${name}]` };
  }

  const nameOfPlayer = (id: string) => result.state.players.find((p) => p.id === id)?.name ?? id;
  const notes: string[] = [];

  // D-065: capturing a settlement takes 1 resource per settlement level from the loser's
  // store, chosen by the attacker (replaces the loss of regional stores, O-007).
  let afterSpoils = result.state;
  for (const before of state.settlements) {
    const after = afterSpoils.settlements.find((s) => s.id === before.id);
    if (!after || after.ownerId === before.ownerId || before.ownerId === NEUTRAL_OWNER) continue;
    const first = "spoilsFirst" in command ? command.spoilsFirst : undefined;
    const taken = takeSpoils(afterSpoils, before.ownerId, after.ownerId, SPOILS_PER_LEVEL[before.level], first);
    afterSpoils = taken.state;
    notes.push(`${nameOfPlayer(after.ownerId)} took ${describeResources(taken.taken)} from ${nameOfPlayer(before.ownerId)}'s stores.`);
  }
  const stores = { state: afterSpoils };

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

  // D-062: Crusade contribution points for captures from the other side.
  const crusadePoints = scoreCrusadeCaptures(state, next);
  next = crusadePoints.state;
  notes.push(...crusadePoints.notes);

  // D-069: the first clan to control a remote site reveals and takes its Discovery.
  const discovered = claimDiscoveries(state, next, random);
  next = discovered.state;
  notes.push(...discovered.notes);

  // Ragnarök track (D-059): captures and eliminations push it on; a round without captures eases it.
  const settlementsTaken = state.settlements.filter((before) => {
    const after = next.settlements.find((s) => s.id === before.id);
    return after && after.ownerId === command.playerId && before.ownerId !== command.playerId;
  }).length;
  let ragnarokMove = settlementsTaken * RAGNAROK_TRIGGERS.settlementCaptured + outcome.eliminated.length * RAGNAROK_TRIGGERS.clanEliminated;
  if (settlementsTaken) next = { ...next, settlementCapturedThisRound: true };
  // D-058: sacking a settlement in Christian lands sets the faith back.
  const sackedInChristianLands = state.settlements.filter((before) => {
    const after = next.settlements.find((s) => s.id === before.id);
    return after && after.ownerId === command.playerId && before.ownerId !== command.playerId && isChristianTerritory(state, before.territoryId);
  }).length;
  if (sackedInChristianLands) {
    next = addInfluence(next, command.playerId, -sackedInChristianLands).state;
    notes.push(`Christian influence −${sackedInChristianLands}: a settlement in Christian lands was sacked.`);
  }
  if (next.round > state.round && !next.gameOver) {
    if (!state.settlementCapturedThisRound) ragnarokMove += RAGNAROK_TRIGGERS.peacefulRound;
    next = { ...next, settlementCapturedThisRound: false };
  }
  if (ragnarokMove) {
    const before = next.ragnarok ?? 0;
    const moved = moveRagnarok(next, ragnarokMove);
    next = moved.state;
    const delta = (next.ragnarok ?? 0) - before;
    if (delta) {
      const why = ragnarokMove < 0 && !settlementsTaken && !outcome.eliminated.length ? "a round without conquest" : "bloodshed";
      notes.push(`Ragnarök track ${delta > 0 ? "+" : ""}${delta} (${why}): now ${next.ragnarok}/18.`);
    }
    if (moved.to !== moved.from) {
      const stageNotes: Record<number, string> = {
        0: "The omens fade; the world is calm again.",
        1: "The Omens appear: Gathering gives 1 less per region and every recruit costs 1 more Provision.",
        2: "Fimbulwinter grips the north: Gathering is halved, expeditions cost 2 Provisions per warrior, the open ocean is closed and ports produce no Fish.",
        3: "Ragnarök has come. The world ends.",
      };
      notes.push(stageNotes[moved.to]);
    }
    if (moved.to === 3 && !next.gameOver) {
      const { winnerIds } = rankScores(calculateScores(next));
      next = { ...next, pendingBattle: null, gameOver: { reason: "ragnarok", winnerIds, round: Math.min(next.round, state.round) } };
      const names = winnerIds.map((id) => nameOfPlayer(id)).join(" and ");
      notes.push(`Final scoring: ${names} ${winnerIds.length > 1 ? "share the victory" : "wins"}.`);
    }
  }
  const survivors = next.players.filter((p) => !p.eliminated);
  if (outcome.eliminated.length && survivors.length === 1) {
    next = { ...next, pendingBattle: null, gameOver: { reason: "last-clan-standing", winnerIds: [survivors[0].id], round: next.round } };
    notes.push(`${survivors[0].name} is the last clan standing and wins the game.`);
  }

  if (!notes.length) return { ...result, state: next };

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
  // The defender's Bonus Card is the only command another clan can give (§9: explicitly permitted).
  if (command.type === "defend") return defendCommand(state, command);

  // Crusade sides are chosen by each clan in turn right after the declaration (§10).
  if (command.type === "crusadeSide") {
    try {
      const next = chooseCrusadeSide(state, command.playerId, command.side);
      const label = { crusader: "joins the Crusade", opposer: "opposes the Crusade", neutral: "stays neutral" }[command.side];
      const withdrew = next.crusade?.withdrawn.includes(command.playerId) && !state.crusade?.withdrawn.includes(command.playerId);
      const summary = withdrew ? "Withdraws from the Crusade and becomes neutral." : `${label[0].toUpperCase()}${label.slice(1)}.`;
      return { ok: true, state: withHistory(next, command, summary), summary };
    } catch (error) {
      return reject(state, (error as Error).message);
    }
  }
  if (state.crusade?.pendingSideChoices.length) {
    const waiting = state.crusade.pendingSideChoices.map((id) => state.players.find((p) => p.id === id)?.name ?? id).join(", ");
    return reject(state, `Waiting for ${waiting} to choose a side in the Crusade.`);
  }

  const active = state.players[state.activePlayerIndex];

  if (!active || active.id !== command.playerId) {
    return reject(state, "It is not this clan's turn.");
  }

  if (command.type === "discardCards") {
    if (!state.pendingActionCardSelection) return reject(state, "There is no hand-limit discard to make.");
    try {
      const next = discardPlayerActionCards(state, command.cardIds.map(cardObject));
      const names = command.cardIds.map((id) => cardType(id)?.name ?? id).join(", ");
      return { ok: true, state: withHistory(next, command, `Discarded ${names} (hand limit 7).`), summary: `Discarded ${names}.` };
    } catch (error) {
      return reject(state, (error as Error).message);
    }
  }

  const kind: BonusCardKind | undefined = command.cardId ? cardType(command.cardId)?.kind : undefined;

  if (state.pendingBattle && !BATTLE_COMMANDS.has(command.type)) {
    return reject(state, "Finish the battle first.");
  }

  if (BATTLE_COMMANDS.has(command.type)) {
    return battleCommand(state, command, random, kind);
  }

  if (state.pendingActionCardSelection && command.type !== "endTurn") {
    return reject(state, "Discard down to 7 Bonus Cards first.");
  }

  if (command.type === "chooseReligion") {
    if (!mustChooseReligion(state, command.playerId)) return reject(state, "There is no religious choice to make now.");
    const next: GameState = {
      ...state,
      players: state.players.map((p) => (p.id === command.playerId ? { ...p, religion: command.religion, religionChosen: true } : p)),
    };
    const summary = command.religion === "christian" ? "Converted to Christianity." : "Remains true to the old gods.";
    return { ok: true, state: withHistory(next, command, summary), summary };
  }

  if (mustChooseReligion(state, command.playerId)) {
    return reject(state, "Choose to convert or remain pagan before doing anything else this turn.");
  }

  if (command.type === "endTurn") {
    return endTurn(state, command, random);
  }

  if (state.remainingActions <= 0) {
    return reject(state, "No actions remaining this turn. End your turn.");
  }

  switch (command.type) {
    case "sendEnvoys": {
      if (!hasChristianContact(state, command.playerId)) {
        return reject(state, "Envoys need contact with a Christian power: a settlement or port in Ireland, England & Wales, Scotland or the Continental Gateway.");
      }
      if (getStore(state, command.playerId).silver < ENVOYS_SILVER_COST) {
        return reject(state, `Envoys cost ${ENVOYS_SILVER_COST} Silver.`);
      }
      const paid = addToStore(state, command.playerId, "silver", -ENVOYS_SILVER_COST);
      // Envoy Train (Bonus Card, D-067): +2 instead of +1.
      const amount = kind === "envoy-train" ? 2 : 1;
      const influenced = addInfluence(paid, command.playerId, amount);
      return accept(influenced.state, command, [`Sent envoys to the Christian courts: +${amount} Christian influence.`, ...influenced.notes].join(" "));
    }

    case "declareCrusade": {
      try {
        const before = ragnarokStage(state);
        const next = declareCrusade(state, command.playerId, command.supporterId);
        const supporter = state.players.find((p) => p.id === command.supporterId)?.name;
        const notes = [
          `Declared a Crusade with the support of ${supporter}. Two more rounds will be played (until Round ${next.crusade!.endRound}). Every other clan now chooses to join, oppose or stay neutral.`,
          `Ragnarök track +7: now ${next.ragnarok}/18.`,
        ];
        if (ragnarokStage(next) !== before) notes.push(`The world darkens: ${RAGNAROK_STAGE_NAMES[ragnarokStage(next)]}.`);
        if (ragnarokStage(next) === 3) {
          const { winnerIds } = rankScores(calculateScores(next));
          return accept({ ...next, gameOver: { reason: "ragnarok", winnerIds, round: next.round } }, command, [...notes, "Ragnarök has come. The world ends."].join(" "));
        }
        return accept(next, command, notes.join(" "));
      } catch (error) {
        return reject(state, (error as Error).message);
      }
    }

    case "recruit": {
      const settlement = state.settlements.find((s) => s.id === command.settlementId);
      if (!settlement || settlement.ownerId !== command.playerId) return reject(state, "You can only recruit at your own settlement.");
      const extraCapacity = kind === "call-to-arms" ? 1 : 0;
      const capacity = getRemainingRecruitmentCapacity(state, settlement.id) + extraCapacity;
      if (command.count > capacity) return reject(state, `This settlement can recruit at most ${capacity} more warrior(s) this turn.`);
      const after = recruitWarriors(state, command.playerId, settlement.id, command.count, nextId(state, "army"), {
        extraCapacity,
        // Mercenaries (a card) overrides the pagan recruiting advantage (D-060).
        costPerWarrior: kind === "mercenaries" ? { provisions: 0, silver: 2 } : paganRecruitCost(state, command.playerId),
      });
      if (after === state) {
        const base = kind === "mercenaries" ? { provisions: 0, silver: 2 } : paganRecruitCost(state, command.playerId) ?? RECRUITMENT_COST;
        const provisions = base.provisions + recruitmentProvisionsSurcharge(state);
        return reject(state, `Not enough resources: each warrior costs ${provisions} Provisions and ${base.silver} Silver here (placeholder${recruitmentProvisionsSurcharge(state) ? ", including the Ragnarök surcharge" : ""}).`);
      }
      return accept(after, command, `Recruited ${command.count} warrior(s) in ${nameOf(state, settlement.territoryId)}.`);
    }

    case "buildOutpost": {
      if (!canConstructOutpost(state, command.playerId, command.territoryId)) {
        return reject(state, "An Outpost needs a territory you control, with no settlement and at least one of your warriors present.");
      }
      const after = constructOutpost(state, command.playerId, command.territoryId, nextId(state, "settlement"), {
        discount: kind === "master-builders" ? 1 : 0,
      });
      if (after === state) return reject(state, "Not enough resources in this region to build an Outpost.");
      return accept(after, command, `Built an Outpost in ${nameOf(state, command.territoryId)}.`);
    }

    case "upgradeSettlement": {
      const settlement = state.settlements.find((s) => s.id === command.settlementId);
      if (!settlement || settlement.ownerId !== command.playerId) return reject(state, "You can only upgrade your own settlement.");
      const after = upgradeSettlement(state, command.playerId, command.settlementId, {
        discount: kind === "master-builders" ? 1 : 0,
      });
      if (after === state) return reject(state, "This settlement cannot be upgraded: it is a Town already or the region lacks the resources.");
      const level = after.settlements.find((s) => s.id === command.settlementId)?.level;
      const levelName = { outpost: "Outpost", village: "Village", "trading-post": "Trading Post", town: "Town" }[level ?? "outpost"];
      return accept(after, command, `Upgraded ${nameOf(state, settlement.territoryId)} to ${levelName}.`);
    }

    case "buildPort": {
      const portOptions = kind === "harbour-masons" ? { ignoreSurcharge: true, timberDiscount: 1 } : {};
      if (!canConstructPort(state, command.playerId, command.territoryId, portOptions)) {
        return reject(state, "A port needs a designated port site you control, no existing port, one of your warriors present, and the resources in this region.");
      }
      const after = constructPort(state, command.playerId, command.territoryId, nextId(state, "port"), portOptions);
      return accept(after, command, `Built a port in ${nameOf(state, command.territoryId)}.`);
    }

    case "gather": {
      // D-068: a clan may gather only once per turn.
      if (state.gatheredThisTurn) return reject(state, "You have already gathered this turn (one Gather per turn).");
      const gathered = gather(state, command.playerId);
      let after: GameState = { ...gathered.state, gatheredThisTurn: true };
      const results = [...gathered.results];
      if (!results.length) {
        return reject(
          state,
          ragnarokStage(state) > 0
            ? `${RAGNAROK_STAGE_NAMES[ragnarokStage(state)]}: there is nothing left to gather.`
            : "There is nothing to gather: you control no territories.",
        );
      }
      if (kind === "bountiful-harvest") {
        // +1 of each resource type gathered, in each region it was gathered in.
        const extra = [...new Set(results.map((r) => `${r.regionId}|${r.resource}`))].map((key) => {
          const [regionId, resource] = key.split("|");
          return { playerId: command.playerId, regionId, resource: resource as (typeof results)[number]["resource"], amount: 1, source: "secondary" as const };
        });
        after = applyProduction(after, extra);
        results.push(...extra);
      }
      let bonus = "";
      if (kind === "hidden-hoard") {
        after = addToStore(after, command.playerId, "silver", 2);
        bonus = " and found a hoard of 2 Silver";
      }
      // Market Day, or the Silver experiment "fish market" (simulations only).
      if (kind === "market-day" || state.balanceVariant?.fishMarket || state.balanceVariant?.anyMarket) {
        const exchanged = state.balanceVariant?.anyMarket && kind !== "market-day"
          ? anyMarket(after, command.playerId, state.balanceVariant.anyMarket)
          : marketDay(after, command.playerId);
        after = exchanged.state;
        if (exchanged.silver) bonus += ` and traded ${exchanged.fish} ${state.balanceVariant?.anyMarket && kind !== "market-day" ? "goods" : "Fish"} for ${exchanged.silver} Silver`;
      }
      const totals = new Map<string, number>();
      for (const r of results) totals.set(r.resource, (totals.get(r.resource) ?? 0) + r.amount);
      const list = [...totals].map(([res, n]) => `${n} ${res[0].toUpperCase()}${res.slice(1)}`).join(", ");
      return accept(after, command, `Gathered ${list}${bonus}.`);
    }

    case "buildLongboat": {
      const boatDiscount = kind === "shipwrights" ? { timber: 1, silver: 1 } : {};
      if (!canConstructLongboat(state, command.playerId, command.portId, boatDiscount)) {
        return reject(state, "A longboat needs a port you own without a longboat, and 3 Timber, 1 Iron, 2 Provisions (or Fish) and 2 Silver from your store.");
      }
      const port = state.ports.find((p) => p.id === command.portId)!;
      const after = constructLongboat(state, command.playerId, command.portId, nextId(state, "longboat"), boatDiscount);
      return accept(after, command, `Built a longboat at ${nameOf(state, port.territoryId)}.`);
    }

    case "sail":
    case "oceanVoyage": {
      if (oceanClosed(state)) return reject(state, "Fimbulwinter: the open ocean is closed to all crossings.");
      const prepared = prepareVoyage(state, command);
      if ("reason" in prepared) return reject(state, prepared.reason);
      const { state: ready, boatId } = prepared;
      const cost = kind === "supply-train" ? 0 : prepared.cost;
      const coastalLimit = kind === "fair-winds" ? COASTAL_MOVEMENT_LIMIT + 2 : COASTAL_MOVEMENT_LIMIT;
      const start = ready.longboats.find((b) => b.id === boatId)!.territoryId;
      let moved: GameState;
      let note = "";

      if (command.type === "sail") {
        if (command.destinationId === start) {
          moved = ready;
        } else {
          const path = findMaritimePath(ready, start, command.destinationId, "coastal");
          if (!path || path.length - 1 > coastalLimit) {
            return reject(state, `No coastal route of at most ${coastalLimit} links to ${nameOf(state, command.destinationId)}.`);
          }
          moved = moveLongboatAlongCoast(ready, command.playerId, boatId, command.destinationId, cost, coastalLimit);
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
        const navigator = kind === "skilled-navigator";
        const drawn = drawVoyageEventCards(begun, navigator ? 2 : 1, random);
        // Skilled Navigator: the more favourable of two events applies (no shipwreck, lowest surcharge).
        const ordered = [...drawn.drawnCards].sort((x, y) => {
          const wreck = (c: typeof x) => (c.effect?.type === "shipwreck" ? 1 : 0);
          return wreck(x) - wreck(y) || getVoyageEventAdjustment(x) - getVoyageEventAdjustment(y);
        });
        const card = ordered[0];
        if (!card) return reject(state, "The Voyage Event deck is empty.");
        if (card.choices?.length) return reject(state, "Voyage Events with choices are not supported yet.");
        const afterDraw = ordered.length > 1 ? discardVoyageEventCards(drawn.state, ordered.slice(1)) : drawn.state;
        const resolution = resolvePendingOceanVoyage(afterDraw, [card]);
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
        // Sending only part of an army splits it first; the rest stays behind (§6).
        const split = splitForDeparture(state, command.playerId, command.armyId, command.warriors);
        if ("reason" in split) return reject(state, split.reason);
        const movingId = split.armyId;
        const start = startLandExpedition(split.state, command.playerId, [movingId], nextId(state, "expedition"), {
          free: kind === "supply-train",
        });
        const limit = kind === "forced-march" ? LAND_MOVEMENT_LIMIT + 1 : LAND_MOVEMENT_LIMIT;
        const moved = moveExpeditionGroup(start.state, start.expedition, movingId, command.route, limit);
        if (moved.encounter) {
          const target = moved.encounter.territoryId;
          if (
            moved.encounter.enemyArmyIds.length === 0 &&
            moved.state.settlements.some((x) => x.territoryId === target && x.ownerId === NEUTRAL_OWNER)
          ) {
            return reject(state, "Neutral settlements cannot be attacked or entered yet: the rules for neutral assets are still open (OPEN-007).");
          }
          const entry = command.route[command.route.indexOf(target) - 1];
          const defended = combineDefenders(moved.state, target, command.playerId);
          const defenders = defended.defender ? [defended.defender] : [];
          const settlement = moved.state.settlements.find((s) => s.territoryId === target && s.ownerId !== command.playerId);
          const pendingBattle: PendingBattle = {
            attackerId: command.playerId,
            defenderId: defenders[0]?.ownerId ?? settlement!.ownerId,
            territoryId: target,
            entryTerritoryId: entry,
            attackingArmyId: movingId,
            defendingArmyId: defenders[0]?.id,
            settlementId: settlement?.id,
            stage: "fighting",
            rounds: [],
          };
          return accept(
            { ...defended.state, pendingBattle },
            command,
            `Attacked ${nameOf(state, target)} (${provisionsText(start.expedition.provisionsPaid)}).`,
          );
        }
        const destination = moved.expedition.groups[0].territoryId;
        return accept(moved.state, command, `Marched to ${nameOf(state, destination)}${command.warriors ? ` with ${command.warriors} warrior${command.warriors === 1 ? "" : "s"}` : ""} (${provisionsText(start.expedition.provisionsPaid)}).`);
      } catch (error) {
        return reject(state, (error as Error).message);
      }
    }

    default:
      return reject(state, "Unknown command.");
  }
}

/**
 * Splits off the warriors that will move, when only part of an army is sent
 * (§6: armies may split). The moving part gets a new army id; the rest stays.
 */
function splitForDeparture(
  state: GameState,
  playerId: PlayerId,
  armyId: ArmyId,
  warriors?: number,
): { state: GameState; armyId: ArmyId } | { reason: string } {
  const army = state.armies.find((a) => a.id === armyId);
  if (!army || army.ownerId !== playerId) return { reason: "Choose one of your armies." };
  if (warriors === undefined || warriors === army.warriorCount) return { state, armyId };
  if (!Number.isInteger(warriors) || warriors < 1 || warriors > army.warriorCount) return { reason: `Send between 1 and ${army.warriorCount} warriors.` };
  try {
    const result = splitArmy(state, armyId, warriors, nextId(state, "army"));
    return { state: result.state, armyId: result.army.id };
  } catch (error) {
    return { reason: (error as Error).message };
  }
}

/**
 * The defending force: every land army of the defending clan in the territory
 * fights together as one army (only the army physically present defends,
 * §5; armies split under §6 can stand side by side). The largest clan present defends.
 */
function combineDefenders(state: GameState, territoryId: TerritoryId, attackerId: PlayerId): { state: GameState; defender?: GameState["armies"][number] } {
  const hostile = state.armies.filter((a) => a.territoryId === territoryId && a.ownerId !== attackerId && !a.longboatId);
  if (!hostile.length) return { state };
  const byOwner = new Map<PlayerId, number>();
  for (const a of hostile) byOwner.set(a.ownerId, (byOwner.get(a.ownerId) ?? 0) + a.warriorCount);
  const owner = [...byOwner.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const own = hostile.filter((a) => a.ownerId === owner).sort((a, b) => b.warriorCount - a.warriorCount);
  if (own.length === 1) return { state, defender: own[0] };
  const merged = mergeArmies(state, own.map((a) => a.id), own[0].id);
  return { state: merged.state, defender: merged.army };
}

/** Embarks an army if requested and works out the crew's Provisions cost. */
function prepareVoyage(
  state: GameState,
  command: { playerId: PlayerId; longboatId: string; embarkArmyId?: ArmyId; embarkWarriors?: number },
): { state: GameState; boatId: string; cost: number } | { reason: string } {
  const boat = state.longboats.find((b) => b.id === command.longboatId);
  if (!boat || boat.ownerId !== command.playerId || boat.location === "at-sea") return { reason: "Choose one of your longboats." };
  let next = state;
  if (command.embarkArmyId) {
    const split = splitForDeparture(state, command.playerId, command.embarkArmyId, command.embarkWarriors);
    if ("reason" in split) return { reason: split.reason };
    state = split.state;
    next = state;
    const army = state.armies.find((a) => a.id === split.armyId);
    if (!army || army.ownerId !== command.playerId || army.territoryId !== boat.territoryId || army.longboatId) {
      return { reason: "Only one of your armies in the boat's territory can board." };
    }
    if (army.warriorCount > LONGBOAT_WARRIOR_CAPACITY) return { reason: `A longboat carries at most ${LONGBOAT_WARRIOR_CAPACITY} warriors (M-003).` };
    next = loadArmyOntoLongboat(state, command.playerId, boat.id, army.id);
    if (next === state) return { reason: "The longboat already carries an army." };
  }
  const crew = next.armies.find((a) => a.longboatId === boat.id);
  return { state: next, boatId: boat.id, cost: expeditionCost(state, (crew?.warriorCount ?? 0)) };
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
  const defended = combineDefenders(landed, where, playerId);
  const defenders = defended.defender ? [defended.defender] : [];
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
  return { state: { ...defended.state, pendingBattle }, summary: "landed to attack." };
}

/**
 * Where a longboat can go this action: coastal destinations within 5 links
 * (with the number of links) and open-ocean destinations one crossing away.
 */
export function getSailDestinations(
  state: GameState,
  longboatId: string,
  coastalLimit: number = COASTAL_MOVEMENT_LIMIT,
): { coastal: Map<TerritoryId, number>; ocean: Set<TerritoryId> } {
  const coastal = new Map<TerritoryId, number>();
  const ocean = new Set<TerritoryId>();
  const boat = state.longboats.find((b) => b.id === longboatId);
  if (!boat || boat.location === "at-sea") return { coastal, ocean };

  const queue: Array<[TerritoryId, number]> = [[boat.territoryId, 0]];
  const seen = new Set([boat.territoryId]);
  while (queue.length) {
    const [id, links] = queue.shift()!;
    if (links >= coastalLimit) continue;
    for (const c of state.territories.find((t) => t.id === id)?.connections ?? []) {
      if (c.type !== "coastal" || seen.has(c.territoryId)) continue;
      seen.add(c.territoryId);
      coastal.set(c.territoryId, links + 1);
      queue.push([c.territoryId, links + 1]);
    }
  }
  if (!oceanClosed(state)) {
    for (const c of state.territories.find((t) => t.id === boat.territoryId)?.connections ?? []) {
      if (c.type === "open-ocean") ocean.add(c.territoryId);
    }
  }
  return { coastal, ocean };
}

const rollD6 = (random: () => number) => 1 + Math.floor(random() * 6);
const rollDice = (count: number, random: () => number) => Array.from({ length: count }, () => rollD6(random));

function battleCommand(state: GameState, command: Command, random: () => number, kind?: BonusCardKind): CommandResult {
  const original = state.pendingBattle;
  if (!original) return reject(state, "There is no battle in progress.");
  if (original.attackerId !== command.playerId) return reject(state, "Only the attacker can act in this battle.");
  if (kind === "siege-engineers" && !original.settlementId) return reject(state, "Siege Engineers can only be played against a settlement.");
  // Battle-long attacker cards (Siege Engineers, Plunder) are recorded on the battle.
  const battle = {
    ...original,
    siegeEngineers: original.siegeEngineers || kind === "siege-engineers",
    plunder: original.plunder || kind === "plunder",
  };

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
      const plundered = battle.plunder ? applyPlunder(captured, battle.attackerId, battle.defenderId, battle.territoryId) : { state: captured, silver: 0 };
      const loot = battle.plunder ? ` Plundered ${plundered.silver} Silver.` : "";
      return done(plundered.state, `Settlement Event "${card?.name ?? "?"}" resolved. Captured the settlement in ${where}.${loot}`);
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

  // Bonus Card modifiers for this round (§9 rule hierarchy: cards override core rules where they say so).
  const modifiers: CombatModifiers = {
    attackerBonus: kind === "battle-fury" ? 1 : 0,
    attackerDiceDelta: (kind === "berserkers" ? 1 : 0) - (battle.ambush && battle.rounds.length === 0 ? 1 : 0),
    defenderBonus: battle.defenderShieldWall ? 1 : 0,
    settlementBonusReduction: battle.siegeEngineers ? 1 : undefined,
  };

  const attackerRolls = rollDice(attackerDiceCount(attacker.warriorCount, modifiers), random);
  const defenderRolls = rollDice(Math.min(defender?.warriorCount ?? 0, MAX_DEFENDER_WARRIOR_DICE), random);
  const settlementRoll = settlementLevel ? rollD6(random) : undefined;

  const round = resolveCombatRound({
    attackerWarriors: attacker.warriorCount,
    defenderWarriors: defender?.warriorCount ?? 0,
    attackerRolls,
    defenderRolls,
    settlementLevel,
    settlementRoll,
    modifiers,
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
    modifiers,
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
  // The defender's Shield Wall lasts one round; Ambush only the first round.
  const afterRound = { ...battle, rounds, defenderShieldWall: false };
  const losses = `lost ${log.attackerLosses}, killed ${log.defenderLosses}`;

  if (result.outcome === "attacker-eliminated") {
    return done(result.state, `Round ${rounds.length} at ${where}: ${losses}. The attack failed; all attackers fell.`);
  }

  if (result.outcome === "attacker-wins") {
    if (result.settlementEventPending) {
      const next = { ...result.state, pendingBattle: { ...afterRound, stage: "settlement-event" as const } };
      const summary = `Round ${rounds.length} at ${where}: ${losses}. The settlement has fallen; draw a Settlement Event.`;
      return { ok: true, state: withHistory(next, command, summary), summary };
    }
    const captured = settlementLevel ? " and captured the Outpost" : "";
    const plundered = settlementLevel && battle.plunder
      ? applyPlunder(result.state, battle.attackerId, battle.defenderId, battle.territoryId)
      : { state: result.state, silver: 0 };
    const loot = settlementLevel && battle.plunder ? ` Plundered ${plundered.silver} Silver.` : "";
    return done(plundered.state, `Round ${rounds.length} at ${where}: ${losses}. Victory${captured}.${loot}`);
  }

  const next = { ...result.state, pendingBattle: afterRound };
  const summary = `Round ${rounds.length} at ${where}: ${losses}. Fight on or withdraw?`;
  return { ok: true, state: withHistory(next, command, `Round ${rounds.length} at ${where}: ${losses}.`), summary };
}

/** Checks that a played Bonus Card is in the player's hand and fits the command (§9). */
function validateCard(state: GameState, command: Command): string | null {
  if (!command.cardId) return null;
  const type = cardType(command.cardId);
  if (!type) return "Unknown card.";
  const player = state.players.find((p) => p.id === command.playerId);
  if (!player?.actionCardIds.includes(command.cardId)) return `${type.name} is not in your hand.`;
  if (!type.contexts.includes(command.type as CardContext)) return `${type.name} cannot be played with this action (${type.playedWith}).`;
  return null;
}

/** The defender plays Shield Wall (next round) or Ambush (before the first round) during the attacker's turn. */
function defendCommand(state: GameState, command: { type: "defend"; playerId: PlayerId; cardId: string }): CommandResult {
  const battle = state.pendingBattle;
  if (!battle || battle.stage !== "fighting") return reject(state, "There is no battle to defend.");
  if (battle.defenderId !== command.playerId) return reject(state, "Only the defending clan can play a defence card.");
  const kind = cardType(command.cardId)?.kind;
  if (kind === "shield-wall") {
    if (battle.defenderShieldWall) return reject(state, "A Shield Wall is already raised for this round.");
    const summary = `Raised a Shield Wall at ${nameOf(state, battle.territoryId)}.`;
    return { ok: true, state: withHistory({ ...state, pendingBattle: { ...battle, defenderShieldWall: true } }, command, summary), summary };
  }
  if (kind === "ambush") {
    if (battle.rounds.length > 0 || battle.ambush) return reject(state, "An Ambush can only be sprung before the first round.");
    const summary = `Sprang an Ambush at ${nameOf(state, battle.territoryId)}.`;
    return { ok: true, state: withHistory({ ...state, pendingBattle: { ...battle, ambush: true } }, command, summary), summary };
  }
  return reject(state, "That card cannot be played in defence.");
}

/** Market Day: exchange Fish for Silver at 2 : 1, up to 3 Silver. */
function marketDay(state: GameState, playerId: PlayerId): { state: GameState; fish: number; silver: number } {
  const silver = Math.min(3, Math.floor(getStore(state, playerId).fish / 2));
  if (!silver) return { state, fish: 0, silver: 0 };
  return { state: addToStore(addToStore(state, playerId, "fish", -2 * silver), playerId, "silver", silver), fish: 2 * silver, silver };
}

/** Silver experiment B2 (simulations only): trade 2 of the most plentiful resource for 1 Silver, repeatedly, up to `cap`. */
function anyMarket(state: GameState, playerId: PlayerId, cap: number): { state: GameState; fish: number; silver: number } {
  let next = state;
  let silver = 0;
  let paid = 0;
  for (; silver < cap; silver++) {
    const store = getStore(next, playerId);
    const kinds = (["timber", "iron", "provisions", "fish"] as const).filter((k) => store[k] >= 2).sort((x, y) => store[y] - store[x]);
    if (!kinds.length) break;
    next = addToStore(addToStore(next, playerId, kinds[0], -2), playerId, "silver", 1);
    paid += 2;
  }
  return { state: next, fish: paid, silver };
}

/** Plunder: take up to 3 Silver from the defender's store when the settlement is captured. */
function applyPlunder(state: GameState, attackerId: PlayerId, defenderId: PlayerId, _territoryId: TerritoryId): { state: GameState; silver: number } {
  const silver = Math.min(3, getStore(state, defenderId).silver);
  if (!silver) return { state, silver: 0 };
  return { state: addToStore(addToStore(state, defenderId, "silver", -silver), attackerId, "silver", silver), silver };
}

function endTurn(state: GameState, command: Command, random: () => number): CommandResult {
  let next: GameState;

  try {
    next = endPlayerTurn(recordOccupations(state, command.playerId), random);
  } catch (error) {
    return reject(state, (error as Error).message);
  }

  if (next.pendingActionCardSelection) {
    return { ok: true, state: next, summary: "Discard down to 7 Bonus Cards to finish the turn." };
  }

  // D-058: influence from settlements in Christian lands for the round just ended,
  // which can trigger Christianisation (the new round is then the final round).
  const roundNotes: string[] = [];
  if (next.round > state.round) {
    const influence = endOfRoundInfluence(next, state.round);
    next = influence.state;
    roundNotes.push(...influence.notes);
    if (next.christianisation && next.round >= next.christianisation.finalRound) next = startPlayerTurn(next);
  }

  // D-002: after Round 15 the game ends with final scoring (§11); the
  // Christianisation final round takes its place once triggered (§1.1, §10).
  const endRound = lastRound(next, FINAL_ROUND);
  if (next.round > endRound) {
    // D-062: Crusade rewards are scored as endgame VP before final scoring.
    const rewarded = applyCrusadeRewards({ ...next, round: endRound });
    roundNotes.push(...rewarded.notes);
    const finished: GameState = rewarded.state;
    const { winnerIds } = rankScores(calculateScores(finished));
    const names = winnerIds.map((id) => finished.players.find((p) => p.id === id)?.name ?? id).join(" and ");
    const reason = next.crusade ? "crusade" : next.christianisation ? "christianisation" : "round-limit";
    const opening = reason === "crusade" ? "The Crusade is over" : reason === "christianisation" ? "The final round after Christianisation is over" : `Round ${endRound} is over`;
    const summary = [`${opening}.`, ...roundNotes, `Final scoring: ${names} ${winnerIds.length > 1 ? "share the victory" : "wins"}.`].join(" ");
    return {
      ok: true,
      state: withHistory({ ...finished, gameOver: { reason, winnerIds, round: endRound } }, command, summary, state.round),
      summary,
    };
  }

  // PROVISIONAL timing (OPEN-025): primary and port production are applied at
  // the start of each new round, before the first clan acts.
  if (next.round > state.round) {
    // Fimbulwinter (Ragnarök Stage 2): ports produce no Fish.
    next = applyProduction(next, [
      ...calculatePrimaryProduction(next),
      ...(portsProduceFish(next) ? calculatePortProduction(next) : []),
      // D-060: Christian clans' Trading Posts and Towns yield +1 Silver.
      ...christianSilverProduction(next),
      // D-069 Rich Fishing Grounds: +1 Fish for the territory's controller.
      ...fishingGroundsProduction(next),
      // OPEN-039 experiment: extra Provisions from each main settlement.
      ...mainSettlementProvisions(next),
    ]);
  }

  const incoming = next.players[next.activePlayerIndex];
  next = resolveOccupations(next, incoming.id);

  let ended = withHistory(next, command, "Ended turn.", state.round);
  for (const note of roundNotes) {
    ended = { ...ended, history: [...(ended.history ?? []), { round: next.round, playerId: command.playerId, commandType: "consequence", summary: note }] };
  }
  return { ok: true, state: ended, summary: ["Ended turn.", ...roundNotes].join(" ") };
}

/**
 * Lists every territory an army can reach by land this action, with the
 * shortest route: at most LAND_MOVEMENT_LIMIT territories (D-048). A
 * territory with an enemy army or settlement is a valid destination (an
 * attack) but movement cannot continue through it.
 */
export function getMarchDestinations(state: GameState, armyId: ArmyId, limit: number = LAND_MOVEMENT_LIMIT): Map<TerritoryId, TerritoryId[]> {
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
      if (!hostile(c.territoryId) && route.length - 1 < limit) queue.push(route);
    }
  }

  return routes;
}

/** OPEN-039 experiment (simulations only): extra Provisions from each main settlement each round. */
function mainSettlementProvisions(state: GameState) {
  const amount = state.balanceVariant?.mainSettlementProvisions ?? 0;
  if (!amount) return [];
  return state.settlements
    .filter((s) => s.isMainSettlement && !state.players.find((p) => p.id === s.ownerId)?.eliminated)
    .flatMap((s) => {
      const regionId = state.territories.find((t) => t.id === s.territoryId)?.regionId;
      return regionId ? [{ playerId: s.ownerId, regionId, resource: "provisions" as const, amount, source: "primary" as const }] : [];
    });
}

const provisionsText = (n: number) => (n === 0 ? "no Provisions" : `${n} Provision${n === 1 ? "" : "s"}`);
