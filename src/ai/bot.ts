/**
 * The computer player (first version, heuristic).
 *
 * It plays through the same commands as a human, so the engine stays the
 * single authority on the rules. On each step it lists plausible commands,
 * applies each one to a copy of the state, scores the result with
 * `evaluate`, and takes the best one if it beats ending the turn.
 *
 * Known limits of this version: no Objective Cards or diplomacy beyond Envoys
 * and the Crusade; it judges one action at a time.
 */
import type { GameState, PlayerId, TerritoryId } from "../engine/types";
import { applyCommand, getMarchDestinations, getSailDestinations, type Command } from "../engine/commands";
import { LONGBOAT_WARRIOR_CAPACITY } from "../systems/longboats/longboats";
import { cardType, type BonusCardKind } from "../data/cards/bonusCards";
import { getRemainingRecruitmentCapacity } from "../systems/settlements/recruitment";
import { ENVOYS_SILVER_COST, hasChristianContact, mustChooseReligion } from "../systems/endgame/christianisation";
import { crusadeBlockers, warriorsOnMap } from "../systems/endgame/crusade";
import { VP } from "../systems/scoring/scoring";
import { battleOdds } from "./battleOdds";
import { expeditionCost } from "../systems/endgame/ragnarok";
import { enemyReach, evaluate, futureFactor, WEIGHTS } from "./evaluate";
import { getStore } from "../systems/resources/stores";
import { gather } from "../systems/resources/gathering";
import { marketTerms, plentifulTrades } from "../systems/resources/market";

/** Minimum gain over ending the turn before the bot spends an action. */
const ACTION_THRESHOLD = 0.05;
/** The bot keeps attacking while its chance of winning from here is at least this. */
const PRESS_ON = 0.3;
/** It starts an attack only when the expected value is positive and the chance at least this. */
const ATTACK_MIN_CHANCE = 0.45;

const fixedDice = () => 0.5;

function cardsOf(state: GameState, playerId: PlayerId, ...kinds: BonusCardKind[]): string[] {
  const hand = state.players.find((p) => p.id === playerId)?.actionCardIds ?? [];
  return kinds.flatMap((kind) => {
    const id = hand.find((c) => cardType(c)?.kind === kind);
    return id ? [id] : [];
  });
}

/** The player who must act next and the command a computer player would give, or null if a human must act. */
export function nextComputerCommand(state: GameState, isComputer: (id: PlayerId) => boolean): Command | null {
  if (state.gameOver) return null;

  // 1. Crusade side choices right after a declaration (any clan, in order).
  const pendingSide = state.crusade?.pendingSideChoices.find((id) => isComputer(id));
  if (pendingSide) return chooseSide(state, pendingSide);
  if (state.crusade?.pendingSideChoices.length) return null;

  // 2. A computer defender plays its defence cards before the attacker rolls.
  const battle = state.pendingBattle;
  if (battle && battle.stage === "fighting" && isComputer(battle.defenderId)) {
    if (!battle.defenderShieldWall) {
      const [card] = cardsOf(state, battle.defenderId, "shield-wall");
      if (card) return { type: "defend", playerId: battle.defenderId, cardId: card };
    }
    if (battle.rounds.length === 0 && !battle.ambush) {
      const [card] = cardsOf(state, battle.defenderId, "ambush");
      if (card) return { type: "defend", playerId: battle.defenderId, cardId: card };
    }
  }

  const active = state.players[state.activePlayerIndex];
  if (!active || !isComputer(active.id)) return null;
  return chooseTurnCommand(state, active.id);
}

function chooseSide(state: GameState, playerId: PlayerId): Command {
  const player = state.players.find((p) => p.id === playerId)!;
  if (player.religionChosen && player.religion === "christian") return { type: "crusadeSide", playerId, side: "crusader" };
  if (warriorsOnMap(state, playerId) >= 5) return { type: "crusadeSide", playerId, side: "opposer" };
  return { type: "crusadeSide", playerId, side: "neutral" };
}

function chooseReligion(state: GameState, playerId: PlayerId): Command {
  const developed = state.settlements.some((s) => s.ownerId === playerId && (s.level === "trading-post" || s.level === "town"));
  const strong = warriorsOnMap(state, playerId) >= 8;
  return { type: "chooseReligion", playerId, religion: developed || strong || state.christianisation?.triggeredBy === playerId ? "christian" : "pagan" };
}

