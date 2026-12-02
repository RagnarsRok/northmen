// Simulates full games between computer players and prints one JSON line of results.
// Run: npx vite-node scripts/simulate.ts <games> <clans> <seed> [rich]  |  python3 scripts/summarize.py
// "rich" starts every clan with 20 of each resource (developer test mode).
import { createNewGame } from "../src/engine/setup";
import { applyCommand } from "../src/engine/commands";
import { nextComputerCommand } from "../src/ai/bot";
import { calculateScores, rankScores } from "../src/systems/scoring/scoring";
import type { GameState } from "../src/engine/types";

const games = Number(process.argv[2] ?? 10);
const players = Number(process.argv[3] ?? 4);
const seed0 = Number(process.argv[4] ?? 1);

function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

const names = ["Ragnar", "Astrid", "Bjorn", "Sigrid", "Ivar"].slice(0, players);
const out: any[] = [];
for (let g = 0; g < games; g += 1) {
  const random = rng(seed0 * 1000 + g);
  let state: GameState = createNewGame(names, random, { developerTestMode: process.argv[5] === "rich" });
  // Balance experiment: "A<n>" gives each main settlement +n Provisions per round.
  // (Options B and C of OPEN-039 became rules D-064 and D-063 on 1 Dec 2026.)
  const spec = process.argv[6] ?? "";
  const a = /A(\d+)/.exec(spec);
  if (spec) state = { ...state, balanceVariant: { mainSettlementProvisions: a ? Number(a[1]) : 0 } };
  const counts: Record<string, number> = {};
  let steps = 0;
  let stalled = "";
  const t0 = Date.now();
  while (!state.gameOver && steps < 6000) {
    const command = nextComputerCommand(state, () => true);
    if (!command) { stalled = "no command"; break; }
    const result = applyCommand(state, command, random);
    if (!result.ok) {
      // Fall back to ending the turn so a bad choice cannot loop forever.
      const fallback = applyCommand(state, { type: "endTurn", playerId: state.players[state.activePlayerIndex].id }, random);
      counts["rejected:" + command.type] = (counts["rejected:" + command.type] ?? 0) + 1;
      if (!fallback.ok) { stalled = `${command.type}: ${result.reason} / endTurn: ${fallback.reason}`; break; }
      state = fallback.state;
    } else state = result.state;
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
  });
}
console.log(JSON.stringify(out));
