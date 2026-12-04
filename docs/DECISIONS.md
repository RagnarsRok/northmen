# NORTHMEN — Decision Register

## Status labels
- **Confirmed:** explicitly agreed.
- **Provisional:** direction agreed, numerical values/details remain subject to testing.
- **Open:** not decided.
- **Recommendation:** proposed, not approved.

## Confirmed decisions
| ID | Decision | Status |
|---|---|---|
| D-001 | 3–5 players; one player controls one clan | Confirmed |
| D-002 | Maximum normal game length: 15 rounds | Confirmed |
| D-003 | 2 actions initially; building the 2nd Outpost permanently unlocks 4 actions immediately: +2 actions that turn (revised 28 Nov 2026; previously "from next turn"). The 2 immediate cards were removed by D-054 | Confirmed |
| D-004 | ~~From Round 8, all clans receive 4 actions~~ | Superseded 28 Nov 2026: removed |
| D-005 | Endgame paths: Christianisation, Crusade, Ragnarök | Confirmed |
| D-006 | Full geography visible; exploration reveals hidden opportunities/information | Confirmed |
| D-007 | Resources: Timber, Iron, Provisions, Fish, Silver | Confirmed |
| D-008 | ~~Unlimited regional storage pools~~ | Superseded 2 Dec 2026 by D-065 (central stores) |
| D-009 | One primary and one secondary resource per territory | Confirmed |
| D-010 | Each port produces 1 Fish per round | Confirmed |
| D-011 | Longboats are transports, not warships | Confirmed |
| D-012 | Land and sea routes are separate networks | Confirmed |
| D-013 | D6 combat; simultaneous rolls; defender wins ties | Confirmed |
| D-014 | Attacker maximum 3 warrior dice; defender maximum 2 | Confirmed |
| D-028 | Combat dice are rolled simultaneously, sorted high-to-low and compared pairwise; defender wins ties | Confirmed |
| D-029 | Settlement contributes a separate modified defensive die, compared against the highest attacker die; it can inflict at most one additional casualty per round | Confirmed |
| D-030 | Settlement is the final defensive element and cannot be captured until all defending warriors are eliminated | Confirmed |
| D-031 | A settlement is overcome when the attacker wins its defensive comparison after the defending army is eliminated; no separate settlement health track | Confirmed |
| D-032 | Settlement Event resolution must leave at least one attacking warrior alive for control to transfer | Confirmed |
| D-033 | Attacker cannot voluntarily retreat after combat begins; defender cannot voluntarily retreat | Confirmed |
| D-034 | Defeated land army retreats to its entry territory; sea assault retreats to its Longboat | Confirmed |
| D-035 | Only army physically present defends a territory; multiple friendly armies cannot combine in defense | Confirmed |
| D-036 | Coordinated attacking armies form one force; attacker allocates its casualties among participating armies | Confirmed |
| D-037 | ~~One Provision per warrior per Military Expedition, regardless of distance~~ | Superseded 1 Dec 2026 by D-064 |
| D-038 | Land Military Expedition traverses connected, legally accessible land territories, ~~any number~~ at most 3 per expedition (D-048); surviving force may continue after victory within that limit | Confirmed (distance revised 29 Nov 2026) |
| D-039 | Armies may split during one expedition; each group may continue using the already-paid Provisions; a stopped group needs a new action to move again. A split group keeps the territories already moved toward the D-048 limit | Confirmed |
| D-040 | Friendly armies may merge; separate armies may coordinate an attack on one territory during one expedition | Confirmed |
| D-015 | Alliances do not automatically create war or require military assistance | Confirmed |
| D-016 | Shared Bonus Card deck; maximum 7 regular cards | Confirmed |
| D-017 | Initial General Event deck size: 50 | Provisional content size |
| D-018 | Initial Settlement Event deck size: 30 | Provisional content size |
| D-019 | Initial Voyage Event deck size: 20 | Provisional content size |
| D-020 | Highest total VP wins regardless of endgame path | Confirmed |
| D-021 | 5 Silver = 1 VP | Confirmed |
| D-022 | Engine tracks all game state and full chronological history | Confirmed |
| D-023 | Undo latest action only if no other player has acted since | Confirmed |
| D-024 | Engine enforces rules; legal actions/costs are shown | Confirmed |
| D-025 | Browser and desktop target; AI and online asynchronous multiplayer required | Confirmed product direction |
| D-026 | Autosave after every completed action; multiple save slots | Confirmed |
| D-027 | Automated rule tests and developer test mode required | Confirmed |

