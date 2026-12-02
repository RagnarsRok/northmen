# NORTHMEN — Balance Report: computer-player simulations

**Date:** 1 December 2026
**Type:** Simulation with the first computer player (`src/ai/`). **Not a human playtest.** The computer player is simple and greedy, so these results mix two things: the game's economy, and the computer player's own limits. Both are listed separately below.
**How to re-run:** `npx vite-node scripts/simulate.ts 40 4 11 | python3 scripts/summarize.py`. The arguments are games, clans, seed and an optional `rich`.

## 1. Results (40 games per player count, current placeholder values)

| | 3 clans | 4 clans | 5 clans |
|---|---|---|---|
| Ended by | Round 15 in 40/40 | Round 15 in 40/40 | Round 15 in 40/40 |
| Winner's score (avg) | 14.9 | 15.1 | 15.3 |
| Last place (avg) | 6.4 | 5.5 | 5.3 |
| Territories per clan at the end | 6.5 | 5.9 | 5.1 |
| Warriors per clan at the end | 4.5 | 4.4 | 4.3 |
| Final Ragnarök level (avg) | 0.1 | 0.3 | 0.1 |
| Christianisation / Crusade | never | never | never |
| Clans reaching 4 actions | — | 3% | — |
| Wins by seat | 11 / 12 / 17 | 11 / 8 / 12 / 9 | 11 / 10 / 11 / 6 / 2 |

**Comparison:** 25 games, 4 clans, everyone starting with 20 of each resource (developer test mode):
- 61% of clans reach 4 actions;
- 7 territories and 6.5 warriors per clan;
- the winner averages 19.3;
- Christianisation still never happens.

**Actions used:** in a normal 4-clan game, about 60% of all actions are Gathering. The rest are mostly marches and recruiting.

## 2. Findings about the game (Recommendations; nothing changed)

**S1 — Provisions starve the economy (new: OPEN-039).**
- Marching costs 1 Provision per warrior, recruiting 1, and an Outpost 1 × total development.
- Only 19 of 66 territories produce Provisions as their primary resource, and 9 as their secondary.
- By Round 5, most clans have 0–1 Provisions and cannot march, recruit or build.
- This is why games stay small and quiet.
- Options to test:
  - more Provisions from the main settlement each round;
  - cheaper expeditions (for example 1 Provision per expedition rather than per warrior);
  - making Fish usable as Provisions (links to OPEN-034).

**S2 — The 4-action unlock is almost unreachable (new: OPEN-040).**
- Only 3% of clans build a second Outpost in 15 rounds, against 61% when resources are plentiful.
- The cause is the Outpost cost: 2 Timber and 1 Provision × total development, so 4 Timber and 2 Provisions for the first one and 6 and 3 for the second. It must also be paid from the region where it is built.
- The 2-to-4-action step (D-003) is therefore almost never part of the game.

**S3 — The endgame paths do not happen (watch item).**
- Christianisation needs a settlement in Christian lands.
- Clans starting in Scandinavia or the Baltic rarely get that far with the current economy.
- Partly this is the computer player's limit (see C2), but it also follows from S1.

**S4 — Ragnarök stays near 0.**
- With so few captures and no eliminations, the track barely moves.
- The thresholds (D-059) can only be judged after S1 is addressed.

**S5 — Possible disadvantage for the 5th seat (weak evidence).**
- The 5th clan won 2 of 40 games, where about 8 would be expected.
- The sample is small and the computer player is simple. Re-check after S1.

## 3. Limits of the computer player (version 1)

- **C1:** no transport, longboats or sea travel. Island and coastal starts are under-played.
- **C2:** it judges one action at a time and has no long-term goals. It does not deliberately head for Christian lands, save up for upgrades, or plan a Crusade.
- **C3:** Bonus Cards are played only when a matching action looks good anyway, and the hand often fills up.
- **C4:** fairly cautious in war. It attacks only with at least a 45% estimated chance and keeps going while the chance stays at 30% or above.

## 4. Bug found and fixed by the simulation

Founding an Outpost charged the **Village** cost (3 Timber, 1 Iron, 2 Provisions × development) instead of the Outpost cost (2 Timber, 1 Provision × development).
- The cause: the code used "the cost of upgrading *from* an Outpost".
- It now matches the documented placeholder values (`IMPLEMENTATION_STATUS.md`, OPEN-011).
- One old test had locked in the wrong cost and was corrected.

