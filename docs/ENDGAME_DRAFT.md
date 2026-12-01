# NORTHMEN — Endgame Paths, Draft 0.1

**Status:** Partly approved 1 December 2026. All numbers are provisional.
- **Approved for playtesting:** §1 Christian lands (D-057); §2 influence sources (D-058); §2 religion advantages (D-060); §4 Ragnarök (D-059, now built).
- **Also approved and built:** §0 sequence; §2 threshold, prerequisites and the 3 VP bonus (D-061).
- **Also approved and built:** §3 Crusade (D-062), without the "threshold + 4" influence prerequisite.
- **Not yet built:** catastrophic General Events, alliance-breaking trigger, longboat and raid Crusade points (they need their own systems).
**Source of confirmed rules:** Master Game Specification v1.2, §1.1, §10, §11 and §12; D-005.

The specification fixes the *shape* of the three endgames but not the mechanics a game engine or a rulebook needs. The specification leaves these gaps:

- what the Christian Influence Track counts and how clans add to it;
- what an "established Christian power" and a "Christian settlement" are on our map;
- what moves the Ragnarök track, and what each stage does;
- the thresholds and VP values;
- the "distinct strategic advantages" of the two religions.

This draft proposes one concrete, buildable answer for each gap.

---

## 0. How the three paths fit together (interpretation — please confirm)

1. **Christianisation** can trigger at any time. It ends the game after the current round plus one final round.
2. Clans can only become Christian in that final round. So the **Crusade** can only be declared during the Christianisation final round, and declaring it adds 2 more rounds (§1.1: "procedures already underway take precedence").
3. **Ragnarök** runs alongside everything. When it reaches Stage 3, the game ends at once, overriding the other two (Confirmed, §10).
4. If nothing triggers, the game ends after Round 15 (Confirmed, already built).

A typical late game might run:

- Round 12: Christianisation triggers.
- Round 13: the final round. Clans convert, and a Christian clan declares a Crusade.
- Rounds 14–15: the two Crusade rounds, then final scoring.

Christianisation in Round 15 would push the end to Round 16, and a Crusade then to Round 18.

---

## 1. Christian lands (new map attribute)

**Proposal:** four regions represent the established Christian powers. Historically, these lands were Christian before or during the Viking Age.

| Region | Historical basis (summary) |
|---|---|
| Ireland | Christian since the 5th century; rich monasteries were early Viking targets |
| England & Wales | Anglo-Saxon kingdoms and Welsh kingdoms, Christian by the 7th century |
| Scotland | Iona (Western Isles & Argyll) was a major monastic centre from 563 |
| Continental Gateway (Frisia, Flanders, Saxony, Brittany) | Frankish realm; Saxony converted by force under Charlemagne (772–804) |

**Kievan Rus** converted only in 988, late in the Viking Age. Proposal: it is *not* a Christian land (Open, see question Q1).

- **Contact with a Christian power:** the clan owns a settlement or a port in a Christian-land region.
- **Established Christian settlement:** a settlement in a Christian-land territory, owned since the start of the current round.

---

## 2. Christian Influence Track and Christianisation

**Confirmed (§10):**
- There is one shared track, and any clan may contribute, whatever its religion.
- Reaching the threshold, with the prerequisites met, triggers Christianisation automatically.
- It cannot be stopped.
- The triggering clan gets a fixed VP bonus.
- The track itself gives no VP.

**Proposed ways to add influence:**

| Source | Influence |
|---|---|
| **Send Envoys** — new Diplomacy action: pay 3 Silver from a region where the clan has a settlement; the clan must have contact (§1) | +1 |
| End of each round: each Village, Trading Post or Town a clan owns in Christian lands | +1 each |
| Capturing a settlement in Christian lands (pagan raiders sack the monastery) | −1 |
| Defensive victories and failed attacks (OPEN-004) | 0 (recommend: no effect) |

**Proposed threshold:** 4 × the number of clans at the start of the game: 12, 16 or 20.

**Prerequisites for the clan whose contribution reaches the threshold:**
- **Diplomatic influence:** it added at least 3 to the track itself. Each clan's contribution is recorded.
- **Settlement development:** it owns at least one Trading Post or Town.
- **Contact** (§1).
- It owns an **established Christian settlement** (§1).

If the track reaches the threshold but the contributing clan fails a prerequisite, nothing happens. Christianisation then triggers on the next qualifying contribution.

**Effects:**
- **Confirmed:**
  - the current round finishes, then one final round is played;
  - every clan has 4 actions in the final round;
  - Ragnarök −5.
- **Proposed:** the triggering clan scores 3 VP.

**Conversion (Confirmed principle):**
- At the start of its final-round turn, each clan chooses, permanently, to convert or to stay pagan.
- Religion does not restrict war, trade or alliances.

