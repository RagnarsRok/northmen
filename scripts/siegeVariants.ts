// Balance analysis (theoretical): Siege Engineers variants. Run: npx vite-node scripts/siegeVariants.ts
import { resolveCombatRound, attackerDiceCount, type CombatModifiers } from "../src/systems/combat/combat";
import type { SettlementLevel } from "../src/engine/types";

let seed = 12345;
let SIEGE = "zero";
const rnd = () => { seed = (seed * 1103515245 + 12345) & 0x7fffffff; return seed / 0x80000000; };
const d6 = () => 1 + Math.floor(rnd() * 6);
const roll = (n: number) => Array.from({ length: n }, d6);

type Atk = "none" | "fury1" | "berserk1" | "siege" | "siege+fury2" | "fury1+fury2";
type Def = "none" | "shield1" | "ambush1" | "shield1+ambush1";

function battle(A: number, D: number, level: SettlementLevel | undefined, atk: Atk, def: Def) {
  let a = A, d = D, r = 0;
  const siege = atk.startsWith("siege") && level;
  const base = level ? { outpost: 1, village: 1, "trading-post": 2, town: 3 }[level] : 0;
  while (true) {
    r += 1;
    const m: CombatModifiers = {};
    if ((atk === "fury1" || atk === "fury1+fury2") && r === 1) m.attackerBonus = 1;
    if ((atk === "siege+fury2" || atk === "fury1+fury2") && r === 2) m.attackerBonus = 1;
    if (atk === "berserk1" && r === 1) m.attackerDiceDelta = 1;
    if (def.includes("ambush1") && r === 1) m.attackerDiceDelta = (m.attackerDiceDelta ?? 0) - 1;
    if (def.includes("shield1") && r === 1) m.defenderBonus = 1;
    if (siege) m.settlementBonusReduction = SIEGE === "zero" ? base : SIEGE === "minus1" ? 1 : SIEGE === "minus2" ? 2 : (r === 1 ? base : 0);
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

const levels: [string, SettlementLevel | undefined][] = [["village", "village"], ["trading post", "trading-post"], ["town", "town"]];
const out: string[] = [];
for (const [A, D] of [[3, 2], [4, 2], [6, 2], [6, 3], [8, 3]]) for (const [ln, lv] of levels) {
  const row = [`${A}v${D} ${ln}: none ${stat(A, D, lv, "none", "none").p}%`];
  for (const v of ["zero", "minus1", "minus2", "round1"]) { SIEGE = v; row.push(`${v} ${stat(A, D, lv, "siege", "none").p}%`); }
  out.push(row.join(" | "));
}
console.log(out.join("\n"));
