// Simulates full games between computer players and prints one JSON line of results.
// Run: npx vite-node scripts/simulate.ts <games> <clans> <seed> [rich]  |  python3 scripts/summarize.py
// "rich" starts every clan with 20 of each resource (developer test mode).
import { hasChristianContact, isChristianTerritory, missingPrerequisites } from "../src/systems/endgame/christianisation";
import { createNewGame } from "../src/engine/setup";
import { applyCommand } from "../src/engine/commands";
import { nextComputerCommand } from "../src/ai/bot";
import { calculateScores, rankScores } from "../src/systems/scoring/scoring";
import type { GameState } from "../src/engine/types";

const games = Number(process.argv[2] ?? 10);
const players = Number(process.argv[3] ?? 4);
const seed0 = Number(process.argv[4] ?? 1);

/** mulberry32 with a scrambled seed: neighbouring seeds give unrelated games. */
function rng(seed: number) {
  let s = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const names = ["Ragnar", "Astrid", "Bjorn", "Sigrid", "Ivar"].slice(0, players);
const out: any[] = [];
for (let g = 0; g < games; g += 1) {
  const random = rng(seed0 * 1000 + g);
  // Optional 7th argument: a comma-separated start pool to test (balance tests only).
  const startPool = process.argv[7] ? process.argv[7].split(",") : undefined;
  let state: GameState = createNewGame(names, random, { developerTestMode: process.argv[5] === "rich", startPool });
  // Balance experiment: "A<n>" gives each main settlement +n Provisions per round.
  // (Options B and C of OPEN-039 became rules D-064 and D-063 on 1 Dec 2026.)
  const spec = process.argv[6] ?? "";
  const a = /A(\d+)/.exec(spec);
  // Silver experiments: "T" = trade towns gather Silver; "V10" = Silver scores 1 VP per 10.
  if (spec) state = { ...state, balanceVariant: { mainSettlementProvisions: a ? Number(a[1]) : 0, silverPerVp: /V(\d+)/.exec(spec) ? Number(/V(\d+)/.exec(spec)![1]) : undefined, influencePerClan: /I(\d)/.exec(spec) ? Number(/I(\d)/.exec(spec)![1]) : undefined, envoysAnywhere: spec.includes("E"), outpostInfluence: spec.includes("O") } };
  if (spec.includes("T")) {
    const TRADE_TOWNS = ["jutland", "svealand", "gotland", "frisia", "yorkshire", "southern-ireland", "staraya-ladoga", "kyiv"];
    state = { ...state, territories: state.territories.map((t) => (TRADE_TOWNS.includes(t.id) ? { ...t, secondaryResource: "silver" as const } : t)) };
  }
  const counts: Record<string, number> = {};
  let steps = 0;
  let stalled = "";
  const t0 = Date.now();
  // Per-round snapshots and milestones for the playtest report.
  const timeline: Record<number, { vp: number[]; territories: number[]; warriors: number[]; ragnarok: number; influence: number }> = {};
  const unlockRound: Record<string, number> = {};
  let captures = 0;
  let cardsPlayed = 0;
  let envoys = 0;
  let contactTurns = 0;
  let contactSilverTurns = 0;
  let christianSettlementTurns = 0;
  let lastRound = state.round;
  const snapshot = (s: GameState) => {
    const sc = calculateScores(s);
    timeline[s.round] = {
      vp: s.players.map((p) => sc.find((x) => x.playerId === p.id)!.total),
      territories: s.players.map((p) => s.territories.filter((t) => t.ownerId === p.id).length),
      warriors: s.players.map((p) => s.armies.filter((a) => a.ownerId === p.id).reduce((n, a) => n + a.warriorCount, 0)),
      ragnarok: s.ragnarok ?? 0,
      influence: s.christianInfluence ?? 0,
    };
  };
  snapshot(state);
  const starts = state.players.map((p) => state.settlements.find((x) => x.ownerId === p.id && x.isMainSettlement)!.territoryId);
  while (!state.gameOver && steps < 6000) {
    const command = nextComputerCommand(state, () => true);
    if (command?.type === "endTurn") {
      const pid = state.players[state.activePlayerIndex].id;
      if (hasChristianContact(state, pid)) { contactTurns += 1; if ((state.stores[pid]?.silver ?? 0) >= 3) contactSilverTurns += 1; }
      if (state.settlements.some((x) => x.ownerId === pid && x.level !== "outpost" && isChristianTerritory(state, x.territoryId))) christianSettlementTurns += 1;
    }
    if (!command) { stalled = "no command"; break; }
    const result = applyCommand(state, command, random);
    if (!result.ok) {
      // Fall back to ending the turn so a bad choice cannot loop forever.
      const fallback = applyCommand(state, { type: "endTurn", playerId: state.players[state.activePlayerIndex].id }, random);
      counts["rejected:" + command.type] = (counts["rejected:" + command.type] ?? 0) + 1;
      if (!fallback.ok) { stalled = `${command.type}: ${result.reason} / endTurn: ${fallback.reason}`; break; }
      state = fallback.state;
    } else {
      const before = state;
      state = result.state;
      captures += before.settlements.filter((b) => { const a = state.settlements.find((x) => x.id === b.id); return a && a.ownerId !== b.ownerId; }).length;
      if ("cardId" in command && command.cardId) cardsPlayed += 1;
      if (command.type === "sendEnvoys") envoys += 1;
      for (const p of state.players) if (p.fourActionsUnlocked && !unlockRound[p.id]) unlockRound[p.id] = state.round;
      if (state.round !== lastRound) { snapshot(state); lastRound = state.round; }
    }
    counts[command.type] = (counts[command.type] ?? 0) + 1;
    steps += 1;
  }
  const scores = calculateScores(state);
  const { ranked, winnerIds } = rankScores(scores);
  console.error(`game ${g} ${Date.now() - t0}ms steps ${steps} ${stalled}`);
  out.push({
    game: g,
    ms: Date.now() - t0,
    reason: state.gameOver?.reason ?? `unfinished (${stalled || "step cap"})`,
    round: state.round,
    ragnarok: state.ragnarok ?? 0,
    influence: state.christianInfluence ?? 0,
    christianisedRound: state.christianisation?.triggerRound ?? null,
    crusade: Boolean(state.crusade),
    eliminated: state.players.filter((p) => p.eliminated).length,
    unlocked: state.players.filter((p) => p.fourActionsUnlocked).length,
    winnerSeat: winnerIds.map((id) => state.players.findIndex((p) => p.id === id)),
    scores: ranked.map((s) => s.total),
    territories: state.players.map((p) => state.territories.filter((t) => t.ownerId === p.id).length),
    settlements: state.players.map((p) => state.settlements.filter((s) => s.ownerId === p.id).map((s) => s.level[0]).join("")),
    warriors: state.players.map((p) => state.armies.filter((a) => a.ownerId === p.id).reduce((n, a) => n + a.warriorCount, 0)),
    counts,
    captures,
    cardsPlayed,
    envoys,
    contactTurns,
    missing: state.players.map((p) => missingPrerequisites(state, p.id)),
    contactSilverTurns,
    christianSettlementTurns,
    unlockRounds: Object.values(unlockRound),
    timeline,
    starts,
    // Share of each region's territories owned by any clan at the end.
    regionCoverage: Object.fromEntries(state.regions.map((r) => [r.id, r.territoryIds.filter((id) => state.territories.find((t) => t.id === id)?.ownerId && state.territories.find((t) => t.id === id)?.ownerId !== "neutral").length / r.territoryIds.length])),
    silverEnd: state.players.map((p) => state.stores[p.id]?.silver ?? 0),
    recruits: counts["recruit"] ?? 0,
    upgrades: counts["upgradeSettlement"] ?? 0,
    longboats: counts["buildLongboat"] ?? 0,
    discoveriesFound: (state.discoveriesClaimed ?? []).length,
    finalVp: state.players.map((p) => scores.find((x) => x.playerId === p.id)!.total),
  });
}
console.log(JSON.stringify(out));
