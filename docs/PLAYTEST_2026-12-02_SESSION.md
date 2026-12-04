# NORTHMEN — Playtest, 2 December 2026 (afternoon)

Two parts:
1. 90 simulated games with the current rules (computer players).
2. A hands-on session: one clan (Ragnar, Rogaland start) played through the real game screen, with scripted, human-like play, against 2 computer clans for 11 rounds.

## 1. Simulations (30 games each)

| | 3 clans | 4 clans | 5 clans |
|---|---|---|---|
| Winner / 2nd / last (VP) | 39.2 / 28.9 / 18.2 | 36.1 / 28.8 / 9.5 | 32.0 / 24.5 / 8.6 |
| Clans reaching 4 actions | 100% | 92% | 93% |
| Territories per clan at the end | 14.6 | 11.6 | 9.5 |
| Warriors per clan at the end | 3.5 | 2.9 | 2.6 |
| Discoveries found (of 9) | 5.0 | 5.1 | 5.6 |
| Iceland / Greenland & N. Atlantic settled | 75% / 39% | 79% / 39% | 85% / 45% |
| England / Scotland / Ireland settled | 11% / 16% / 6% | 16% / 19% / 3% | 21% / 32% / 3% |
| Christianisation / Crusade | 0 / 0 | 0 / 0 | 0 / 0 |
| Envoys sent per game | 0 | 0 | 0 |

Win rate by start:

| Start | 3 clans | 4 clans | 5 clans |
|---|---|---|---|
| Jutland | 45% | 19% | 53% |
| Estonian Lands | 35% | 38% | 20% |
| Rogaland | 29% | 26% | 10% |
| Finland | 35% | 23% | 13% |
| Trøndelag | 15% | 18% | 3% |

Win rates move by ±15 points between batches of 30 games, so only steady patterns count. Trøndelag is now consistently the weakest start, and Jutland the strongest with 5 clans.

## 2. Hands-on session: what a player runs into

**Finding H1 — there is no Silver income (most important).**
- No territory on the map produces Silver, as either its primary or its secondary resource.
- Silver only comes from the 3 starting Silver and from a few sources: Hidden Hoard, Market Day, Plunder, capture spoils, Discoveries, and Christian Trading Posts and Towns.
- Recruiting costs 1 Silver per warrior, and upgrades from Village to Trading Post also need Silver.
- In the session, Silver ran out in Round 5. From then on the clan could not recruit, build a longboat or upgrade, while **Fish piled up to 37**.
- This also explains why computer armies stay at 2–4 warriors.
- Before central stores, the problem was hidden by regional stores and by gathering many times per turn.

**Finding H2 — the hand fills up fast.**
- One Bonus Card per turn with nothing to play it on means discarding every turn from Round 8 onwards.
- A real player would play more cards, so this needs a human to confirm.

**Fixed in the game during the session:**
- **Longboat refusal:** the message still said the cost was paid "in that region". It now says the cost comes from your store.
- **Missing icon:** the page had no browser icon, which caused a harmless error in the browser console. A simple icon was added.

## 3. Decision needed: a source of Silver (Recommendation)

