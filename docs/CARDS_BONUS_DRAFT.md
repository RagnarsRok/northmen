# NORTHMEN — Bonus Card Catalogue, Draft 0.1

**Status:** Approved for playtesting 1 December 2026 (D-055). Implemented in the digital prototype. All numbers remain provisional until playtested.

**Implementation notes:** Skilled Navigator applies the more favourable of the two Voyage Events automatically (no choice dialog yet). In hot-seat play the defender's Shield Wall and Ambush cards are offered in the battle panel, so they are visible to the attacker.

**Draw rule (D-054, 1 Dec 2026):** actions are always free to choose; each clan draws **1 Bonus Card at the end of its turn**.

**Rules these cards follow (§9, confirmed):** one shared deck; each card enhances an existing action and never replaces it; at most one card per action (no stacking); single use unless a duration is stated; cards drawn this turn cannot be played this turn; hand limit 7; a card overrides a core rule only where it says so (rule hierarchy 1).

**Deck:** 19 card types, 45 cards in play (47 before Swift Carts was withdrawn on 2 Dec 2026).

| # | Card | Played with | Effect | Copies |
|---|---|---|---|---|
| **Movement** |||||
| B01 | Forced March | March | The army may move up to **4** territories instead of 3 (exception to D-048). | 3 |
| B02 | Supply Train | March or Sail | This expedition costs **no Provisions**. ⚠ Saves only 1 Provision since D-064 (1 per army); effect to review. | 3 |
| B03 | Fair Winds | Sail | The longboat may follow up to **7** coastal links instead of 5 (exception to D-048). | 3 |
| B04 | Skilled Navigator | Ocean crossing | Draw **2** Voyage Events, choose which one applies, discard the other. | 2 |
| **Battle** (attacker, own turn) |||||
| B05 | Battle Fury | Battle round | **+1** to your highest die this round. | 3 |
| B06 | Berserkers | Battle round | Roll **one extra die** this round, up to 4 (exception to D-014). | 2 |
| B07 | Siege Engineers | Battle against a settlement | The settlement's defence bonus is **1 lower** (minimum 0) for this whole battle (D-056; was "0"). | 2 |
| B08 | Plunder | Capturing a settlement | Take up to **3 Silver** from the defender's stores in that region. | 2 |
| **Building** |||||
| B09 | Master Builders | Build Outpost or Upgrade | Costs **1 less of each resource** (minimum 0). | 3 |
| B10 | Shipwrights | Build longboat | Costs **1 less Timber and 1 less Silver**. | 2 |
| B11 | Harbour Masons | Build port | **No rival surcharge** and 1 less Timber. | 2 |
| **Recruitment** |||||
| B12 | Call to Arms | Recruit | Recruit **1 warrior beyond** this settlement's capacity this turn (still paid for). | 3 |
| B13 | Mercenaries | Recruit | Pay **2 Silver** per warrior instead of 1 Provision + 1 Silver. | 2 |
| **Economy** |||||
| B14 | Bountiful Harvest | Gather | **+1 extra** of each resource type gathered. | 3 |
| B15 | Market Day | Gather | Also exchange Fish for Silver at 2 : 1, up to 3 Silver (D-065: Transport removed). | 3 |
| B16 | Hidden Hoard | Gather | Also gain **2 Silver** in your main settlement's region (a Silver source). | 2 |
| B17 | Swift Carts | — | **Withdrawn** (D-065: Transport no longer exists). Out of the deck until a new effect is approved. Rejected 2 Dec 2026: gather from a 1-territory region (now the base rule, D-066), build without a warrior, recruit at another settlement. | 0 |
| **Defence** (played during another clan's turn, explicitly permitted) |||||
| B18 | Shield Wall | Defending a battle round | **+1** to your highest defending die this round. | 3 |
| B19 | Ambush | Your territory is attacked | The attacker rolls **1 fewer die** in the first round. | 2 |
| | | | **Total** | **47** |

## Design notes
- **Silver:** B08, B15 and B16 give Silver its first income (OPEN-031); B13 offers an alternative use of it.
- **Fish:** B15 gives Fish a use (OPEN-034).
- **Rule exceptions:** B01, B03, B06 and B17 break a core rule on purpose and say so on the card.
- **Defence cards (B18, B19):** they need the defending clan to act during the attacker's turn. In hot-seat play the battle panel would ask the defender. These could be built in a second step.
- Not included on purpose: cards that give extra actions (they would replace actions, which §9 forbids) and anything touching diplomacy or endgames (not built yet).
