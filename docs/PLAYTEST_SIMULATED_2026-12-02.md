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
