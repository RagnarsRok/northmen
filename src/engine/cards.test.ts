import { describe, expect, it } from "vitest";
import { createNewGame } from "./setup";
import { applyCommand, type Command } from "./commands";
import type { GameState } from "./types";
import { BONUS_CARD_TYPES, createBonusCardDeck } from "../data/cards/bonusCards";

const FULL = { timber: 10, iron: 10, provisions: 10, fish: 10, silver: 10 };

/**
 * The active clan ("me") holds the given territories with a main Village at
 * the first one; every other clan keeps a settlement and warriors far away
 * in Kievan Rus so nobody is eliminated by accident.
 */
function world(mine: string[], opts: { armyAt?: string; warriors?: number } = {}) {
  const base = createNewGame(["Ragnar", "Astrid", "Bjorn"], () => 0.5);
  const me = base.players[base.activePlayerIndex].id;
  const others = base.players.filter((p) => p.id !== me).map((p) => p.id);
  const far = ["kyiv", "pereiaslav"];
  const state: GameState = {
    ...base,
    territories: base.territories.map((t) => ({
      ...t,
      ownerId: mine.includes(t.id) ? me : far.includes(t.id) ? others[far.indexOf(t.id)] : undefined,
    })),
    settlements: [
      { id: "main", ownerId: me, territoryId: mine[0], level: "village", isMainSettlement: true },
      ...others.map((id, i) => ({ id: `far-${i}`, ownerId: id, territoryId: far[i], level: "village" as const, isMainSettlement: true })),
    ],
    armies: [
      { id: "army", ownerId: me, territoryId: opts.armyAt ?? mine[0], warriorCount: opts.warriors ?? 3 },
      ...others.map((id, i) => ({ id: `far-army-${i}`, ownerId: id, territoryId: far[i], warriorCount: 3 })),
    ],
    ports: [],
    longboats: [],
    stores: { ...base.stores, [me]: { ...FULL } },
    remainingActions: 4,
  };
  return { state, me, others };
}

const give = (state: GameState, playerId: string, ...cardIds: string[]): GameState => ({
  ...state,
  players: state.players.map((p) => (p.id === playerId ? { ...p, actionCardIds: [...p.actionCardIds, ...cardIds] } : p)),
});

const store = (state: GameState, playerId: string, _regionId?: string) => state.stores[playerId];
const run = (state: GameState, command: Command, random?: () => number) => applyCommand(state, command, random);
const dice = (...values: number[]) => {
  let i = 0;
  return () => values[Math.min(i++, values.length - 1)];
};
const HIGH = 0.99;
const LOW = 0;

describe("Bonus Card deck (D-055)", () => {
  it("has 19 card types and 47 cards with unique ids", () => {
    const deck = createBonusCardDeck();
    expect(BONUS_CARD_TYPES).toHaveLength(19);
    expect(deck).toHaveLength(47);
    expect(new Set(deck.map((c) => c.id)).size).toBe(47);
  });

  it("is shuffled into every new game, and a clan draws one card at the end of its turn", () => {
    const state = createNewGame(["A", "B", "C"]);
    expect(state.actionDeck).toHaveLength(47);
    const me = state.players[state.activePlayerIndex].id;
    const after = run(state, { type: "endTurn", playerId: me }).state;
    expect(after.players.find((p) => p.id === me)!.actionCardIds).toHaveLength(1);
    expect(after.actionDeck).toHaveLength(46);
  });
});

