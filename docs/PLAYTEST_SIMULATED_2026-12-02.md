# NORTHMEN — Simulated playtests, 2 December 2026

**Type:** 90 full games between computer players (30 each with 3, 4 and 5 clans). **Not a human playtest.**
**Rules in force:**
- central stores (D-065);
- gathering from every controlled territory (D-066);
- Fish pays for Provisions (D-063);
- 1 Provision per army (D-064);
- Envoy Train (D-067);
- all three endgames.

**Re-run:** `npx vite-node scripts/simulate.ts 30 4 51 > out.json` then `python3 scripts/playtestReport.py out.json`.
**Simulation fix:** the game generator now scrambles its seeds. Before, neighbouring seeds produced near-identical games, so some starting positions almost never appeared.

## 1. Results

| | 3 clans | 4 clans | 5 clans |
|---|---|---|---|
| Games ending at Round 15 | 30/30 | 30/30 | 30/30 |
| Clans reaching 4 actions | 98% (median Round 5) | 98% (Round 5) | 95% (Round 5) |
| Territories per clan, Round 5 / 10 / 15 | 5.7 / 10.2 / 10.6 | 5.2 / 8.2 / 8.5 | 4.8 / 7.0 / 7.3 |
| Warriors per clan, Round 10 / 15 | 3.4 / 2.2 | 3.5 / 1.9 | 3.3 / 1.7 |
| Battle rounds per game | 9 | 18 | 28 |
| Settlements captured per game | 1.3 | 2.4 | 5.1 |
| Eliminations per game | 0 | 0.1 | 0.3 |
| Winner / 2nd / last (VP) | 27.7 / 21.8 / 13.9 | 26.8 / 21.3 / 7.8 | 25.6 / 21.8 / 5.7 |
| Ragnarök: highest level reached | 6 | 7 | 12 |
| Christianisation / Crusade | 0 / 0 | 0 / 0 | 0 / 0 |
| Gathering's share of actions | 54% | 54% | 55% |

## 2. Starting position strongly decides the game (new, Recommendation)

| Start | Win rate, 3 clans | 4 clans | 5 clans | Avg VP, 5 clans |
|---|---|---|---|---|
| Finland | 61% | 62% | 40% | 21.1 |
| Jutland | 50% | 27% | 30% | 21.9 |
| Trøndelag | 28% | 17% | 10% | 12.7 |
| Rogaland | 12% | 4% | 13% | 12.1 |
| Götaland | 8% | 5% | 7% | 13.5 |

The fair win rate would be 33%, 25% and 20%. Why:
- **Finland** has a large hinterland nobody contests (Lappland, Karelia and all of Rus).
- **Jutland** opens onto the Continental Gateway and the Southern Baltic.
- **Rogaland, Götaland and Trøndelag** are packed into Scandinavia and block each other.

Starting positions are still provisional (OPEN-023, G-021/G-022).

## 3. Other findings

- **F1 — The 4-action unlock is now almost automatic** (median Round 5). It no longer separates clans. Possible changes:
  - require 3 Outposts;
  - require a Trading Post;
  - make the second Outpost cost more.
- **F2 — Gathering takes over half of all actions** (OPEN-033). Recommendation to test: at most one Gather per turn.
- **F3 — Little war:** about 2–3 warriors per clan and few captures, except with 5 clans. This is partly the computer player, which is cautious, but armies also shrink late in the game, as clans stop recruiting before the end.
- **F4 — Christianisation never triggers.** No computer clan ever sent Envoys, because none founded a settlement in Christian lands. Mostly a limit of the computer player (no long-term goals). Also, only Jutland starts near Christian lands. Needs a human playtest, or a computer player with goals.
- **F5 — Bonus Cards:** about 12–14 cards per game are discarded at the hand limit. Not a balance problem; the computer player plays few cards.

## 4. Limits of this test

- The computer player is greedy and does not plan ahead.
- It never uses the sea, so sea-oriented starts such as Rogaland and Trøndelag may be under-rated.
- It is cautious in war.
- Its results show tendencies, not final balance.

## 5. One Gather per turn (D-068), same 60 games re-run (3 and 4 clans)

| | 3 clans before → after | 4 clans before → after |
|---|---|---|
| Gathering's share of actions | 54% → 24% | 54% → 26% |
| Marching's share of actions | 30% → 50% | 29% → 49% |
| Battle rounds per game | 9 → 16 | 18 → 24 |
| Settlements captured per game | 1.3 → 2.0 | 2.4 → 3.5 |
| Warriors per clan, Round 15 | 2.2 → 3.1 | 1.9 → 2.7 |
| Winner's lead over 2nd (VP) | 5.9 → 11.8 | 5.5 → 9.9 |