## Ownership and control
| ID | Decision | Status |
|---|---|---|
| O-001 | Settlement ownership and control of its territory are inseparable | Confirmed |
| O-002 | Ordinary territory control requires a warrior to remain one full turn | Confirmed |
| O-003 | Regional control requires at least one settlement, at least 2 controlled territories (added by D-052) and more controlled territories than any rival | Confirmed |
| O-004 | Tie for highest regional territory count means contested region | Confirmed |
| O-005 | Port in settlement territory transfers when settlement is captured | Confirmed |
| O-006 | Port in territory without settlement must be captured separately | Confirmed |
| O-007 | ~~Losing final settlement in a region causes loss of that clan's stored resources there~~ | Superseded 2 Dec 2026 by D-065 (capture spoils) |
| O-008 | Elimination requires no settlements and no warriors remaining | Confirmed |
| O-009 | Eliminated clan's assets become neutral; resources disappear | Confirmed |

## Open decisions
| ID | Question | Status |
|---|---|---|
| OPEN-023 | Starting conditions: main settlement level, starting warriors and starting resources. Prototype placeholders: Village, 3 warriors, 4 Timber / 2 Iron / 4 Provisions / 2 Fish / 3 Silver in the home region (`src/engine/setup.ts`) | Open |
| OPEN-024 | Exact timing of O-002 (one full turn to gain control). Prototype: occupation recorded at the end of the clan's turn, control at the start of its next turn if still unopposed | Open |
| OPEN-025 | When primary and port production happen. Prototype: at the start of each new round, from Round 2 | Open |
| OPEN-027 | Prototype battle limits: one attacking army per battle (coordinated attacks exist in the engine but not in the UI); a victorious army does not continue moving after the battle (D-038 allows it within the limit) | Open (implementation) |
| OPEN-029 | Elimination: what happens to territories an eliminated clan controlled without a settlement. Implemented as: they become uncontrolled (not neutral). Also: since elimination requires having no settlements (O-008), in practice only ports and longboats become neutral assets | Open |
| OPEN-030 | ~~Whether the game ends early when only one clan remains~~ | Resolved 1 Dec 2026 by D-049 |
| OPEN-028 | ~~Early-game balance: a clan could attack a rival's main settlement in Round 1~~ | Resolved 30 Nov 2026 by G-023 |
| OPEN-031 | Early economy, after gathering (1 Dec 2026 playtest, 3 clans gathering every action): Trøndelag and Finland built a longboat in Round 2. A Rogaland start produces only Provisions and Fish, so it has no Timber or Iron income at home and cannot build a longboat without expanding (Hordaland, next door, produces Timber). Silver still has no income source until trade, raids and events exist | Open |
| OPEN-033 | ~~Gathering can be repeated with every action~~ | Resolved 2 Dec 2026 by D-068 |
| OPEN-034 | Fish piles up (31 Fish by Round 11 in the playtest) because nothing in the current rules costs Fish. Its uses need defining | Resolved provisionally 1 Dec 2026 by D-063 (Fish may pay for Provisions) |
| OPEN-032 | Sea interactions not yet playable: attacking a longboat anchored on a hostile coast (M-007), boarding empty or neutral boats (M-008), capturing a docked boat by occupying the port (M-010), coastal raids, and Voyage Events with choices | Open (implementation) |
| OPEN-035 | ~~Final scoring: eliminated clans and victory~~ | Resolved 1 Dec 2026 by D-053 |
| OPEN-036 | ~~Regional control almost automatic at home~~ | Resolved 1 Dec 2026 by D-052 |
| OPEN-037 | ~~Siege Engineers too strong against developed settlements~~ | Resolved 1 Dec 2026 by D-056 |
| OPEN-038 | Base settlement defence: with no cards, 3v2 against a Village captures 33% and 4v2 47%, so attacks need about 2 : 1. Confirm in real playtests whether wars stall (links to D-029) | Open (playtest) |
| OPEN-039 | ~~Provisions scarcity~~ (simulations, report §5) | Resolved provisionally 1 Dec 2026 by D-063 and D-064 |
| OPEN-040 | The 4-action unlock (D-003) was reached by only about 3% of clans in simulations; with D-063 and D-064 about 40% (3–5 clans: 44%, 40%, 36%). Keep watching in human playtests | Open (watch) |
| OPEN-041 | ~~Exploration timing: separate action or on control~~ | Resolved 2 Dec 2026: Discoveries are revealed on first control, with no separate action; §2 amended (D-069) |
| OPEN-042 | ~~No regular Silver income~~ | Resolved 4 Dec 2026: market on every Gather (D-070) |
| OPEN-043 | ~~Settlement upgrade costs multiply by total development~~ | Resolved 5 Dec 2026: flat upgrade costs (D-071) |
| OPEN-021 | Port rival-presence surcharge amount (code placeholder: +1 Silver) | Open |
| OPEN-022 | Port defence bonus (+1 defensive die was discussed; not implemented, not approved) | Open |
| OPEN-001 | Regional control VP amount and final scoring condition. Provisional: 2 VP per region controlled at final scoring (D-051) | Provisional |
| OPEN-002 | Longboat VP achievements, repeatability and retention after ship loss | Open |
| OPEN-003 | Minimum warriors required for coastal raid | Open |
| OPEN-004 | ~~Christianisation eligibility for defensive victories/failed attacks~~ | Resolved provisionally 1 Dec 2026 by D-058: they give no influence |
| OPEN-005 | Exact elimination effect on Crusade-related tracker | Open |
| OPEN-006 | ~~Definition of established presence for gathering~~ | Resolved 1 Dec 2026 by D-050 |
| OPEN-007 | Neutral asset acquisition and interaction rules | Open |
| OPEN-009 | Whether/how split armies may regroup | Open |
| OPEN-010 | Terrain defensive modifiers | Open |
| OPEN-011 | Construction, upgrade, recruitment costs and capacities | Open |
| OPEN-012 | VP values except 1 VP per territory and 5 Silver = 1 VP. Provisional values for settlements, ports, regions and captures set by D-051; objectives, raids, maritime achievements, Christianisation bonus and endgame bonuses still open | Partly provisional |
| OPEN-013 | Endgame thresholds and exact tracker values | Open |
| OPEN-014 | Final map, territory assignments, resource assignments and port locations | Open |
| OPEN-015 | Final card lists and texts | Open |
| OPEN-017 | Precise round timing for settlement die while defending warriors remain, beyond the confirmed separate casualty comparison and last-defender rule | Open |