describe("Playing Bonus Cards (§9)", () => {
  it("refuses a card that is not in hand, or that does not fit the action", () => {
    const { state, me } = world(["jutland"]);
    expect(run(state, { type: "gather", playerId: me, cardId: "B16-1" }).ok).toBe(false);
    const withCard = give(state, me, "B01-1");
    const wrong = run(withCard, { type: "gather", playerId: me, cardId: "B01-1" });
    expect(wrong.ok).toBe(false);
    expect(wrong.ok ? "" : wrong.reason).toMatch(/cannot be played with this action/);
  });

  it("discards a played card to the public discard pile and notes it in the chronicle", () => {
    const { state, me } = world(["jutland"]);
    const result = run(give(state, me, "B16-1"), { type: "gather", playerId: me, cardId: "B16-1" });
    expect(result.ok).toBe(true);
    expect(result.state.players.find((p) => p.id === me)!.actionCardIds).not.toContain("B16-1");
    expect(result.state.actionDiscard.map((c) => c.id)).toContain("B16-1");
    expect(result.state.history!.at(-1)!.summary).toMatch(/\[Hidden Hoard\]/);
  });

  it("keeps the card if the action is refused", () => {
    const { state, me } = world(["jutland"]);
    const s = give({ ...state, remainingActions: 0 }, me, "B16-1");
    const result = run(s, { type: "gather", playerId: me, cardId: "B16-1" });
    expect(result.ok).toBe(false);
    expect(s.players.find((p) => p.id === me)!.actionCardIds).toContain("B16-1");
  });
});

describe("Movement cards", () => {
  const route = ["finnmark", "troms", "nordland", "trondelag", "more"];

  it("B01 Forced March: 4 territories instead of 3", () => {
    const { state, me } = world(["finnmark"]);
    expect(run(state, { type: "march", playerId: me, armyId: "army", route }).ok).toBe(false);
    const result = run(give(state, me, "B01-1"), { type: "march", playerId: me, armyId: "army", route, cardId: "B01-1" });
    expect(result.ok).toBe(true);
    expect(result.state.armies.find((a) => a.id === "army")!.territoryId).toBe("more");
  });

  it("B02 Supply Train: the march costs no Provisions", () => {
    const { state, me } = world(["finnmark"]);
    const result = run(give(state, me, "B02-1"), { type: "march", playerId: me, armyId: "army", route: ["finnmark", "troms"], cardId: "B02-1" });
    expect(store(result.state, me, "northern-central-norway").provisions).toBe(10);
  });

  it("B03 Fair Winds: up to 7 coastal links", () => {
    const { state, me } = world(["rogaland"]);
    const harbour: GameState = {
      ...state,
      ports: [{ id: "p", ownerId: me, territoryId: "rogaland" }],
      longboats: [{ id: "boat", ownerId: me, territoryId: "rogaland", location: "at-port", portId: "p", homePortId: "p" }],
    };
    // Rogaland → Troms is 6 coastal links.
    expect(run(harbour, { type: "sail", playerId: me, longboatId: "boat", destinationId: "troms" }).ok).toBe(false);
    const result = run(give(harbour, me, "B03-1"), { type: "sail", playerId: me, longboatId: "boat", destinationId: "troms", cardId: "B03-1" });
    expect(result.ok).toBe(true);
    expect(result.state.longboats[0].territoryId).toBe("troms");
  });
});

