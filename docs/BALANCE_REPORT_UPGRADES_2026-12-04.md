# Balance report: Christianisation and settlement upgrades (4 Dec 2026)

Simulations: 4 computer clans, 30 games each, seed 81, with D-070 (market) in force. These are simulation-only switches; the rules are unchanged.

## Finding

Christianisation never triggers. The computer player first never sent Envoys. After a fix to the computer player (it now values its share of Christianisation, more so when leading), it sends about 3 per game, but the game still never Christianises.

At game end, the share of clans missing each prerequisite (D-061):

| Prerequisite | Clans missing it |
|---|---|
| Own a Trading Post or Town | **99%** |
| Contribute at least 3 influence themselves | 72% |
| A settlement or port in Christian lands | 64% |
| A settlement there since the start of the round | 65% |

Trading Posts are almost never built: 0.01 per clan. Upgrade costs are the placeholder values of OPEN-011, multiplied by the clan's **total development**. A clan with a Village and two Outposts (development 4) would pay 16 Timber, 8 Iron, 8 Provisions and 8 Silver for a Trading Post, worth +1 VP over a Village.

Changing the influence rules alone does not help. Tested: threshold 2 or 3 per clan, Envoys without contact, Outposts giving influence. None produced a single Christianisation, because almost no clan owns a Trading Post.

## Upgrade cost experiments

| | Current (× development) | Half scaling | Flat (base cost only) | Flat + threshold 3 per clan |
|---|---|---|---|---|
| Upgrades per clan | 1.4 | 2.3 | 4.8 | 4.9 |
| Trading Posts or Towns per clan | 0.01 | 0.02 | 2.0 | 2.0 |
| Games Christianised (of 30) | 0 | 0 | 7 (Rounds 14–15) | 13 (Rounds 12–15) |
| Influence at end (threshold 16 / 12) | 5.0 | 6.5 | 12.5 | 12.4 |
| Recruits per clan | 5.3 | 5.0 | 4.1 | 4.2 |
| Settlements captured per game | 3.7 | 3.7 | 3.3 | 3.2 |
| Winner / last (VP) | 37.8 / 18.2 | 38.2 / 18.6 | 40.5 / 19.1 | 40.8 / 19.7 |
| Average VP by start, lowest–highest | 24.8–30.0 | 26.4–30.4 | 27.3–32.9 | 27.9–33.7 |

Half scaling is not enough. Flat upgrade costs make settlement development a real path: Trading Posts and Towns appear, and Christianisation becomes possible late in the game. Military activity falls slightly. Outpost costs still scale with development in every column (unchanged).

## Decision (5 Dec 2026)

**D-071** was adopted: flat upgrade costs, with the threshold unchanged at 4 per clan. A check run with the built rule matched the "Flat" column above:
- 4.8 upgrades per clan;
- 7 of 30 games Christianised, in Rounds 14–15;
- winner / last 40.5 / 19.1 VP.

**Computer player change (4 Dec, not a rule):** it now values its share of Christianisation (own contribution and the shared track, ×1.5 when leading) and sends Envoys when it has contact.