| Option | What it does | Effect |
|---|---|---|
| **A. Trade towns** | About 6–8 historical trading places gather Silver as their secondary resource. Candidates: Hedeby (Jutland), Birka (Svealand), Gotland, Dorestad (Frisia), Jórvík (Yorkshire), Dublin (Southern Ireland), Staraya Ladoga, Kyiv | Silver gains a place on the map worth fighting over; fits the Viking trade network; draws clans to Britain and the east |
| **B. Fish market as a base rule** | Any Gather may also exchange Fish for Silver at 2 : 1 (Market Day's effect without the card; Market Day then needs a new effect) | Simple; turns the Fish surplus into Silver |
| **C. Cheaper warriors** | Recruiting costs 2 Provisions (or Fish), no Silver | Removes the bottleneck for armies only; Silver stays rare for buildings |

**Recommendation:** A, possibly combined with B.
- A puts Silver on the map. Trade towns are historically grounded, and they give the British Isles a reason to be settled (Jórvík, Dublin).
- B fixes the Fish surplus.
- Each option would be tested in simulations before you decide.

## 4. Silver experiments (simulations, 4 clans, 30 games each, same seeds)

The options are simulation-only switches; the game rules are unchanged.
- **A:** 8 trade towns gather Silver as their secondary resource: Jutland, Svealand, Gotland, Frisia, Yorkshire, Southern Ireland, Staraya Ladoga, Kyiv.
- **B:** every Gather also trades Fish for Silver at 2 : 1, up to 3 Silver.

| | Current | A trade towns | B fish market | A + B |
|---|---|---|---|---|
| Silver held at the end, per clan | 2.0 | 2.5 | **20.5** | 19.3 |
| Recruits per clan | 3.6 | 3.4 | 4.0 | 3.7 |
| Warriors per clan, Round 10 / 15 | 3.6 / 2.6 | 3.7 / 2.9 | **4.7 / 4.0** | 4.5 / 4.0 |
| Settlement upgrades per clan | 1.9 | 1.6 | 0.9 | 0.7 |
| Settlements captured per game | 1.6 | 2.0 | 2.4 | 2.2 |
| Winner / last (VP) | 35.2 / 12.7 | 33.1 / 11.9 | 41.0 / 10.2 | 37.6 / 11.2 |
| Win rate range by start (fair 25%) | 4–48% | **13–37%** | 0–42% | 0–42% |
| England / Scotland / Ireland settled | 15 / 15 / 2% | 13 / 9 / 2% | 21 / 28 / 6% | 17 / 15 / 6% |

Win rate by start:

| Start | Current | A | B | A + B |
|---|---|---|---|---|
| Jutland | 4% | 19% | 42% | 42% |
| Rogaland | 30% | 13% | 39% | 35% |
| Trøndelag | 33% | 33% | 29% | 38% |
| Estonian Lands | 48% | 37% | 15% | 11% |
| Finland | 9% | 22% | **0%** | **0%** |

**Reading:**
- **B fixes the Silver shortage outright.** Fish becomes Silver, armies grow by about half, and there is more fighting and more settlement in Britain. But it strongly favours fish-rich coastal starts (Norway, Jutland). Finland, with little Fish, never won. Clans also hoard the new Silver, because 5 Silver = 1 VP. Upgrades fall, as Silver goes into points rather than buildings.
- **A changes little for the computer clans.** They do not yet value which resource a territory gathers, so they do not seek out the trade towns. It gives the most even start balance, though with 30 games that may partly be chance. A human would likely chase the trade towns; this needs a human playtest.
- **A + B** behaves like B.
- **Caution:** win rates by start move ±15 points between batches of 30 games.

## 5. Silver experiments, round 2: a market for any resource

These are new simulation-only switches; the game rules are unchanged.
- **G2:** every Gather also trades 2 of any one resource (Timber, Iron, Provisions or Fish) for 1 Silver, up to 2 Silver. The clan pays from its most plentiful resource.
- **G3:** the same, up to 3 Silver.
- **V10:** Silver left at the end scores 1 VP per 10 instead of 1 per 5.

Same setup as §4: 4 clans, 30 games, seed 81.

| | Current | B fish market | G2 any market | V10 only | G2 + V10 | G3 + V10 |
|---|---|---|---|---|---|---|
| Silver held at the end, per clan | 2.0 | 20.5 | 20.0 | 1.2 | 15.1 | 22.5 |
| Recruits per clan | 3.6 | 4.0 | 5.2 | 3.1 | 5.8 | 5.9 |
| Warriors per clan, Round 10 / 15 | 3.6 / 2.6 | 4.7 / 4.0 | 5.5 / 4.4 | 3.8 / 2.5 | 5.6 / 4.8 | 5.6 / 5.4 |
| Settlement upgrades per clan | 1.9 | 0.9 | 1.3 | 1.6 | 1.2 | 1.2 |
| Settlements captured per game | 1.6 | 2.4 | 3.5 | 1.9 | 4.3 | 3.7 |
| Winner / last (VP) | 35.2 / 12.7 | 41.0 / 10.2 | 38.1 / **16.6** | 34.6 / 11.2 | 35.9 / 14.6 | 35.8 / 16.0 |
| Average VP by start, lowest–highest | 20.3–27.7 | 13.3–35.2 | **25.5–32.6** | 19.6–26.5 | 22.8–30.8 | 22.5–30.5 |
| Finland: win rate (average VP) | 9% (20.3) | 0% (13.3) | 22% (25.5) | 26% (21.5) | 9% (22.8) | 13% (22.5) |
| England / Scotland / Ireland settled | 15 / 15 / 2% | 21 / 28 / 6% | 21 / 41 / 4% | 17 / 25 / 3% | 28 / 48 / 3% | 21 / 34 / 7% |

**Reading:**
- **The any-resource market (G2) keeps B's benefits without B's start bias.** It adds as much Silver as B, more recruits, bigger armies and more captures. The losing clan scores more (16.6 VP). The gap in average VP between starts stays as small as it is today. Finland is healthy.
- **V10 hardly reduces hoarding by the computer clans** (15 Silver held instead of 20). For the computer clans, the hoard reflects unspent income rather than chasing points. Lowering the rate mainly takes 1–2 VP away from everyone. Its effect on human players is unknown.
- **A cap of 3 (G3) adds little over a cap of 2.**
- Upgrades still fall from 1.9 to 1.3 per clan. Silver now goes into warriors, which compete with upgrades for actions.
- Ireland remains almost empty in every variant. Christianisation still never triggers, because the computer clans do not send Envoys.

## 6. Decision (4 Dec 2026)

**D-070** was adopted: a market on every Gather, 2 goods → 1 Silver, up to 2. Market Day (B15) becomes 1 : 1, up to 3. Silver scoring stays at 5 : 1.

Check run with the built rule (same 30 games), compared with the round-2 switch G2:

| | Before | G2 switch | D-070 as built |
|---|---|---|---|
| Recruits per clan | 3.6 | 5.2 | 5.9 |
| Warriors per clan at Round 15 | 2.6 | 4.4 | 4.7 |
| Upgrades per clan | 1.9 | 1.3 | 1.4 |
| Settlements captured per game | 1.6 | 3.5 | 4.5 |
| Winner / last (VP) | 35.2 / 12.7 | 38.1 / 16.6 | 37.7 / 17.3 |
| Average VP by start, lowest–highest | 20.3–27.7 | 25.5–32.6 | 24.0–31.9 |

The computer player now chooses between selling nothing, 1 Silver or 2 Silver of its most plentiful goods.