## Longboat and maritime decisions
| ID | Decision | Status |
|---|---|---|
| M-001 | Longboat construction costs 3 Timber, 1 Iron, 2 Provisions and 2 Silver | Confirmed |
| M-002 | Construct only at an owned port; separate action; maximum one longboat per port; available immediately; no extra garrison | Confirmed |
| M-003 | Maximum five warriors from the owner's single army per longboat; no mixed armies; army may split after disembarking | Confirmed |
| M-004 | Loading and unloading are part of a Military Expedition action | Confirmed |
| M-005 | Coastal movement may traverse ~~multiple~~ at most 5 connected coastal links in one Military Expedition (D-048); normal army Provisions; no Voyage Event | Confirmed (revised 29 Nov 2026) |
| M-006 | Longboats may anchor on any coastline, including hostile coastlines/ports; cannot anchor inland or remain in open ocean between turns | Confirmed |
| M-007 | Hostile anchorage is vulnerable to attack; victorious attacker captures boat and embarked defenders are eliminated | Confirmed |
| M-008 | Empty/abandoned boats are defenseless; capture requires a Military Expedition action and a warrior physically boarding the vessel | Confirmed |
| M-009 | Captured longboats immediately change owner; original home-port identity remains but does not restrict new owner | Confirmed |
| M-010 | Capturing a port does not alone transfer a docked boat; an enemy warrior must occupy the port territory, triggering capture | Confirmed |
| M-011 | Original owner may move a docked boat away only before the enemy occupation/capture occurs | Confirmed |
| M-012 | Eliminated player's longboats become neutral assets, not automatically destroyed | Confirmed |
| M-013 | Open-ocean connection draws one Voyage Event; adjustment range −5 to +5; final surcharge cannot be negative | Confirmed framework |
| M-014 | Player must afford maximum possible surcharge before committing; actual surcharge paid after event resolution | Confirmed |
| M-015 | Empty longboats pay no normal army Provisions but still pay ocean surcharge and draw events | Confirmed |
| M-016 | Voyage Events may offer choices and produce resource, route, shipwreck, diversion or other consequences | Confirmed design direction; card effects provisional |
| M-017 | Shipwreck destroys vessel and eliminates embarked warriors | Confirmed |
| M-018 | Base ocean surcharge values by route category | Open / provisional |
| M-019 | Final Voyage Event catalogue and card count beyond initial 20-card target | Open / provisional |