function battleCommand(state: GameState, playerId: PlayerId): Command {
  const battle = state.pendingBattle!;
  if (battle.stage === "settlement-event") {
    const [plunder] = battle.plunder ? [] : cardsOf(state, playerId, "plunder");
    return { type: "resolveSettlementEvent", playerId, ...(plunder ? { cardId: plunder } : {}) };
  }
  const attackers = state.armies.find((a) => a.id === battle.attackingArmyId)?.warriorCount ?? 0;
  const defenders = battle.defendingArmyId ? state.armies.find((a) => a.id === battle.defendingArmyId)?.warriorCount ?? 0 : 0;
  const settlement = battle.settlementId ? state.settlements.find((s) => s.id === battle.settlementId) : undefined;
  const odds = battleOdds(attackers, defenders, settlement?.level, { settlementBonusReduction: battle.siegeEngineers ? 1 : 0 });
  if (odds.pWin < PRESS_ON && battle.rounds.length > 0) return { type: "withdraw", playerId };

  let cardId: string | undefined;
  if (settlement && !battle.siegeEngineers && settlement.level !== "outpost") [cardId] = cardsOf(state, playerId, "siege-engineers");
  if (!cardId && settlement && !battle.plunder) [cardId] = cardsOf(state, playerId, "plunder");
  if (!cardId) [cardId] = cardsOf(state, playerId, "battle-fury");
  if (!cardId && attackers >= 3) [cardId] = cardsOf(state, playerId, "berserkers");
  return { type: "battleRound", playerId, ...(cardId ? { cardId } : {}) };
}

/** Commands worth considering this action, with Bonus Card variants. */
function candidates(state: GameState, playerId: PlayerId): Command[] {
  const list: Command[] = [];
  const withCards = (command: Command, ...kinds: BonusCardKind[]) => {
    list.push(command);
    for (const cardId of cardsOf(state, playerId, ...kinds)) list.push({ ...command, cardId } as Command);
  };

  if (!state.gatheredThisTurn) {
    // D-070: consider gathering with and without selling goods at the market.
    const afterGather = getStore(gather(state, playerId).state, playerId);
    const sales = [plentifulTrades(afterGather, marketTerms(false), 1), plentifulTrades(afterGather, marketTerms(false))];
    for (const market of [[], ...sales.filter((t) => t.length)]) {
      withCards({ type: "gather", playerId, ...(market.length ? { market } : {}) }, "hidden-hoard", "bountiful-harvest");
    }
    const [marketDay] = cardsOf(state, playerId, "market-day");
    const daySale = plentifulTrades(afterGather, marketTerms(true));
    if (marketDay && daySale.length) list.push({ type: "gather", playerId, cardId: marketDay, market: daySale });
  }

  const mySettlements = state.settlements.filter((s) => s.ownerId === playerId);
  for (const s of mySettlements) {
    const capacity = getRemainingRecruitmentCapacity(state, s.id);
    if (capacity > 0) withCards({ type: "recruit", playerId, settlementId: s.id, count: capacity }, "mercenaries");
    if (capacity > 1) list.push({ type: "recruit", playerId, settlementId: s.id, count: 1 });
    const [callToArms] = cardsOf(state, playerId, "call-to-arms");
    if (callToArms) list.push({ type: "recruit", playerId, settlementId: s.id, count: capacity + 1, cardId: callToArms });
    withCards({ type: "upgradeSettlement", playerId, settlementId: s.id }, "master-builders");
  }

  const myLandArmies = state.armies.filter((a) => a.ownerId === playerId && !a.longboatId);
  for (const army of myLandArmies) {
    const t = state.territories.find((x) => x.id === army.territoryId);
    if (t?.ownerId === playerId && !state.settlements.some((s) => s.territoryId === t.id)) {
      withCards({ type: "buildOutpost", playerId, territoryId: t.id }, "master-builders");
    }
    if (t?.ownerId === playerId && t.portSite && !state.ports.some((p) => p.territoryId === t.id)) {
      withCards({ type: "buildPort", playerId, territoryId: t.id }, "harbour-masons");
    }
  }

  if (!state.christianisation && hasChristianContact(state, playerId)) {
    if (getStore(state, playerId).silver >= ENVOYS_SILVER_COST) withCards({ type: "sendEnvoys", playerId }, "envoy-train");
  }

  if (crusadeBlockers(state, playerId).length === 0 && warriorsOnMap(state, playerId) >= 8) {
    const others = state.players.filter((p) => p.id !== playerId && !p.eliminated);
    const supporter = others.find((p) => p.religion === "christian" && p.religionChosen) ?? others[0];
    if (supporter) list.push({ type: "declareCrusade", playerId, supporterId: supporter.id });
  }
  return list;
}

