// Balance analysis (theoretical): Monte Carlo battles with Bonus Card effects. Run: npx vite-node scripts/battleSim.ts
import { resolveCombatRound, attackerDiceCount, type CombatModifiers } from "../src/systems/combat/combat";
import type { SettlementLevel } from "../src/engine/types";

let seed = 12345;
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x80000000; };
const d6 = () => 1 + Math.floor(rnd() * 6);
const roll = (n: number) => Array.from({ length: n }, d6);

type Atk = "none" | "fury1" | "berserk1" | "siege" | "siege+fury2" | "fury1+fury2";
type Def = "none" | "shield1" | "ambush1" | "shield1+ambush1";

function battle(A: number, D: number, level: SettlementLevel | undefined, atk: Atk, def: Def) {
  let a = A, d = D, r = 0;
  const siege = atk.startsWith("siege") && level;
  while (true) {
    r += 1;
    const m: CombatModifiers = {};
    if ((atk === "fury1" || atk === "fury1+fury2") && r === 1) m.attackerBonus = 1;
    if ((atk === "siege+fury2" || atk === "fury1+fury2") && r === 2) m.attackerBonus = 1;
    if (atk === "berserk1" && r === 1) m.attackerDiceDelta = 1;
    if (def.includes("ambush1") && r === 1) m.attackerDiceDelta = (m.attackerDiceDelta ?? 0) - 1;
    if (def.includes("shield1") && r === 1) m.defenderBonus = 1;
    if (siege) m.settlementBonusReduction = 1;
    const res = resolveCombatRound({
      attackerWarriors: a, defenderWarriors: d,
      attackerRolls: roll(attackerDiceCount(a, m)), defenderRolls: roll(Math.min(d, 2)),
      settlementLevel: level, settlementRoll: level ? d6() : undefined, modifiers: m,
    });
    a -= res.attackerCasualties; d -= res.defenderCasualties;
    if (res.attackerWins) return { win: true, lost: A - a };
    if (a === 0) return { win: false, lost: A };
    if (!level && d === 0) return { win: true, lost: A - a };
    if (r > 200) return { win: false, lost: A - a };
  }
}

const N = 40000;
function stat(A: number, D: number, level: SettlementLevel | undefined, atk: Atk, def: Def) {
  let w = 0, lost = 0;
  for (let i = 0; i < N; i++) { const b = battle(A, D, level, atk, def); if (b.win) w++; lost += b.lost; }
  return { p: Math.round((w / N) * 100), lost: +(lost / N).toFixed(1) };
}

const levels: [string, SettlementLevel | undefined][] = [["no settlement", undefined], ["outpost/village (+1)", "village"], ["trading post (+2)", "trading-post"], ["town (+3)", "town"]];
const atks: Atk[] = ["none", "fury1", "berserk1", "siege", "fury1+fury2", "siege+fury2"];
const defs: Def[] = ["none", "shield1", "ambush1", "shield1+ambush1"];
const out: string[] = [];
out.push("## A. Attacker card effect (defender plays nothing): capture % / avg attacker losses");
for (const [A, D] of [[3, 0], [3, 2], [4, 2], [6, 2], [6, 3], [8, 3]]) {
  for (const [ln, lv] of levels) {
    if (!lv && D === 0) continue;
    out.push(`${A}v${D} ${ln}: ` + atks.filter((x) => lv || !x.startsWith("siege")).map((x) => { const s = stat(A, D, lv, x, "none"); return `${x} ${s.p}%/${s.lost}`; }).join(" | "));
  }
}
out.push("\n## B. Defender cards vs plain attack: capture % / avg attacker losses");
for (const [A, D] of [[3, 2], [4, 2], [6, 2], [6, 3]]) {
  for (const [ln, lv] of levels) out.push(`${A}v${D} ${ln}: ` + defs.map((x) => { const s = stat(A, D, lv, "none", x); return `${x} ${s.p}%/${s.lost}`; }).join(" | "));
}
console.log(out.join("\n"));