describe("Building, recruitment and economy cards", () => {
  it("B09 Master Builders: upgrade costs 1 less of each resource", () => {
    const { state, me } = world(["jutland"]);
    const plain = run(state, { type: "upgradeSettlement", playerId: me, settlementId: "main" }).state;
    const carded = run(give(state, me, "B09-1"), { type: "upgradeSettlement", playerId: me, settlementId: "main", cardId: "B09-1" }).state;
    const spent = (s: GameState) => 10 - store(s, me, "denmark-skane").timber;
    expect(spent(carded)).toBe(Math.max(0, spent(plain) - 1));
  });

  it("B10 Shipwrights: a longboat costs 1 less Timber and 1 less Silver", () => {
    const { state, me } = world(["jutland"]);
    const s = give({ ...state, ports: [{ id: "p", ownerId: me, territoryId: "jutland" }] }, me, "B10-1");
    const result = run(s, { type: "buildLongboat", playerId: me, portId: "p", cardId: "B10-1" });
    expect(store(result.state, me, "denmark-skane")).toMatchObject({ timber: 8, silver: 9 });
  });

  it("B11 Harbour Masons: no rival surcharge and 1 less Timber", () => {
    const { state, me, others } = world(["jutland"]);
    const rival: GameState = { ...state, settlements: [...state.settlements, { id: "r", ownerId: others[0], territoryId: "skane", level: "outpost", isMainSettlement: false }] };
    const result = run(give(rival, me, "B11-1"), { type: "buildPort", playerId: me, territoryId: "jutland", cardId: "B11-1" });
    expect(result.ok).toBe(true);
    expect(store(result.state, me, "denmark-skane")).toMatchObject({ timber: 9, silver: 10 });
  });

  it("B12 Call to Arms: one warrior beyond capacity", () => {
    const { state, me } = world(["jutland"]);
    // A Village recruits 1 per turn (placeholder); 2 needs the card.
    expect(run(state, { type: "recruit", playerId: me, settlementId: "main", count: 2 }).ok).toBe(false);
    const result = run(give(state, me, "B12-1"), { type: "recruit", playerId: me, settlementId: "main", count: 2, cardId: "B12-1" });
    expect(result.ok).toBe(true);
    expect(result.state.armies.find((a) => a.id === "army")!.warriorCount).toBe(5);
  });

  it("B13 Mercenaries: 2 Silver per warrior, no Provisions", () => {
    const { state, me } = world(["jutland"]);
    const result = run(give(state, me, "B13-1"), { type: "recruit", playerId: me, settlementId: "main", count: 1, cardId: "B13-1" });
    expect(store(result.state, me, "denmark-skane")).toMatchObject({ provisions: 10, silver: 8 });
  });

  it("B14 Bountiful Harvest: +1 of each resource type gathered", () => {
    const { state, me } = world(["jutland"]);
    const plain = run(state, { type: "gather", playerId: me }).state;
    const carded = run(give(state, me, "B14-1"), { type: "gather", playerId: me, cardId: "B14-1" }).state;
    // Jutland's secondary resource is Timber.
    expect(store(plain, me, "denmark-skane").timber).toBe(11);
    expect(store(carded, me, "denmark-skane").timber).toBe(12);
  });

  it("B15 Market Day: the market trades at 1 : 1, up to 3 Silver (D-070)", () => {
    const { state, me } = world(["jutland"]);
    const result = run(give(state, me, "B15-1"), { type: "gather", playerId: me, cardId: "B15-1", market: ["fish", "fish", "iron"] });
    expect(result.ok).toBe(true);
    expect(store(result.state, me, "denmark-skane")).toMatchObject({ fish: 8, iron: 9, silver: 13 });
    const tooMany = applyCommand(give(state, me, "B15-1"), { type: "gather", playerId: me, cardId: "B15-1", market: ["fish", "fish", "fish", "fish"] });
    expect(tooMany.ok).toBe(false);
  });

  it("D-070 market: every Gather may sell 2 of any good for 1 Silver, up to 2 Silver", () => {
    const { state, me } = world(["jutland"]);
    const result = run(state, { type: "gather", playerId: me, market: ["timber", "provisions"] });
    // Jutland gathers 1 Timber first (10 + 1 − 2 = 9).
    expect(store(result.state, me, "denmark-skane")).toMatchObject({ timber: 9, provisions: 8, silver: 12 });
    expect(result.ok && result.summary).toContain("for 2 Silver");
    const plain = run(state, { type: "gather", playerId: me });
    expect(store(plain.state, me, "denmark-skane").silver).toBe(10);
  });

  it("D-070 market: rejects more than 2 Silver, Silver as a good, or goods the clan lacks", () => {
    const { state, me } = world(["jutland"]);
    expect(applyCommand(state, { type: "gather", playerId: me, market: ["fish", "fish", "fish"] }).ok).toBe(false);
    expect(applyCommand(state, { type: "gather", playerId: me, market: ["silver" as never] }).ok).toBe(false);
    const poor: GameState = { ...state, stores: { ...state.stores, [me]: { ...state.stores[me], iron: 3 } } };
    const result = applyCommand(poor, { type: "gather", playerId: me, market: ["iron", "iron"] });
    expect(result.ok).toBe(false);
    expect(!result.ok && result.reason).toContain("Not enough Iron");
    // A rejected trade leaves the Gather unused.
    expect(applyCommand(poor, { type: "gather", playerId: me, market: ["iron"] }).ok).toBe(true);
  });

  it("B16 Hidden Hoard: +2 Silver in the main settlement's region", () => {
    const { state, me } = world(["jutland"]);
    const result = run(give(state, me, "B16-1"), { type: "gather", playerId: me, cardId: "B16-1" });
    expect(store(result.state, me, "denmark-skane").silver).toBe(12);
  });

  it("B17 Envoy Train: Send Envoys adds 2 Christian influence instead of 1 (D-067)", () => {
    const { state, me } = world(["jutland", "frisia"]);
    // Frisia lies in Christian lands; an Outpost there gives contact.
    const withContact: GameState = { ...state, settlements: [...state.settlements, { id: "frisia", ownerId: me, territoryId: "frisia", level: "outpost", isMainSettlement: false }] };
    expect(run(withContact, { type: "sendEnvoys", playerId: me }).state.christianInfluence).toBe(1);
    const played = run(give(withContact, me, "B17-1"), { type: "sendEnvoys", playerId: me, cardId: "B17-1" });
    expect(played.ok).toBe(true);
    expect(played.state.christianInfluence).toBe(2);
    expect(createBonusCardDeck().filter((c) => c.id.startsWith("B17"))).toHaveLength(2);
  });
});