**Proposed religious advantages** (they last for the rest of the game, usually 1–3 rounds):

| Religion | Advantage | Reasoning |
|---|---|---|
| Christian | Each Trading Post or Town produces +1 Silver at production. May declare or join a Crusade. | Church and trade networks with Christendom |
| Pagan | Recruiting costs only 1 Provision per warrior (no Silver). | The old war-bands; cheaper troops to resist a Crusade |

---

## 3. Crusade

**Confirmed (§10):**
- Only a Christian clan can declare a Crusade.
- It needs military, religious and diplomatic prerequisites, a shared influence threshold, and formal support from at least one other clan, who may be pagan.
- Two extra rounds follow, and all clans have 4 actions.
- Clans join the Crusade, oppose it, or stay neutral. Neutrals may join a side during the first extra round only.
- A clan may withdraw and become neutral, which loses the base reward but keeps its points.
- The side with the higher combined contribution wins; a tie means no collective reward.
- Only achievements during the Crusade count, and each target is scored once.
- Ragnarök +7.

**Proposals:**

- **Declare Crusade** is an action that does not cost any resources.
- **Prerequisites:**
  - the clan is Christian;
  - it has at least 6 warriors on the map;
  - the influence track is at least the Christianisation threshold + 4;
  - one other clan declares support. In hot-seat that is a confirmation dialog.
- **Sides:** after the declaration, each other clan in turn order picks Join, Oppose or Neutral.
- **Contribution points** count only against clans on the other side:

| Achievement | Points |
|---|---|
| Territory captured | 1 |
| Settlement captured | Outpost 1, Village 2, Trading Post 3, Town 4 |
| Enemy longboat captured or destroyed | 2 (sea combat not built yet) |
| Successful raid | 1 (raids not built yet) |

- **Reward:** each committed member of the winning side scores a 3 VP base reward plus its own contribution points as VP. The losing side scores nothing extra, but keeps the ordinary capture VP (D-051).
- **Elimination during a Crusade** (spec open item 5): the eliminated clan's points are removed from its side's total.

---

## 4. Ragnarök

**Confirmed (§10, §12):**
- No player initiates Ragnarök.
- The track is public, it can move backwards, and it has three stages: Omens, Fimbulwinter, Ragnarök.
- Elimination advances it, but the first elimination does not start Stage 1 on its own.
- Stage 3 ends the game at once, with normal scoring.
- Christianisation −5, Crusade +7.
- 5–8 catastrophic General Event cards advance it.
- Settlements are never randomly destroyed.

**Proposed track:** from 0 to 18. Stage 1 (Omens) at 6, Stage 2 (Fimbulwinter) at 12, Stage 3 (Ragnarök) at 18.

| Trigger | Change |
|---|---|
| A clan is eliminated | +3 |
| A settlement (any level) is captured | +1 |
| A Crusade is declared | +7 (Confirmed value) |
| A catastrophic General Event (when General Events are built) | +2 |
| An alliance broken by an attack (when diplomacy is built) | +2 |
| Christianisation triggers | −5 (Confirmed value) |
| A whole round passes with no settlement captured | −1 |

**Proposed stage effects** (global, and lasting while the track stays in that stage):

| Stage | Effects |
|---|---|
| 1 Omens | Gathering gives 1 less in each region (minimum 0). Recruiting costs +1 Provision per warrior. |
| 2 Fimbulwinter | Gathering is halved (rounded down). Expeditions cost 2 Provisions per warrior instead of 1. Open-ocean crossings are forbidden. Ports produce no Fish. |
| 3 Ragnarök | The game ends at once; normal scoring. |

This is the "rare but real" behaviour the specification asks for. A peaceful game never gets near 18. A war-heavy game with an elimination and a Crusade can get there:

- example: 2 eliminations (+6), 6 captures (+6) and a Crusade (+7) make 19;
- Christianisation (−5) would pull it back to 14.

---

## 5. What this needs from systems that do not exist yet

| Needed for | Missing system | Proposal |
|---|---|---|
| Crusade longboat and raid points | Sea combat, raids (OPEN-032) | Count land captures now; add the rest when those exist |
| Crusade support, sides | Diplomacy | A minimal "support / join / oppose" choice only, built with the Crusade |
| Ragnarök catastrophic cards | General Event deck (50 cards) | Leave a hook; build with General Events |
| Alliance-breaking trigger | Alliances | Leave a hook |

## 6. Proposed build order

1. **Ragnarök track and stages.** Every trigger it needs already exists: eliminations and captures. It is shown on screen, and its stage effects are applied.
2. **Christian lands, the influence track, Send Envoys, Christianisation, the final round and conversion.**
3. **Crusade** with land contributions and the minimal support, join and oppose choice.
4. Later, with their own systems: General Events (including the catastrophic cards), raids, sea combat and alliances.