## Rule hierarchy
1. A card explicitly overrides a core rule when it states an exception.
2. More specific card instructions take precedence.
3. If equally specific card instructions directly conflict, the later card takes precedence.
4. Between a card and ongoing General Event, the most specific instruction takes precedence.
5. Compatible ongoing event effects both apply.
6. Uncovered situations use the closest existing rule; designers record a permanent clarification after the game.

## Change log
### Version 1.1
- Added approved Military Expedition, coordinated attack, casualty allocation, combat dice, settlement defense and retreat decisions.
- Corrected settlement defense: settlement is the final defensive element after defending warriors are eliminated; no two-point siege track.
- Recorded remaining combat timing clarifications as open rather than inventing behavior.

### Version 1.0
- Consolidated design decisions from Clusters 1–16.
- Separated confirmed decisions from provisional values and open questions.
- Established governance labels to prevent recommendations becoming rules accidentally.

Add new entries with unique IDs. Never silently overwrite a confirmed decision; record the change and rationale.

## Army movement implementation decisions (November 2026)

*Note (29 Nov 2026): the distance bullet below is limited by D-048 (at most 3 territories per expedition).*

- Military Expedition Provisions cost is 1 Provision per warrior, paid once before departure; this value remains provisional for balancing.
- Land movement may follow any number of connected land links in one expedition; there is no fixed distance limit.
- Enemy territorial control alone does not block movement. A hostile army or hostile settlement triggers an encounter and stops that group's movement pending combat resolution.
- Friendly armies may split and their groups may continue along separate routes using the original expedition payment. A group that stops cannot resume without a new Military Expedition action.
- Friendly armies may merge when they share an owner and location.
- Coordinated attacks from separate territories are resolved as one attacking force; casualties are allocated by the attacker. The combat orchestrator must preserve each contributing army's identity for casualty allocation and retreat.
- Coordinated attackers retreat together to one territory they entered from; sea-origin attacks retreat to their Longboat.
- Only the army physically present in a territory defends it. Settlement defense is a separate defensive die; it inflicts at most one additional attacker casualty per round. Defending warriors must be eliminated before the settlement becomes the final defensive element.
- A settlement continues rolling its defensive die against the highest attacking die after its defending warriors are eliminated. An attacker must have at least one surviving warrior after the Settlement Event resolves to retain control.
- After each combat round, the attacker chooses whether to continue. If the attacker stops, all surviving attackers withdraw to their entry territory; coordinated attackers withdraw together to one participating entry territory chosen by the attacker. This is the expressly approved between-round withdrawal exception to the earlier prohibition on retreat during an active combat round.

## Confirmed combat withdrawal clarification (12 November 2026)

- The attacker decides first after each combat round whether to continue.
- If the attacker stops, surviving attackers retreat immediately to the territory they entered the battle from.
- In a coordinated attack, surviving attackers retreat together to one of the participating entry territories chosen by the attacker.
- A sea-origin attacking force retreats to its Longboat.
- This is a between-round withdrawal rule; it does not permit retreat during an active combat round.

## Turn, card and port decisions (28 November 2026)

