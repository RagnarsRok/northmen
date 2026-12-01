/**
 * Battle odds for the computer player: a small, cached Monte Carlo of the
 * engine's own combat rules (resolveCombatRound), fought to the end.
 */
import { resolveCombatRound, attackerDiceCount, type CombatModifiers } from "../systems/combat/combat";
import type { SettlementLevel } from "../engine/types";

export interface BattleOdds {
  /** Chance the attacker takes the territory (and settlement, if any). */
  pWin: number;
  /** Expected attacking warriors lost. */
  attackerLosses: number;
  /** Expected defending warriors lost. */
  defenderLosses: number;
}

const cache = new Map<string, BattleOdds>();
const TRIALS = 300;

export function battleOdds(attackers: number, defenders: number, level?: SettlementLevel, modifiers: CombatModifiers = {}): BattleOdds {
  if (attackers <= 0) return { pWin: 0, attackerLosses: 0, defenderLosses: 0 };
  const key = `${attackers}|${defenders}|${level ?? "-"}|${modifiers.settlementBonusReduction ?? 0}|${modifiers.attackerBonus ?? 0}`;
  const hit = cache.get(key);
  if (hit) return hit;

  let seed = 1234567 + attackers * 7919 + defenders * 104729;
  const d6 = () => {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    return 1 + Math.floor((seed / 0x80000000) * 6);
  };
  let wins = 0;
  let aLost = 0;
  let dLost = 0;
  for (let t = 0; t < TRIALS; t += 1) {
    let a = attackers;
    let d = defenders;
    for (let round = 0; round < 60; round += 1) {
      const result = resolveCombatRound({
        attackerWarriors: a,
        defenderWarriors: d,
        attackerRolls: Array.from({ length: attackerDiceCount(a, modifiers) }, d6),
        defenderRolls: Array.from({ length: Math.min(d, 2) }, d6),
        settlementLevel: level,
        settlementRoll: level ? d6() : undefined,
        modifiers,
      });
      a -= result.attackerCasualties;
      d -= result.defenderCasualties;
      if (result.attackerWins || (!level && d === 0 && a > 0)) {
        wins += 1;
        break;
      }
      if (a === 0) break;
    }
    aLost += attackers - a;
    dLost += defenders - d;
  }
  const odds = { pWin: wins / TRIALS, attackerLosses: aLost / TRIALS, defenderLosses: dLost / TRIALS };
  cache.set(key, odds);
  return odds;
}