**Reading:**
- The game becomes more active: more expansion, more recruiting, more fighting.
- The winner's lead doubles. The strong starts (Finland, Jutland) now convert their open land into points faster, so start balance (§2) is the next priority.

## 6. The edges of the map, and fairer starts (2 December 2026)

### Why England, Iceland, Greenland and the islands stayed empty
- **The computer player never used the sea.** Iceland, Greenland, the Faroes, Shetland and Orkney, Öland and Gotland can only be reached by sea, and so can the British Isles from Scandinavia.
- **Nothing in the rules makes distant land more attractive than near land.** A territory in England is worth exactly as much as one in Värmland.

### Fixes to the computer player (no rule changes)
- It now builds longboats and sails along the coast or across the ocean, with part or all of an army, landing to claim land or attack.
- It moves a crewed longboat to a launch point (a coast with an ocean crossing).
- It values a foothold in a region no rival holds yet, as the path to regional control (2 VP).

Settlement at the end of 4-clan games, before → after: Scotland 0% → 72%, England & Wales 0% → 40%, Ireland 0% → 10%, Greenland & North Atlantic 0% → 4%, Iceland 0% → 0%.
- Iceland still stays empty: reaching it needs ocean crossings, with Provisions for the worst-case surcharge (up to 8) and a Voyage Event risk, all for a single territory's worth.

### Start sets tested (5 clans, all five starts in every game; 25 games each)

| Set | Starts | VP gap best–worst start | Win rate range (fair = 20%) |
|---|---|---|---|
| A (current) | Trøndelag, Rogaland, Götaland, Jutland, Finland | 17.1 | 4–60% |
| **B** | Trøndelag, Rogaland, **Estonian Lands**, Jutland, Finland | **10.4** | **8–36%** |
| C | Trøndelag, Orkney, Estonian Lands, Jutland, Finland | 26.3 | 0–72% |
| D | Orkney, Rogaland, Estonian Lands, Jutland, Finland | 19.8 | 0–60% |
| E | Svealand, Rogaland, Estonian Lands, Jutland, Finland | 7.9 | 0–40% |

**Set B with 4 clans (40 games):**
- The VP gap between the best and worst start is only 5.1, and win rates range from 17% to 36% (fair is 25%).

| Start | Avg VP | Win rate |
|---|---|---|
| Estonian Lands | 26.8 | 36% |
| Jutland | 24.7 | 17% |
| Trøndelag | 24.1 | 29% |
| Rogaland | 21.8 | 19% |
| Finland | 21.7 | 22% |

**Reading:**
- Replacing Götaland with Estonian Lands takes a clan out of crowded southern Scandinavia, and gives Finland a neighbour across its empty eastern hinterland.
- An island start (Orkney) is clearly too weak.
- Set E is slightly more even with 5 clans, but Rogaland never won.

**Recommendation:** adopt Set B (Götaland → Estonian Lands) as the provisional start pool.
- Historical note: the Estonian coast and Saaremaa (Ösel) had their own sea-raiding peoples in the Viking Age. A Norse or Swedish clan based there is a gameplay abstraction; Swedish trading posts on the eastern Baltic route are attested.

## 7. With Discoveries (D-069) and the new start pool (G-024), 4 clans, 30 games

| Region | Settled before | After Discoveries |
|---|---|---|
| Iceland | 0% | **78%** |
| Greenland & North Atlantic | 4% | **39%** |
| Scotland | 72% | 24% |
| England & Wales | 40% | 19% |
| Ireland | 10% | 3% |

- About 5 of the 9 Discoveries are found per game; the computer clans make about 8 sea moves per game.
- Seafaring effort shifted from the British Isles to the North Atlantic. The British Isles now need their own reason to be settled. Their Christian lands should matter more once Christianisation is played seriously.

| Start (4 clans) | Avg VP | Win rate (fair = 25%) |
|---|---|---|
| Jutland | 27.5 | 35% |
| Trøndelag | 25.9 | 36% |
| Estonian Lands | 24.9 | 23% |
| Rogaland | 22.3 | 23% |
| Finland | 18.5 | 8% |

- The Norwegian starts gain most from Discoveries, being nearest the North Atlantic crossings. Finland, far from the sea routes, is now the weakest start.
- The overall VP gap between starts is about 9. Worth re-checking once a human has played a few games.