/**
 * Sea options: build a longboat at a port, and sail (coastal or one ocean
 * crossing) with some or all of the warriors at the boat, landing at the
 * destination to claim it or attack. Land that is only reachable by sea
 * (islands, the British Isles from Scandinavia) is claimed this way.
 */
function seaOptions(state: GameState, playerId: PlayerId): Command[] {
  const list: Command[] = [];
  const [shipwrights] = cardsOf(state, playerId, "shipwrights");
  for (const port of state.ports.filter((p) => p.ownerId === playerId)) {
    if (state.longboats.some((b) => b.homePortId === port.id || b.portId === port.id)) continue;
    list.push({ type: "buildLongboat", playerId, portId: port.id });
    if (shipwrights) list.push({ type: "buildLongboat", playerId, portId: port.id, cardId: shipwrights });
  }
  const worthLanding = (id: TerritoryId) => state.territories.find((t) => t.id === id)?.ownerId !== playerId;
  for (const boat of state.longboats.filter((b) => b.ownerId === playerId && b.location !== "at-sea")) {
    const crew = state.armies.find((a) => a.longboatId === boat.id);
    const { coastal, ocean } = getSailDestinations(state, boat.id);
    const destinations: Array<{ id: TerritoryId; type: "sail" | "oceanVoyage" }> = [
      ...[...coastal.keys()].filter(worthLanding).map((id) => ({ id, type: "sail" as const })),
      ...[...ocean].filter((id) => !coastal.has(id) && worthLanding(id)).map((id) => ({ id, type: "oceanVoyage" as const })),
    ];
    // Launch points: coasts with an open-ocean crossing, to reach the islands and the west next action.
    const launchPoints = [...coastal.keys()].filter((id) =>
      state.territories.find((t) => t.id === id)?.connections.some((c) => c.type === "open-ocean"),
    );
    if (crew) {
      if (worthLanding(boat.territoryId)) list.push({ type: "land", playerId, longboatId: boat.id });
      for (const d of destinations) list.push({ type: d.type, playerId, longboatId: boat.id, destinationId: d.id, land: true });
      for (const id of launchPoints) list.push({ type: "sail", playerId, longboatId: boat.id, destinationId: id, land: false });
      for (const id of ocean) if (!coastal.has(id)) list.push({ type: "oceanVoyage", playerId, longboatId: boat.id, destinationId: id, land: false });
      continue;
    }
    const ashore = state.armies.filter((a) => a.ownerId === playerId && a.territoryId === boat.territoryId && !a.longboatId);
    for (const army of ashore) {
      const sizes = [...new Set([Math.min(army.warriorCount, LONGBOAT_WARRIOR_CAPACITY), 1, Math.min(2, army.warriorCount)])];
      for (const size of sizes) {
        for (const d of destinations) {
          list.push({ type: d.type, playerId, longboatId: boat.id, destinationId: d.id, embarkArmyId: army.id, embarkWarriors: size, land: true });
        }
        for (const id of launchPoints) {
          list.push({ type: "sail", playerId, longboatId: boat.id, destinationId: id, embarkArmyId: army.id, embarkWarriors: size, land: false });
        }
      }
    }
  }
  return list;
}