describe("Battle cards", () => {
  /** Me: 6 warriors in Møre. Enemy: Outpost and 2 warriors in Sogn, with 5 Silver there. */
  function battle() {
    const w = world(["more"], { warriors: 6 });
    const foe = w.others[0];
    const state: GameState = {
      ...w.state,
      territories: w.state.territories.map((t) => (t.id === "sogn" ? { ...t, ownerId: foe } : t)),
      settlements: [...w.state.settlements, { id: "enemy", ownerId: foe, territoryId: "sogn", level: "outpost", isMainSettlement: false }],
      armies: [...w.state.armies, { id: "guards", ownerId: foe, territoryId: "sogn", warriorCount: 2 }],
      stores: { ...w.state.stores, [foe]: { timber: 0, iron: 0, provisions: 0, fish: 0, silver: 5 } },
    };
    const started = run(state, { type: "march", playerId: w.me, armyId: "army", route: ["more", "sogn"] }).state;
    return { state: started, me: w.me, foe };
  }

  it("B05 Battle Fury: +1 to the attacker's highest die (a 5 beats a defending 5)", () => {
    const { state, me } = battle();
    // Attacker 5-1-1, defenders 5-1, settlement 1.
    const rolls = () => dice(0.7, LOW, LOW, 0.7, LOW, LOW);
    const plain = run(state, { type: "battleRound", playerId: me }, rolls());
    const fury = run(give(state, me, "B05-1"), { type: "battleRound", playerId: me, cardId: "B05-1" }, rolls());
    expect(plain.state.pendingBattle!.rounds[0].defenderLosses).toBe(0);
    expect(fury.state.pendingBattle!.rounds[0].defenderLosses).toBe(1);
  });

  it("B06 Berserkers: 4 attack dice this round", () => {
    const { state, me } = battle();
    const result = run(give(state, me, "B06-1"), { type: "battleRound", playerId: me, cardId: "B06-1" }, dice(LOW));
    expect(result.state.pendingBattle!.rounds[0].attackerRolls).toHaveLength(4);
  });

  it("B07 Siege Engineers: an Outpost's +1 defence bonus drops to 0 (D-056)", () => {
    const { state, me } = battle();
    const result = run(give(state, me, "B07-1"), { type: "battleRound", playerId: me, cardId: "B07-1" }, dice(LOW));
    const round = result.state.pendingBattle!.rounds[0];
    expect(round.settlementTotal).toBe(round.settlementRoll);
    expect(result.state.pendingBattle!.siegeEngineers).toBe(true);
  });

  it("B07 Siege Engineers: a Town defends at +2 instead of +3, for the whole battle (D-056)", () => {
    const { state, me } = battle();
    const town = {
      ...state,
      settlements: state.settlements.map((s) => (s.id === "enemy" ? { ...s, level: "town" as const } : s)),
      // A large army so the battle lasts two rounds even with low rolls.
      armies: state.armies.map((a) => (a.ownerId === me && a.territoryId === "sogn" ? { ...a, warriorCount: 12 } : a)),
    };
    const plain = run(town, { type: "battleRound", playerId: me }, dice(LOW));
    const plainRound = plain.state.pendingBattle!.rounds[0];
    expect(plainRound.settlementTotal).toBe(plainRound.settlementRoll! + 3);
    const first = run(give(town, me, "B07-1"), { type: "battleRound", playerId: me, cardId: "B07-1" }, dice(LOW));
    const r1 = first.state.pendingBattle!.rounds[0];
    expect(r1.settlementTotal).toBe(r1.settlementRoll! + 2);
    const second = run(first.state, { type: "battleRound", playerId: me }, dice(LOW));
    const r2 = second.state.pendingBattle!.rounds[1];
    expect(r2.settlementTotal).toBe(r2.settlementRoll! + 2);
  });

  it("B08 Plunder: capturing the Outpost takes up to 3 Silver from the defender", () => {
    const { state, me, foe } = battle();
    let s = run(give(state, me, "B08-1"), { type: "battleRound", playerId: me, cardId: "B08-1" }, dice(HIGH, HIGH, HIGH, LOW, LOW, LOW)).state;
    s = run(s, { type: "battleRound", playerId: me }, dice(HIGH, HIGH, HIGH, LOW)).state;
    expect(s.settlements.find((x) => x.id === "enemy")!.ownerId).toBe(me);
    // 10 + 3 (Plunder) + 1 (spoils for an Outpost, Silver first by default, D-065).
    expect(store(s, me).silver).toBe(14);
    expect(store(s, foe).silver).toBe(1);
  });

  it("B18 Shield Wall: the defender plays it during the attacker's turn; +1 for one round", () => {
    const { state, me, foe } = battle();
    const raised = run(give(state, foe, "B18-1"), { type: "defend", playerId: foe, cardId: "B18-1" });
    expect(raised.ok).toBe(true);
    expect(raised.state.pendingBattle!.defenderShieldWall).toBe(true);
    // Attacker 5-1-1 vs defenders 4(+1)-1: the 5 no longer wins.
    const round = run(raised.state, { type: "battleRound", playerId: me }, dice(0.7, LOW, LOW, 0.55, LOW, LOW));
    expect(round.state.pendingBattle!.rounds[0].defenderLosses).toBe(0);
    expect(round.state.pendingBattle!.defenderShieldWall).toBe(false);
  });

  it("B19 Ambush: the attacker rolls 1 fewer die in the first round only", () => {
    const { state, me, foe } = battle();
    const sprung = run(give(state, foe, "B19-1"), { type: "defend", playerId: foe, cardId: "B19-1" }).state;
    const r1 = run(sprung, { type: "battleRound", playerId: me }, dice(HIGH, HIGH, HIGH, HIGH, HIGH, HIGH)).state;
    expect(r1.pendingBattle!.rounds[0].attackerRolls).toHaveLength(2);
    // Round 2: the attacker wins its comparisons, so the battle goes on and its dice can be counted.
    const r2 = run(r1, { type: "battleRound", playerId: me }, dice(HIGH, HIGH, HIGH, LOW, LOW, LOW)).state;
    expect(r2.pendingBattle!.rounds[1].attackerRolls).toHaveLength(3);
    expect(run(give(r2, foe, "B19-2"), { type: "defend", playerId: foe, cardId: "B19-2" }).ok).toBe(false);
  });

  it("only the defending clan can play a defence card", () => {
    const { state, me } = battle();
    expect(run(give(state, me, "B18-1"), { type: "defend", playerId: me, cardId: "B18-1" }).ok).toBe(false);
  });
});
