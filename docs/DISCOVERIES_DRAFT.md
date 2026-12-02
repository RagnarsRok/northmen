# NORTHMEN — Discoveries, Draft 0.1

**Status:** Recommendation for review, 2 December 2026. Nothing here is approved. All numbers are provisional.

**Basis (Confirmed):** D-006 — the full geography is visible, and exploration reveals hidden opportunities or information.

**Problem it solves:** in every simulated and observed game, the North Atlantic stays empty. Iceland, Greenland and the islands are reachable only by sea, and a territory there is worth no more than one next door. The crossing costs Provisions for the worst-case surcharge and risks a Voyage Event. Discoveries give those voyages a reason.

---

## 1. How it works (proposal)

**Discovery sites.** The nine territories of the two remote regions:

| Region | Sites |
|---|---|
| Greenland & North Atlantic Isles | Greenland East, Greenland West, Faroe Islands, Shetland, Orkney |
| Iceland | West Iceland, North Iceland, East Iceland, Reykjavík & Southwest |

**Setup:**
- Shuffle the Discovery deck (16 tokens, §2).
- Place one face down on each of the 9 sites. The other 7 go back to the box unseen, so nobody knows exactly what lies out there.
- Digital: the same, hidden by the game.

**Claiming a Discovery:**
- The first clan to **gain control** of a site takes its token, reveals it and applies it at once.
- Control comes after the clan's warriors have held the territory for a full turn (O-002). A boat that only passes by gets nothing.
- The token is then removed from the game.
- Each site gives its Discovery only once.

**Why on control, not on landing:** the clan must commit warriors and hold the land for a turn, so it cannot just touch the coast and sail on. It also fits the existing control rule, so nothing new needs to be learned.

**Physical edition:**
- 16 small square tokens with a common back, for example a compass rose or a raven.
- Placed on printed site markers on the board.

---

## 2. The Discovery deck (16 tokens)

Effects are deliberately simple: one-off gains, or one permanent bonus for the territory. Historical notes explain the flavour and do not claim any specific event.

| # | Discovery | Effect | Tokens | Historical basis |
|---|---|---|---|---|
| D1 | Walrus Ivory | +3 Silver | 2 | Walrus ivory from Greenland was a prized Norse export |
| D2 | Driftwood Shore | +4 Timber | 2 | Iceland and Greenland had few trees; settlers relied on driftwood |
| D3 | Bird Cliffs | +4 Provisions | 2 | Seabird fowling was a staple on the Faroes and in Iceland |
| D4 | Rich Fishing Grounds | This territory produces +1 Fish every round, permanently, while you control it | 2 | North Atlantic fisheries |
| D5 | Bog Iron | +3 Iron | 1 | Bog-iron working is attested in Viking-Age Iceland |
| D6 | Gyrfalcons | +2 Silver and +1 VP (kept) | 1 | Icelandic and Greenland falcons were gifts fit for kings |
| D7 | Saga of the Voyage | +1 VP (kept) | 2 | The settlement voyages became saga material |
| D8 | Sea Charts | Draw 2 Bonus Cards | 1 | Seafaring knowledge (gameplay abstraction) |
| D9 | Settlers Join You | +2 warriors in this territory | 1 | Families followed the first settlers |
| D10 | Ruins of the Papar | +1 Christian influence | 1 | Irish hermit monks (papar) were reported in Iceland before the Norse settlement |
| D11 | Empty Shore | Nothing | 1 | Not every voyage pays |

Totals: 16 tokens; average value roughly 2.5 resources or about 0.6 VP each.

---

## 3. Expected effect and balance questions

- **Value per site:** about 0.6 VP plus the territory's 1 VP. An Iceland or Greenland foothold now pays for the crossing. Regional control (2 VP for 2+ territories) is an additional draw.
- **Snowball risk:** low. Each token is one-off and small, and the remote regions are far from every start.
- **Rogaland and Trøndelag** sit nearest the North Atlantic crossings, which may also help them catch up with Finland and Jutland (§6 of the simulation report).
- **Iceland's ocean crossing** may still be too punishing. If simulations show it stays empty, the next lever is a smaller worst-case surcharge for the Faroes–Iceland route.

---

## 4. Decisions needed

1. **Mechanism:** hidden tokens on the 9 remote sites, claimed on first **control**. Approve?
2. **Sites:** the 9 territories of Iceland and Greenland & North Atlantic Isles. Add others? Candidates: Western Isles & Argyll, Gotland, Öland.
3. **Deck:** the 16 tokens in §2. Approve, or adjust effects and counts?
4. **Unused tokens:** 7 go back to the box unseen. Approve?

If approved, I will:
- build the deck and the claim rule into the engine;
- show unrevealed sites on the map;
- teach the computer player to value them;
- re-run the simulations to check that Iceland and Greenland start to get settled.