/** March options are scored separately because attacks start a battle. */
function marchOptions(state: GameState, playerId: PlayerId): Array<{ command: Command; target: TerritoryId }> {
  const options: Array<{ command: Command; target: TerritoryId }> = [];
  const [forced] = cardsOf(state, playerId, "forced-march");
  const [supply] = cardsOf(state, playerId, "supply-train");
  for (const army of state.armies.filter((a) => a.ownerId === playerId && !a.longboatId)) {
    const routes = getMarchDestinations(state, army.id, forced ? 4 : 3);
    // Send the whole army, or split it: one warrior to claim land, or all but one to keep a guard (§6).
    const sizes = [...new Set([army.warriorCount, 1, army.warriorCount - 1].filter((n) => n >= 1 && n <= army.warriorCount))];
    for (const [target, route] of routes) for (const size of sizes) {
      const command: Command = { type: "march", playerId, armyId: army.id, route, ...(size < army.warriorCount ? { warriors: size } : {}) };
      const needsForced = route.length - 1 > 3;
      if (needsForced) options.push({ command: { ...command, cardId: forced } as Command, target });
      else {
        options.push({ command, target });
        if (supply && army.warriorCount >= 3) options.push({ command: { ...command, cardId: supply } as Command, target });
      }
    }
  }
  return options;
}

function scoreAttack(after: GameState, playerId: PlayerId): number {
  const battle = after.pendingBattle!;
  const attackers = after.armies.find((a) => a.id === battle.attackingArmyId)?.warriorCount ?? 0;
  const defenders = battle.defendingArmyId ? after.armies.find((a) => a.id === battle.defendingArmyId)?.warriorCount ?? 0 : 0;
  const settlement = battle.settlementId ? after.settlements.find((s) => s.id === battle.settlementId) : undefined;
  const hasSiege = cardsOf(after, playerId, "siege-engineers").length > 0 && settlement && settlement.level !== "outpost";
  const odds = battleOdds(attackers, defenders, settlement?.level, { settlementBonusReduction: hasSiege ? 1 : 0 });
  if (odds.pWin < ATTACK_MIN_CHANCE) return -Infinity;

  const f = futureFactor(after);
  const enemy = battle.defenderId;
  const gain =
    VP.perTerritory +
    (settlement ? VP.settlement[settlement.level] + VP.perSettlementCaptured + 1 : 0) +
    // Taking from a rival also lowers the rival's score.
    (VP.perTerritory + (settlement ? VP.settlement[settlement.level] : 0)) * WEIGHTS.rivalShare * (enemy ? 1 : 0);
  const winLoss = Math.min(attackers - 1, odds.attackerLosses) * WEIGHTS.warrior * f;
  const loseLoss = attackers * WEIGHTS.warrior * f;
  const provisionsPaid = expeditionCost(after, attackers) * WEIGHTS.provisions * f;
  return odds.pWin * (gain - winLoss) - (1 - odds.pWin) * loseLoss - provisionsPaid;
}

export function chooseTurnCommand(state: GameState, playerId: PlayerId): Command {
  if (state.pendingActionCardSelection?.playerId === playerId) {
    const hand = state.players.find((p) => p.id === playerId)!.actionCardIds;
    return { type: "discardCards", playerId, cardIds: hand.slice(0, state.pendingActionCardSelection.discardCount) };
  }
  if (mustChooseReligion(state, playerId)) return chooseReligion(state, playerId);
  if (state.pendingBattle) return battleCommand(state, playerId);
  if (state.remainingActions <= 0) return { type: "endTurn", playerId };

  const reach = enemyReach(state, playerId);
  const base = evaluate(state, playerId, reach);
  let best: { command: Command; value: number } = { command: { type: "endTurn", playerId }, value: base + ACTION_THRESHOLD };

  const consider = (command: Command) => {
    const result = applyCommand(state, command, fixedDice);
    if (!result.ok) return;
    // A Crusade's two extra rounds are only worth it to a strong clan; the evaluation alone does not see that.
    const bonus = command.type === "declareCrusade" ? 1.5 : 0;
    const value = evaluate(result.state, playerId) + bonus;
    if (value > best.value) best = { command, value };
  };
  for (const command of candidates(state, playerId)) consider(command);

  const moves: Command[] = [...marchOptions(state, playerId).map((o) => o.command), ...seaOptions(state, playerId)];
  for (const command of moves) {
    const result = applyCommand(state, command, fixedDice);
    if (!result.ok) continue;
    if (result.state.pendingBattle) {
      const value = base + scoreAttack(result.state, playerId);
      if (value > best.value) best = { command, value };
    } else {
      const value = evaluate(result.state, playerId);
      if (value > best.value) best = { command, value };
    }
  }

  return best.command;
}