## 5. Provisions experiments (OPEN-039), 1 December 2026

All runs: 30 games each, 4 clans, the same seeds, the same computer player. The options are simulation-only switches (`GameState.balanceVariant`); normal games are unchanged.
- **A1 / A2:** each main settlement produces +1 / +2 Provisions per round.
- **B:** an expedition costs 1 Provision per army instead of per warrior.
- **C:** Fish counts as Provisions (simulated as Fish being produced as Provisions).

| Variant | Clans reaching 4 actions | Territories per clan | Outposts in play | Gathering share of actions | Winner / last (avg VP) | Ragnarök max |
|---|---|---|---|---|---|---|
| Current rules | 0% | 5.8 | 11 | 68% | 14.6 / 6.1 | 1 |
| A1 | 6% | 6.4 | 40 | 61% | 13.9 / 6.5 | 1 |
| A2 | 12% | 6.7 | 34 | 61% | 13.8 / 6.5 | 1 |
| B | 1% | 5.8 | 43 | 68% | 14.4 / 5.9 | 1 |
| **C** | **39%** | **7.3** | **70** | **54%** | 18.9 / 6.2 | 5 |
| A1 + C | 41% | 7.7 | 81 | 56% | 18.0 / 6.8 | 4 |
| B + C | 50% | 7.6 | 76 | 54% | 20.3 / 5.9 | 5 |
| A1 + B + C | 52% | 7.6 | 82 | 56% | 20.4 / 6.0 | 6 |

**Reading:**
- **C does most.** Fish is plentiful (35 of the 132 resource slots on the map) but has almost no use (OPEN-034). Counting it as Provisions turns it into the fuel for marching, recruiting and Outposts. It is also the simplest change for the physical game.
- **B adds a little on top of C** (39% → 50% reaching 4 actions) but does nothing alone.
- **A has little effect.**
- **Still unchanged under every variant:** no Christianisation, no Crusade, almost no eliminations. The computer player's lack of long-term goals plays a part (§3, C2). A human playtest is needed before judging the endgame thresholds.

**Recommendation:** adopt C as the rule "Fish may be spent in place of Provisions" (1 for 1), and consider B as a second step.
- C as a spending rule differs slightly from the simulation: Fish stays Fish, so Market Day can still exchange it.

**Decision (1 December 2026):** you approved C and B.
- They are now rules D-063 (Fish may pay for Provisions) and D-064 (1 Provision per army per expedition).
- Option A remains only as a simulation switch.

| New rules, 30 games (25 for 5 clans) | 3 clans | 4 clans | 5 clans |
|---|---|---|---|
| Clans reaching 4 actions | 44% | 40% | 36% |
| Territories per clan | 8.6 | 7.6 | 6.0 |
| Gathering share of actions | 59% | 54% | 54% |
| Winner / last (avg VP) | 19.2 / 7.6 | 19.4 / 5.9 | 20.3 / 2.4 |
| Eliminations per game | 0 | 0 | 0.5 |
| Ragnarök max | 2 | 5 | 7 |

**New watch items:**
- With 5 clans the map gets crowded: the first eliminations appear, and the last-placed clan averages only 2.4 VP.
- **Supply Train (Bonus Card)** now saves only 1 Provision per expedition, since the cost is per army. It is much weaker and may need a new effect.

## 6. After central stores (D-065), 2 December 2026

15–20 computer-player games per clan count:

| | 3 clans | 4 clans | 5 clans |
|---|---|---|---|
| Clans reaching 4 actions | 97% | 95% | 85% |
| Territories per clan | 11.3 | 9.4 | 7.4 |
| Warriors per clan at the end | 2.0 | 2.0 | 1.8 |
| Winner / last (avg VP) | 27.1 / 15.9 | 25.3 / 9.4 | 26.4 / 4.7 |
| Gathering share of actions | 50% | 44% | 47% |

**Watch items:**
- The 4-action unlock went from too hard to nearly automatic.
- Armies stay very small: the computer player spends its resources on Outposts and ports rather than warriors.
- Christian influence now rises a little (Envoys can be paid from anywhere), but Christianisation still does not trigger.
- Outpost costs (2 Timber + 1 Provision × total development) may now need to rise, or the second Outpost could cost more. To be judged in a human playtest first.
