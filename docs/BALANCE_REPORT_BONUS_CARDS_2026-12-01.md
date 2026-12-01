# NORTHMEN — Balance Report: Bonus Card battle effects

**Date:** 1 December 2026
**Type:** Theoretical analysis (Monte Carlo simulation of the combat engine). **Not a playtest result.**
**Scripts:** `scripts/battleSim.ts`, `scripts/siegeVariants.ts` (run with `npx vite-node scripts/battleSim.ts`)
**Method:** 40,000 battles per cell using `resolveCombatRound` from the engine itself, with current values (D-013, D-014, D-028, D-029 placeholder defence bonuses: Outpost/Village +1, Trading Post +2, Town +3).

**Assumptions:**
- The attacker never withdraws: the battle runs until it captures or is wiped out.
- Each card is played once, in the round stated.
- No Settlement Event effects are counted.

In the tables, "AvD" means attacking warriors against defending warriors.

## 1. Attacker cards (the defender plays nothing)

Capture chance:

| Battle | No card | Battle Fury (round 1) | Berserkers (round 1) | Fury in rounds 1 and 2 | Siege Engineers |
|---|---|---|---|---|---|
| 3v2 Village | 33% | 47% | 38% | 53% | 45% |
| 3v2 Town | 11% | 16% | 13% | 21% | **45%** |
| 4v2 Village | 47% | 60% | 55% | 63% | 62% |
| 4v2 Town | 20% | 26% | 19% | 31% | **62%** |
| 6v3 Village | 53% | 65% | 59% | 72% | 66% |
| 6v3 Trading Post | 41% | 53% | 46% | 59% | 66% |
| 6v3 Town | 23% | 30% | 31% | 35% | **66%** |
| 8v3 Town | 37% | 44% | 50% | 49% | **86%** |

## 2. Defender cards (the attacker plays nothing)

Capture chance:

| Battle | No card | Shield Wall | Ambush | Both |
|---|---|---|---|---|
| 3v2 Village | 33% | 26% | 23% | 16% |
| 4v2 Village | 47% | 39% | 34% | 26% |
| 6v2 Village | 71% | 66% | 65% | 54% |
| 6v3 Town | 23% | 19% | 18% | 14% |

## 3. Findings

**F1 — Siege Engineers is too strong against developed settlements (Recommendation).**
- The card sets the defence bonus to 0, so a Town defends exactly like a Village.
- Against a Town it multiplies the capture chance by 2.3 to 4: 8v3 rises from 37% to 86%.
- It also removes the defensive return on upgrading, which costs 5 Timber, 3 Iron, 3 Provisions and 4 Silver, multiplied by total development.
- With only 2 copies, whoever draws one gets a decisive swing.

| Variant | 4v2 Town | 6v3 Town | 8v3 Town |
|---|---|---|---|
| No card | 20% | 23% | 37% |
| Current (bonus = 0) | 62% | 66% | 86% |
| **Bonus −1: defends as one level lower** | **32%** | **41%** | **60%** |
| Bonus −2 | 47% | 53% | 77% |
| Bonus 0 in round 1 only | 23% | 28% | 41% |

- **Recommended:** "−1 for the whole battle". It gives +12 to +21 points, about the same as Battle Fury, and keeps the upgrade ladder meaningful.
- "Round 1 only" is too weak to be worth a card.

**F2 — Berserkers is the weakest attack card (Recommendation: keep it for now, re-check in playtests).**
- It adds +2 to +8 points, against +7 to +14 for Battle Fury.
- An extra die only raises the attacker's highest die, which is also compared against the settlement die.
- Possible later buff: "+1 die for this and the next round".

**F3 — The defence cards are well judged (no change).**
- Shield Wall costs the attacker −4 to −8 points and Ambush −5 to −11. Both together cost −10 to −17.
- That is meaningful but not a lock.
- Ambush is slightly stronger, which fits its 2 copies against Shield Wall's 3.

**F4 — Base game: settlements are hard to take (Observation, not card-related).**
- With no cards, 3 warriors against 2 in a Village capture only 33%, and 4v2 only 47%.
- The reason is that the settlement die can cause an extra casualty in every round while its warriors still defend.
- So an attack needs roughly a 2 : 1 advantage. That may be intended: Risk-like, defensive and slow.
- Real playtests should show whether wars stall. This links to D-029 (defence values open).

**F5 — Economy cards (qualitative, not simulated):**
- Bountiful Harvest grows with the number of regions and resource types: early it doubles a gather, later it gives about +3 to +5.
- Hidden Hoard is a flat +2 Silver.
- Neither looks broken. Both make repeated gathering more attractive, which is already flagged in OPEN-033.
- A proper economy check needs a simple bot player, which does not exist yet.

## 4. Decisions needed

- **Siege Engineers:** keep it as "bonus 0", or change it to "defends as one level lower". The recommendation is the second.
- **Berserkers:** keep it as it is until real playtests.

## 5. Outcome

**1 December 2026:** you approved the change. Siege Engineers now lowers the defence bonus by 1, minimum 0, for the rest of the battle (D-056). The code and tests were updated the same day.

This is the "Bonus −1" row in the F1 table. Against a Town or Trading Post it works the same as "defends as one level lower". An Outpost or Village loses its +1 bonus completely, as before.

New capture chances: 4v2 Town 32%, 6v3 Town 41%, 8v3 Town 60%.