| ID | Decision | Status |
|---|---|---|
| D-047 | ~~Stop on entering uncontrolled territory; 1 Provision per warrior per territory or coastal link~~ | Withdrawn 29 Nov 2026, replaced by D-048 |
| D-048 | Movement limits: a land group enters at most 3 territories per Military Expedition; a longboat follows at most 5 coastal links per move; an open-ocean crossing is one connection per action. Provisions stay at 1 per warrior per expedition (D-037). Enemy control alone does not block movement | Confirmed (29 Nov 2026) |
| D-049 | The game ends immediately when only one clan remains; that clan wins (last clan standing) | Confirmed (1 Dec 2026) |
| D-050 | ~~Gathering: established presence in a region = controlling at least 2 territories there; gathering is also always allowed in the main settlement's region. One Gathering action collects 1 secondary resource from every controlled territory in every eligible region ~~ | Presence rule superseded 2 Dec 2026 by D-066 |
| D-051 | Provisional VP values (1 Dec 2026): Outpost 0, Village 1, Trading Post 2, Town 3; port 1; each controlled region 2 at final scoring; each enemy settlement captured 1 military VP (flat, kept). Final scoring after Round 15 with the §11 tie-breakers | Provisional balancing values |
| D-052 | Regional control also requires controlling at least 2 territories in the region (added to O-003) | Confirmed (1 Dec 2026) |
| D-053 | Eliminated clans are shown in final scoring but cannot win | Confirmed (1 Dec 2026) |
| D-054 | Bonus Cards (1 Dec 2026): actions are always chosen freely from the action list; Bonus Cards are optional enhancements played with a matching action (§9). Each clan draws exactly 1 Bonus Card at the end of its turn. Building the 2nd Outpost gives 2 extra actions only, no cards. "Action Cards" in older documents and in the code mean these Bonus Cards | Confirmed (1 Dec 2026) |
| D-055 | Bonus Card catalogue (`docs/CARDS_BONUS_DRAFT.md`): 19 card types, 47 cards, approved for playtesting. Timing: a card is chosen when the matching action is taken; battle cards are chosen before each roll; the defender may play Shield Wall (before any roll) and Ambush (before the first roll). Effect values remain provisional pending playtests | Provisional (approved for playtesting 1 Dec 2026) |
| D-056 | Siege Engineers (B07): the settlement's defence bonus is 1 lower (minimum 0) for the rest of the battle, replacing "bonus 0". A Town defends as a Trading Post and a Trading Post as a Village; an Outpost or Village drops from +1 to 0. Resolves OPEN-037 | Provisional (approved for playtesting 1 Dec 2026) |
| D-057 | Christian lands: the regions Ireland, England & Wales, Scotland and Continental Gateway represent the established Christian powers (§10). Kievan Rus is not a Christian land. Contact = a settlement or port in a Christian-land region; established Christian settlement = a settlement in a Christian-land territory owned since the start of the round | Provisional (approved for playtesting 1 Dec 2026) |
| D-058 | Christian Influence sources: new Diplomacy action Send Envoys (3 Silver, +1, requires contact); +1 at the end of each round per Village, Trading Post or Town owned in Christian lands; −1 when a settlement in Christian lands is captured. Defensive victories and failed attacks give nothing (closes OPEN-004 provisionally) | Provisional (approved for playtesting 1 Dec 2026); built 1 Dec 2026 |
| D-059 | Ragnarök track 0–18; Stage 1 Omens at 6, Stage 2 Fimbulwinter at 12, Stage 3 Ragnarök at 18 (game ends, normal scoring). Triggers: clan eliminated +3, settlement captured +1, Crusade +7, catastrophic General Event +2, alliance broken by attack +2, Christianisation −5, a round with no settlement captured −1. Omens: Gathering −1 per region (min 0), recruits +1 Provision. Fimbulwinter: Gathering halved per region, expeditions 2 Provisions per warrior, no ocean crossings, ports produce no Fish; the Omens recruit surcharge continues | Provisional (approved for playtesting 1 Dec 2026); built 1 Dec 2026 except the Crusade, General Event, alliance and Christianisation triggers |
| D-060 | Religion advantages after conversion: Christian clans gain +1 Silver per Trading Post or Town at production and may declare or join a Crusade; pagan clans recruit for 1 Provision per warrior with no Silver | Provisional (approved for playtesting 1 Dec 2026); built 1 Dec 2026 (Crusade part waits for the Crusade) |
| D-061 | Christianisation (§10): a Crusade can only be declared in the Christianisation final round, and adds 2 rounds. Threshold = 4 × the number of clans (12/16/20). The clan whose contribution reaches the threshold triggers it only if it has contributed at least 3 itself, owns a Trading Post or Town, has contact, and owns an established Christian settlement; otherwise a later qualifying contribution triggers it. The triggering clan scores 3 VP (kept as endgame VP). Implementation detail: triggered during a turn, the next round is final; triggered by end-of-round influence, the round then starting is final. The religion choice is made first in the final-round turn and costs no action. The final round replaces Round 15 as the last round, before or after it | Provisional (approved for playtesting 1 Dec 2026); built 1 Dec 2026 |
| D-062 | Crusade (§10): Declare Crusade is an action with no resource cost, only in the Christianisation final round, by a Christian clan with at least 6 warriors on the map and the formal support of one other clan. The draft's extra influence margin (threshold + 4) is dropped: Christianisation having triggered meets the shared-threshold requirement. Each other clan then chooses Join, Oppose or Neutral (any religion may join); neutral clans may join during the first additional round; a participant may withdraw to neutral, keeps its points for its former side, cannot rejoin. Points, only for captures from a clan on the other side, each target once: territory 1; settlement Outpost 1, Village 2, Trading Post 3, Town 4 (taking a settlement also takes its territory, so both score). The higher side total wins; committed winners score 3 VP + own points, a winner who withdrew only its points; a draw gives nothing; an eliminated clan's points no longer count (spec open item 5). Rewards are endgame VP. Ragnarök overrides the Crusade (no rewards) | Provisional (approved for playtesting 1 Dec 2026); built 1 Dec 2026 |
| D-063 | Fish may be spent in place of Provisions, 1 for 1, for any cost (recruiting, building, expeditions, ocean surcharges). Provisions are spent first, then Fish. Fish stays Fish otherwise (Market Day can still exchange it). Resolves OPEN-034 | Provisional (approved for playtesting 1 Dec 2026); built 1 Dec 2026 |
| D-064 | A Military Expedition costs 1 Provision per army taking part, whatever its size (2 in Fimbulwinter), replacing 1 per warrior (D-037). Applies to land and sea expeditions | Provisional (approved for playtesting 1 Dec 2026); built 1 Dec 2026 |
| D-065 | Central stores: each clan keeps one unlimited store of resources usable anywhere; production goes into it (territories still produce where they are; gathering presence and regional control unchanged). The Resource Transportation action is removed. Capturing a settlement takes 1 resource per settlement level (Outpost 1, Village 2, Trading Post 3, Town 4) from the loser's store, chosen by the attacker. Replaces D-008 and O-007. Cards: Market Day now plays with Gather only; Plunder and Hidden Hoard use the store; Swift Carts (B17) was withdrawn (replaced by D-067). Old saves are converted by adding up each clan's regional stores | Provisional (approved for playtesting 2 Dec 2026); built 2 Dec 2026 |
| D-066 | Gathering: one Gathering action collects 1 secondary resource from every territory the clan controls, in every region. No presence requirement (replaces D-050's "main settlement's region or 2+ territories"). Regional control for VP still needs 2+ territories (D-052) | Provisional (approved for playtesting 2 Dec 2026); built 2 Dec 2026 |
| D-067 | Bonus Card B17 is now **Envoy Train** (2 copies, played with Send Envoys): the embassy adds 2 Christian influence instead of 1. Replaces Swift Carts, which was withdrawn with Transport (D-065). Deck back to 47 cards | Provisional (approved for playtesting 2 Dec 2026); built 2 Dec 2026 |
| D-068 | A clan may Gather at most once per turn. Resolves OPEN-033 | Provisional (approved for playtesting 2 Dec 2026); built 2 Dec 2026 |
| D-069 | Discoveries (implements D-006): at setup, 16 Discovery tokens are shuffled and one is placed face down on each of the 9 remote sites (Greenland East, Greenland West, Faroe Islands, Shetland, Orkney, West, North and East Iceland, Reykjavík & Southwest). The other 7 are set aside unseen. The first clan to gain control of a site takes its token, reveals it and applies it at once. Tokens: Walrus Ivory +3 Silver (2); Driftwood Shore +4 Timber (2); Bird Cliffs +4 Provisions (2); Rich Fishing Grounds, +1 Fish every round for the territory's controller (2); Bog Iron +3 Iron (1); Gyrfalcons +2 Silver and +1 VP (1); Saga of the Voyage +1 VP (2); Sea Charts, draw 2 Bonus Cards (1); Settlers Join You, +2 warriors there (1); Ruins of the Papar, +1 Christian influence (1); Empty Shore, nothing (1). Details: `docs/DISCOVERIES_DRAFT.md` | Provisional (approved for playtesting 2 Dec 2026); built 2 Dec 2026 |
| D-070 | Market: every Gather may also sell goods for Silver at 2 : 1 (2 of any one of Timber, Iron, Provisions or Fish for 1 Silver), up to 2 Silver per Gather. The clan chooses which goods, after the gathered resources arrive. Bonus Card B15 Market Day now makes that Gather's market 1 : 1, up to 3 Silver (replaces "Fish for Silver at 2 : 1, up to 3"). Silver still scores 1 VP per 5. Resolves OPEN-042; chosen over trade towns, a fish-only market and 10 : 1 Silver scoring after simulations (`docs/PLAYTEST_2026-12-02_SESSION.md` §4–5) | Provisional (approved for playtesting 4 Dec 2026); built 4 Dec 2026 |
| D-071 | Settlement upgrades cost a flat base price per level, whatever the clan's total development: Village 3 Timber, 1 Iron, 2 Provisions; Trading Post 4 Timber, 2 Iron, 2 Provisions, 2 Silver; Town 5 Timber, 3 Iron, 3 Provisions, 4 Silver. Outpost costs still scale with total development. The Christianisation threshold stays at 4 per clan. Resolves OPEN-043; chosen over half scaling and a lower threshold (`docs/BALANCE_REPORT_UPGRADES_2026-12-04.md`) | Provisional (approved for playtesting 5 Dec 2026); built 5 Dec 2026 |
| D-041 | ~~At the end of every turn, a clan draws as many cards as its action allowance (2 or 4)~~. Unused actions expire (still in force) | Card draw superseded 1 Dec 2026 by D-054 |
| D-042 | Port construction requires control of the territory and at least one of the clan's warriors present there when building (revised 28 Nov 2026; replaces "no garrison required") | Confirmed |
| D-045 | ~~On the turn the 2nd Outpost is built, the clan draws 2 cards immediately and 4 at the end of that turn~~ | Superseded 1 Dec 2026 by D-054 |
| D-046 | The warrior-present requirement applies only to building Outposts and ports; settlement upgrades and longboat construction do not require a warrior | Confirmed |
| D-044 | Every settlement other than the main settlement counts as an Outpost for D-003, whatever its development level | Confirmed |
| D-043 | Port construction costs more when another clan has a settlement or port in the region (restates spec §3.5; amount open, see OPEN-021) | Confirmed rule; value open |

## Geography decisions (28 November 2026)

Source: the previous AI platform's handover audit of 28 November 2026. You chose not to confirm Layout 0.5 as the baseline yet, so every item below is **Provisional (pending review)** until you approve it, even where the handover described it as confirmed. Full details: `docs/GEOGRAPHY_AND_MAP_SPECIFICATION.md`.

| ID | Item | Status |
|---|---|---|
| G-001 | Geographical Master Layout 0.5: 66 playable territories in 17 regions, each region 3–5 territories, replacing the 45–50-region statement and the 68-territory drafts | Provisional (pending review) |
| G-002 | Iceland has four territories: West, North, East, Reykjavík & Southwest | Provisional (pending review) |
| G-003 | Greenland has two core territories (East, West); Faroe Islands, Shetland and Orkney are separate territories in the North Atlantic region | Provisional (pending review) |
| G-004 | North America (Helluland, Markland, Vinland) is an exploration theatre in a separate inset, outside the 66 core territories; mechanics open | Provisional (pending review) |
| G-005 | Fewer territories in England & Wales, Scotland and Ireland than in earlier drafts | Provisional (pending review) |
| G-006 | Territory borders are drawn by hand against real coastlines; automated Voronoi subdivision rejected as final geometry; land adjacency validated from actual polygons | Provisional (pending review) |
| G-007 | Ocean spaces are not territories; maritime routes connect coastal territories. Rivers create no movement routes (consistent with spec §2) | Provisional (pending review) |
| G-008 | Gnezdovo is a landmark within Smolensk; Vitebsk / Upper Dvina is the playable territory instead | Provisional (pending review) |
| G-009 | Whether "Option B" from earlier discussions is the same as Layout 0.5 | Open |
| G-010 | Greenland East and Greenland West represent the Norse Eastern and Western Settlements, both on Greenland's southwest coast, not the east and west halves of the island | Confirmed (28 Nov 2026) |
| G-011 | The former East Anglia territory is part of Mercia, giving Mercia a North Sea coast | Confirmed (28 Nov 2026) |
| G-012 | The former Cornwall territory is part of Wessex; Wessex takes over Cornwall's sea links | Confirmed (28 Nov 2026) |
| G-014 | Map connections Batch 1 (Scandinavia and Denmark) approved as listed in `MAP_CONNECTIONS_DRAFT.md`, including the four added sea routes (Østlandet–Rogaland/Jutland/Götaland, Finnmark–Troms, Gotland–Svealand, Svealand–Estonian Lands) and the Hordaland–Østlandet and Rogaland–Østlandet land links. Every land link remains subject to checking against the drawn borders | Confirmed (28 Nov 2026) |
| G-015 | Map connections Batch 2 (North Atlantic and Iceland) approved: Iceland land and coastal ring (West–North–East–Reykjavík & Southwest–West); Greenland East–Greenland West coastal only; one open-ocean route Greenland East–West Iceland; Faroe Islands–East Iceland open ocean only; Western Isles & Argyll and Connacht ocean routes to Reykjavík & Southwest; Orkney–Northumbria replaced by Orkney–Northern Scotland coastal; Faroe–Hordaland, Shetland–Møre, Orkney–Frisia (ocean) and Faroe–Shetland, Shetland–Orkney, Orkney–Western Isles & Argyll (coastal) retained | Confirmed (28 Nov 2026) |
| G-016 | Map connections Batch 3 (British Isles) approved as listed in `MAP_CONNECTIONS_DRAFT.md`: carried land and coastal links; former East Anglia routes moved to Mercia (Mercia–Frisia coastal, Rogaland–Mercia ocean); added Southern Ireland–Wales and Ulster–Southern Scotland coastal, Ulster–Southern Ireland land, east-coast chain Northern Scotland–Central Scotland–Northumbria–Yorkshire–Mercia coastal, Western Isles & Argyll–Northern Scotland coastal, Wessex–Flanders and Wales–Wessex coastal | Confirmed (28 Nov 2026) |
| G-017 | Map connections Batch 4 (Continental Gateway and Baltic) approved as listed in `MAP_CONNECTIONS_DRAFT.md`: Frisia–Mecklenburg coastal removed; Jutland–Frisia land and coastal (ocean duplicate dropped); Danish Isles–Mecklenburg coastal; Jutland–Saxony land; Curonian Lands–Gotland coastal; Rugia–Jutland replaced by Rugia–Danish Isles coastal | Confirmed (28 Nov 2026) |
| G-018 | Map connections Batch 5 (Rus) approved as listed in `MAP_CONNECTIONS_DRAFT.md`: carried Rus links; added Estonian Lands–Pskov, Liv Coast–Pskov, Semigallia–Polotsk, Staraya Ladoga–Belozero and Chernihiv–Pereiaslav land links; Novgorod–Belozero kept; no Volhynia link to Prussia or Pomerania | Confirmed (28 Nov 2026) |
| G-019 | Territory terrain, primary and secondary resources and port sites for the 66 territories, as listed in `MAP_TERRITORY_ATTRIBUTES_DRAFT.md` (carried from Placement Draft 1.5, with the four new Iceland territories). Values remain open to balancing | Confirmed (28 Nov 2026) |
| G-020 | Port sites: added Østlandet, Yorkshire, West Iceland, East Iceland and Reykjavík & Southwest; Staraya Ladoga removed (no sea links). 36 port sites in total | Confirmed (28 Nov 2026) |
| G-021 | Iron primary in Østlandet, Värmland, Saxony, Pomerania and Smolensk (primary and secondary swapped) to fix Iron scarcity: 6 Iron-primary territories instead of 1 | Confirmed (28 Nov 2026) |
| G-022 | Starting territories are drawn at random, one per clan, from a fixed pool in different regions. ~~Pool: Hordaland, Trøndelag, Svealand, Götaland, Jutland~~ (pool replaced by G-023) | Confirmed (28 Nov 2026) |
| G-023 | Starting pool replaced (30 Nov 2026): Trøndelag, Rogaland, Götaland, Jutland, Finland. Every pair is at least 4 land moves apart, so no clan can reach another's home in one march. Svealand cannot be a start (within 3 of Norway and Götaland); Finland is included as a start despite not being a Norse homeland. Sea routes are not covered by the spacing rule. Resolves OPEN-028 | Confirmed (30 Nov 2026) |
| G-024 | Starting pool revised (2 Dec 2026): Trøndelag, Rogaland, **Estonian Lands**, Jutland, Finland. Estonian Lands replaces Götaland, which was crowded in southern Scandinavia. In 5-clan simulations the win rates by start narrow from 4–60% to 8–36%, and in 4-clan games from 4–62% to 17–36% (`docs/PLAYTEST_SIMULATED_2026-12-02.md` §6). The 4-move spacing of G-023 still holds. An Estonian start is a gameplay abstraction | Provisional (approved for playtesting 2 Dec 2026); built 2 Dec 2026 |
| G-013 | Landscape board composition (North Atlantic left, Scandinavia centre, British Isles lower-left, Baltic and Rus right). An earlier workbook recorded it as approved; on 28 Nov 2026 you chose to keep it as a recommendation | Recommendation |

## Art direction (28 November 2026)

All proposed art direction (Ortelius-inspired cartography, parchment treatment, palette, Norse ornamentation, map composition) is a **Recommendation** only, by your decision of 28 November 2026. See `docs/ART_DIRECTION.md`.

### Version 1.2 change log
- D-003 revised (immediate unlock with 2 extra actions and 2 immediate cards); D-004 superseded; D-041 to D-043 added.
- Geography items G-001 to G-009 and OPEN-021 and OPEN-022 added. D-042 revised and D-044 to D-046 added after your answers the same day.

