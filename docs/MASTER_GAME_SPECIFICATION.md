# NORTHMEN: The Viking Age
## Master Game Specification — Version 1.2

**Status:** Consolidated design baseline  
**Authority:** Confirmed decisions are authoritative. Provisional values and open decisions are not implementation-ready.

## 1. Game overview

NORTHMEN is a 3–5 player strategy game inspired by the Viking world. Each player leads a clan competing through territorial control, settlement development, resource management, exploration, trade, military expeditions, maritime activity and diplomacy.

Three alternative endgame paths:
1. **Christianisation** — diplomatic, cultural and economic transformation.
2. **Crusade** — military endgame available to Christian clans.
3. **Ragnarök** — shared catastrophic endgame that immediately ends the game.

### 1.1 Game length and actions
- Maximum normal game length: 15 rounds.
- Each clan starts with 2 actions per turn.
- Building a clan's second Outpost permanently unlocks 4 actions **immediately**: the clan gains 2 extra actions in that same turn. Every later turn has 4 actions. (Revised 28 November 2026, D-003; the extra cards were removed on 1 December 2026, D-054.)
- The former Round 8 rule (every clan receives 4 actions from Round 8) has been removed (D-004, superseded 28 November 2026).
- Unused actions expire.
- If no endgame has triggered by the end of Round 15, final scoring follows the normal final round.
- Special endgame procedures already underway take precedence over the normal Round 15 limit. Ragnarök ends the game immediately.

## 2. Map and geography

The map covers Scandinavia, the British Isles, Iceland, the Faroe Islands, Greenland, the Baltic, parts of continental Europe and Eastern Europe. A region is a group of territories; regional control, storage and production depend on that grouping.

**Scale (Provisional, under review):** The working geography is Geographical Master Layout 0.5: 66 playable territories in 17 regions, each region containing 3–5 territories. It replaces the earlier "approximately 45–50 regions" statement and the 68-territory drafts, but has not yet been confirmed as the baseline. Names, borders, adjacency, resources, ports and starting positions remain provisional or open. The full register and map rules are in `docs/GEOGRAPHY_AND_MAP_SPECIFICATION.md`.

Each territory has one dominant terrain type, one primary resource and one secondary resource. Terrain types: Forest, Mountains, Farmland, Coastal, Marshland, Open Plains and Arctic/Tundra.

Terrain provides defensive combat modifiers; exact values are open. Terrain does not affect movement distance in the initial ruleset and does not modify a settlement defensive die. Rivers are geographical features only.

Land routes and sea routes are separate networks. Coastal routes form a predefined connected network. Open-ocean routes are predefined direct connections and carry a fixed surcharge by route category. Each open-ocean connection draws one Voyage Event Card; coastal routes do not.

The complete geography is visible from the beginning. Exploration reveals hidden opportunities: a remote site's face-down Discovery is revealed and taken by the first clan to **gain control** of that site, with no separate action (D-069; OPEN-041 resolved 2 December 2026). Discoveries may award resources, cards, warriors or VP.

Starting territories are randomly selected from eligible regions. No two clans start in the same region. Starting positions need sufficient connections and reasonably balanced advantages.

## 3. Settlements, territories and regional control

### 3.1 Settlement development
Development sequence: **Outpost → Village → Trading Post → Town**.

- Each clan starts with one main settlement; other clan settlements are Outposts.
- Outposts require resources and at least one stationed warrior.
- No fixed maximum number of Outposts has been established.
- Outposts cannot be built in a territory containing another clan's settlement.
- Only the territory owner may upgrade.
- Upgrades are sequential, immediate and do not require warriors.
- Increased production applies from the next applicable production phase.
- Outpost costs increase with the clan's total settlement development. Upgrades cost a flat base price per level, whatever the development: Village 3 Timber, 1 Iron, 2 Provisions; Trading Post 4 Timber, 2 Iron, 2 Provisions, 2 Silver; Town 5 Timber, 3 Iron, 3 Provisions, 4 Silver (D-071, 5 December 2026, provisional).
- Upgrades from Trading Post onwards require Silver.
- Exact costs and production increments remain open.

The main settlement can be captured; its development level remains intact and ownership transfers. If lost, the clan may designate an existing Outpost as its new main settlement. Main settlement development is tracked on the Player Home Card.

### 3.2 Settlement defence
| Settlement | Defensive modifier |
|---|---:|
| Outpost | +1 |
| Village | +1 |
| Trading Post | +2 |
| Town | +3 |

The modifier applies to one settlement defensive die, not extra warrior dice. An empty settlement still has one defensive die plus its modifier.

### 3.3 Territorial control
Settlement ownership and control of its territory are inseparable. A hostile army entering a territory with a settlement triggers military confrontation. Capturing the settlement conquers the territory.

For ordinary territories without settlements:
- One warrior can establish control by remaining for one full turn.
- The occupation period begins immediately.
- Leaving before the full turn ends the claim.
- Once secured, control persists without a stationed warrior until another clan takes over.
- Passing through without leaving a warrior does not transfer control.

Capturing an existing Village, Trading Post or Town requires the attacker to draw a Settlement Event Card. Capturing an Outpost does not.

### 3.4 Regional control
A clan qualifies as regional controller when it owns at least one settlement in the region, controls **at least 2 territories** there (D-052, 1 December 2026), and controls more territories there than any rival. A tie for the highest territory count makes the region contested; neither clan receives the regional bonus. Regional control changes immediately when territorial control changes. Exact regional VP bonus and final scoring conditions remain open.

### 3.5 Ports
Ports are independent assets and may be built without settlements.
- Only designated coastal territories are eligible.
- The clan must control the territory and have at least one warrior present there when building (D-042, revised 28 November 2026). The warrior does not need to stay afterwards.
- Ports have one fixed level and produce 1 Fish per round.
- Ports enable their owner to build longboats.
- Maximum 1 longboat per owned port.
- Multiple ports per clan are allowed.
- Port construction costs more if another clan has a settlement or port in the region.

Port ownership is independent of territorial control unless the port itself is captured. A port in a settlement territory transfers when that settlement is captured. A port in a territory without a settlement must be captured separately.

## 4. Resources and economy

Five resources: **Timber, Iron, Provisions, Fish and Silver**.

- Every territory has one primary and one secondary resource.
- Primary production: 1 unit per territory automatically each round.
- Secondary production: 1 unit per eligible territory when gathering.
- One Gathering action collects 1 secondary resource from **every territory the clan controls**, in every region (D-066, 2 December 2026; replaces the "established presence" rule of D-050)
- A clan may Gather at most **once per turn** (D-068, 2 December 2026)
- **Market (D-070, 4 December 2026):** with each Gather, a clan may also sell 2 of any one of Timber, Iron, Provisions or Fish for 1 Silver, up to 2 Silver. It chooses the goods after the gathered resources arrive. The Market Day card (B15) makes that Gather's market 1 : 1, up to 3 Silver.
- Settlement development increases production in the territory containing the settlement, for both primary and secondary resources.
- Main settlement gives an additional small production bonus.
- Each port produces 1 Fish per round.
- Silver is not territorial production; it comes from trade (the market, D-070), raids, events and other defined rewards.
- Captured territorial production transfers next round.

**Central store (D-065, 2 December 2026; replaces regional storage, D-008):**
- Each clan keeps one unlimited store of resources, usable anywhere on the map.
- Territories still produce where they are, gathering covers every controlled territory (D-066), and regional control still scores.
- Production simply goes into the clan's store.
- Capturing a settlement takes 1 resource per settlement level (Outpost 1, Village 2, Trading Post 3, Town 4) from the loser's store, chosen by the attacker. This replaces the loss of regional stores (O-007).
- If a clan is eliminated, all its remaining resources disappear.

~~Resource Transportation action~~ (removed 2 December 2026 by D-065: with one central store there is nothing to move).

## 5. Construction and recruitment

- Outposts require resources and at least one stationed warrior.
- Upgrades are sequential; only the territory owner may upgrade.
- Ports are independent and have one fixed level. Building one requires controlling the territory and having a warrior present (D-042).
- Longboats require an owned port and resources.
- Warriors can be recruited at any owned settlement; no existing garrison is required.
- Each warrior costs both Provisions and Silver, at the same cost regardless of location.
- Recruitment capacity depends on settlement development and available resources.
- Unused capacity resets each turn.
- Multiple settlements may recruit during one Recruitment action.
- Stationary warriors consume no Provisions.
- Exact costs and capacities remain open.

## 6. Movement, logistics and maritime system

### Land movement
One Military Expedition action lets an army move **at most 3 territories** along connected land links (D-048, 29 November 2026). Armies may stop partway and split; a split group keeps the territories already moved toward its limit. Provisions are paid before departure and depend neither on distance nor on army size: 1 Provision per army taking part (D-064, provisional; replaces 1 per warrior, D-037). Fish may be spent in place of Provisions (D-063). Stationary warriors consume none.

### Passage
Passage through another clan's territory may require permission. The owner may allow or deny it; passage is free. If denied, the army must route around or force passage through military confrontation. Passing through does not establish control. Settlement territories require permission. Allies have unrestricted passage through allied territories, including settlements.

Neutral clans may allow or deny passage to either side of a war without becoming involved. They cannot let belligerent armies use their settlements as temporary bases, but may trade or gift resources to either side.

### Longboats and sea routes
There is one ship type: the Viking longboat. It transports warriors and their Provisions and is not a warship. A longboat carries a maximum of five warriors belonging to one owner army at a time; two armies cannot share one vessel during a voyage. Warriors may split into separate armies after disembarking. Provisions are deducted from the player's regional resource pool rather than tracked as physical cargo.

**Construction (confirmed):** A player may construct a longboat at a port they own, as a separate action, at a cost of 3 Timber, 1 Iron, 2 Provisions and 2 Silver. A port supports a maximum of one longboat. The vessel is available immediately, and no additional warrior garrison is required. The longboat retains its original home-port identity after capture, but that identity does not restrict its new owner's operations.

**Loading and coastal movement (confirmed):** Loading and unloading are part of a Military Expedition action. A longboat is required to transport warriors over sea routes. Coastal movement follows the predefined connected coastal network. In one Military Expedition action a longboat may follow **at most 5 coastal links** (D-048). Normal army-size Provisions are paid once; coastal movement draws no Voyage Event. An open-ocean crossing is a separate action of one connection. Empty longboats may also move independently and pay no normal army Provisions cost.

**Anchorage (confirmed):** At the end of a turn, a longboat must be docked at a port or anchored in a coastal territory. It cannot remain in open ocean between turns or anchor in inland territory. Any coastline is a valid anchorage, including hostile coastlines and hostile ports; anchoring does not grant territory or port ownership. Longboats anchored in hostile territory can be attacked. Docking is recorded separately from coastal anchorage.

**Open-ocean voyages (confirmed framework; base values provisional):** Open-ocean routes are predefined connections. Each connection draws one Voyage Event. The event can adjust its connection's Provisions surcharge by −5 to +5; the final surcharge for a connection cannot fall below zero. Before committing, the player must have enough Provisions for the normal army cost plus the maximum possible surcharge for every planned open-ocean connection. The actual cost is paid after event resolution. Empty vessels pay no normal army cost but still pay applicable ocean surcharges and draw Voyage Events. Exact base surcharges by route category remain unresolved/configurable.

**Voyage Events (confirmed design direction; catalogue provisional):** The initial deck target remains 20 cards and is expandable. Events may be favorable, dangerous, neutral, discovery-based, encounter-based, tragic or legendary. Events may adjust costs, divert or strand a vessel at another coast, grant resources, cause shipwreck or offer player choices with explicit consequences. Choice-based cards require a valid choice; event consequences cannot be ignored. Shipwreck destroys the vessel and eliminates its embarked warriors. Final card list and individual effects remain provisional.

**Capture and destruction (confirmed):** A longboat anchored on a hostile coast may be attacked using the normal combat system. If the attacker wins, the vessel changes ownership and the defeated crew is eliminated because it cannot retreat into open ocean. Empty vessels are defenseless. An abandoned/neutral vessel is captured by a Military Expedition action in which a warrior physically boards it; merely occupying its territory or coastline is insufficient. A captured vessel is immediately usable by its new owner. Its original home port remains recorded but does not restrict operation. Capturing a port does not by itself transfer a docked longboat: an enemy warrior must occupy the port territory, at which point the docked vessel is captured. The original owner may move it away only before capture occurs. Eliminating a clan does not destroy its longboats; its vessels become neutral assets. Event Cards may destroy longboats.

## 7. Combat and raiding

### Core combat

**Warrior dice (confirmed):**
- Standard D6. Each warrior contributes one die, up to the applicable maximum.
- Attacker rolls up to 3 warrior dice; defender rolls up to 2.
- Both sides roll simultaneously; sort each side highest to lowest.
- Compare highest against highest, then second-highest against second-highest.
- Defender wins ties. Each lost comparison causes one warrior casualty.
- When multiple attacking armies coordinate, they form one attacking force for dice limits and combat resolution. The attacker chooses which participating army loses each attacking casualty.
- Only the army physically present in a territory defends it; separate friendly armies in other territories do not join the defense.

**Settlement defence (confirmed):**
- A settlement contributes one separate defensive die with its level modifier: Outpost +1, Village +1, Trading Post +2, Town +3. This is not an additional warrior die and does not count against the defender's two-warrior-dice limit.
- The settlement die is compared separately against the highest attacking warrior die. If the settlement wins the comparison, the attacking force loses one additional warrior, at most one casualty from the settlement per round.
- A settlement and its defending army participate in the same battle. The settlement remains the final defensive element: it cannot be captured while defending warriors remain. Once all defending warriors are eliminated, the settlement continues rolling its defensive die against the highest surviving attacking warrior die. If the settlement wins, the attacker loses one warrior; if the attacker wins, the settlement is overcome.
- A settlement has no separate health track. Even one surviving attacker can overcome it. If the final attacking warrior is eliminated first, the settlement remains with its original owner.
- Settlement capture requires at least one attacking warrior to survive the Settlement Event Card resolution. If the event eliminates the final attacker, control does not transfer.

**Combat continuation and retreats (confirmed, with one timing clarification open):**
- The attacker cannot voluntarily retreat once combat has begun. The defender cannot voluntarily retreat.
- A defeated land army with survivors retreats to the territory from which it entered the battle. A force attacking from the sea retreats to its Longboat.
- Coordinated attacking armies retreat together as one force.
- If both warrior forces are eliminated, territorial ownership remains unchanged.
- Victorious surviving attackers may continue their already-paid Military Expedition.
- The attacker is recorded as choosing whether to continue after a round, before the defender's decision; however, the exact meaning/effect of choosing not to continue is unresolved because voluntary retreat has been ruled out.

### Raiding
Raiding is a naval-only economic action. Targets are accessible coastal enemy settlements, Outposts and ports. Inland settlements cannot be raided directly. No friendly port is required in the target region. Own assets cannot be raided.

Only Provisions and Silver can be stolen. The attacker chooses the combination, limited by defender holdings.

Provisional rewards: major success 3 resources; moderate success 2; failure 0. If only one comparison occurs, a win grants 2 and a loss 0. Failed-raid casualty details and minimum warrior requirement remain open.

A successful raid must return to its original departure port or another friendly port if the original is captured. After an unsuccessful raid, the longboat remains exposed at the target coast. The defender may attack during its turn. If not attacked, raiders may move away on their next turn. If attacked, normal combat applies; surviving raiders still wait until their next turn to move.

Each target may be raided once per turn and each longboat once per turn. A failed raid counts against the target restriction. Multiple longboats may raid different targets if enough actions exist. Raiding an ally immediately breaks the alliance between the pair.

## 8. Trade, diplomacy and alliances

Trade is direct between two clans, with no central market. It occurs during the active player's turn. One Diplomacy action can encompass multiple trades or gifts with different clans. All five resources are tradable; quantities and exchange rates are negotiated freely. Transfers are immediate and simultaneous. Either party may refuse. No formal future debts or promises.

Gifts are voluntary, unconditional and immediate. No fixed quantity limit beyond holdings. Transferred resources become the recipient's property. Trade and gifts are permitted between allies, enemies and neutral clans.

Alliances may contain two or more clans; a clan may belong to multiple alliances. All current members must agree to invite a new clan, and the invitee must accept. Alliances have no fixed duration. A clan may leave during its own turn without notice, permission or action cost. Expulsion requires agreement of all other members. Remaining alliance membership continues after a member leaves or is expelled.

Raiding an ally or combat between allies immediately breaks the alliance between the involved pair. Larger alliances otherwise continue. Mere passage or positioning does not break an alliance. No automatic betrayal bonus or penalty.

Allies may station warriors in one another's territories with permission. Warriors retain their original ownership and command and do not transfer control. They may help defend the host and contribute normal defensive dice; settlement modifiers do not change. Assistance is voluntary. No joint offensive expeditions: one clan controls an offensive expedition during its own turn. Combat is initiated and resolved during the attacking player's turn.

Neutral clans may trade/gift and allow/deny passage but cannot provide settlements as temporary bases for belligerent armies.

## 9. Cards and events

### Bonus Cards
- One shared deck and discard pile.
- Cards enhance existing actions; they do not replace actions.
- Actions are always chosen freely from the list of actions; no card is needed to take one. Bonus Cards are optional: one may be played with a matching action to enhance it (D-054).
- At the end of each turn the clan draws **1 Bonus Card**, whatever its action allowance (D-054, 1 December 2026; replaces the 2–4 card draw of D-041 and D-045).
- Newly drawn cards cannot be played that turn.
- Maximum 7 regular cards in hand; Objective Cards excluded.
- Cards may be played during another player's turn if explicitly permitted.
- Unlimited cards per turn if each affects a different action; no stacking multiple cards on one action.
- Single-use or explicit duration.
- Voluntary discards are free during own turn.
- Discard pile is public.

### Objective Cards
- Each clan starts with 2.
- Additional cards through actions, achievements or events.
- Easy, medium and difficult.
- Secret unless voluntarily revealed.
- Completed objectives award VP at endgame.
- Some objectives are exclusive; others can be completed by multiple clans.
- Voluntary discard free during own turn; no cap on completed objectives.

### Event decks
- General Events: initial 50 cards; one at beginning of each round.
- Settlement Events: initial 30 cards; mandatory blind draw when capturing existing Village, Trading Post or Town; none for founding or capturing Outpost.
- Voyage Events: initial 20 cards, expandable; one per open-ocean connection, none for coastal routes.

General Events may be historical, political, economic, environmental, military or religious; global or targeted. Durations are explicit. Effects overlap unless instructions conflict. Each card defines timing; beginning of round is default. Discard piles are public, remaining decks hidden. Reshuffle when exhausted unless specified.

### Rule hierarchy
1. A card explicitly overrides a core rule when it states an exception.
2. More specific card instructions take precedence.
3. If equally specific card instructions directly conflict, the later card takes precedence.
4. Between a card and an ongoing General Event, the most specific instruction takes precedence.
5. Compatible ongoing event effects both apply.
6. Permanent interpretations are recorded in the official rulebook.

## 10. Endgame paths

### Christianisation
Requires sufficient diplomatic influence, sufficient settlement development, contact with an established Christian power through trade/diplomacy/alliance, and at least one established Christian settlement.

Any clan may initiate, regardless of religion. One shared Christian Influence Track exists; all clans may contribute. Reaching the threshold and satisfying prerequisites triggers Christianisation automatically. It cannot be reversed or prevented once triggered.

Finish the current round, then play one final round; all clans receive 4 actions in that final round. Each clan independently chooses to convert or remain pagan. The choice is permanent. Christian and pagan clans coexist; religious difference does not automatically cause war. They may fight, trade, gift and ally without religious restrictions. Both religions have distinct strategic advantages. No dedicated religious structures. Existing settlements and ports remain unchanged.

The triggering clan receives a fixed VP bonus; value open. Christianisation reduces Ragnarök risk by a provisional 5. Individual conversion does not directly reduce Ragnarök, though actions of converted clans may.

### Crusade
A deliberate military endgame and alternate-history extension. Only Christian clans can initiate. The initiator needs military, religious and diplomatic prerequisites, a shared Christian influence threshold and formal support from at least one other clan; supporter may be pagan. Diplomatic support does not imply military participation.

Two additional rounds follow declaration. All clans receive 4 actions during both. Other clans participate, oppose or remain neutral. Neutral clans may join either side during the first additional round, but not after the second begins. Participants may withdraw and become neutral; withdrawal loses collective base reward eligibility but preserves earned contribution points. No direct switch from Crusading to opposing.

Crusading clans form one side; opposing clans the other. Neutral clans do not contribute. Higher combined military contribution wins; tie means no collective reward. Winners who remain committed receive shared base reward plus individual contribution points.

Eligible contributions: territory captures, settlement captures by development level, enemy longboat capture/destruction and successful raids. No defensive victory points, failed attack points or incomplete capture points. Scoring limits prevent repeated scoring of the same territory, settlement, ship or raid target. Only achievements during an active Crusade count; earlier achievements are not banked. Elimination itself gives no separate Crusade contribution points. Crusade increases Ragnarök risk by a provisional 7.

### Ragnarök
Rare catastrophic ending; no player deliberately initiates it. It can be influenced but not fully prevented. Three public stages: Omens, Fimbulwinter, Ragnarök.

Potential triggers include clan elimination, General Events, political/military/economic instability, aggressive actions and betrayal. First clan elimination does not automatically trigger Stage 1; it contributes to instability. All initial triggers begin at Stage 1. The public track can move backwards through stabilizing conditions.

Stage 1: minor production, trade and military disruption.  
Stage 2: severe resource disruption, increased Provisions requirements, maritime restrictions and global instability.  
Stage 3: immediate game end.

Effects are global. Settlements and territories are not randomly destroyed. 5–8 catastrophic cards are included in the General Event deck; all advance Ragnarök. Durations are explicit. Examples such as Fimbulwinter, Great Famine, Wolf Unbound, Serpent Stirs, Twilight of Gods, Broken Oaths and Long Night are fictional game events inspired by mythology, not claims of documented historical events.

Ragnarök can occur during Christianisation's final round or Crusade's additional rounds and overrides them immediately. Normal VP scoring applies.

**Provisional values (1 December 2026):**
- **Ragnarök track (D-059):** runs 0–18, with Omens at 6, Fimbulwinter at 12 and Ragnarök at 18.
  - Triggers: elimination +3, settlement capture +1, Crusade +7, catastrophic event +2, alliance broken by attack +2, Christianisation −5, a round without captures −1.
  - Stage effects as in D-059.
- **Christian lands (D-057):** Ireland, England & Wales, Scotland and Continental Gateway.
- **Christian influence (D-058):** comes from Send Envoys, settlements in Christian lands, and −1 for captures there.
- **Religion advantages (D-060):** Christian clans gain Silver from Trading Posts and Towns; pagan clans recruit warriors without Silver.
- **Christianisation trigger (D-061):**
  - Threshold: 4 × the number of clans.
  - The triggering clan must have contributed 3 itself, own a Trading Post or Town, have contact and own an established Christian settlement.
  - Bonus: 3 VP.
  - A Crusade can only start in the final round.
- **Crusade (D-062):**
  - Needs a Christian clan with at least 6 warriors and one supporting clan.
  - Clans then join, oppose or stay neutral.
  - Points for captures from the other side: territory 1; settlement 1–4 by level.
  - Committed winners score 3 VP plus their points; a draw gives nothing.
- Full design: `docs/ENDGAME_DRAFT.md`.

## 11. Victory points

Highest total VP wins regardless of endgame path.

**Provisional values (D-051, 1 December 2026):** Outpost 0, Village 1, Trading Post 2, Town 3 VP; each owned port 1 VP; each controlled region 2 VP at final scoring; each enemy settlement captured 1 military VP (kept). Regional control needs at least 2 territories (D-052). Eliminated clans are ranked but cannot win (D-053).

- Each territory: 1 VP, awarded at final scoring according to current ownership.
- Territory with a settlement receives no additional territory VP for that settlement.
- Regional control adds a bonus; amount and scoring condition open.
- Outposts, Villages, Trading Posts and Towns all score at final scoring by final development and current ownership.
- Main settlement receives no extra settlement VP.
- Each owned port awards fixed VP.
- Longboats do not score for ownership alone; successful maritime achievements may score. Criteria open.
- Ordinary military achievements award VP outside Crusade.
- Capturing ordinary territory does not add immediate VP.
- Capturing an enemy settlement awards additional military VP based on development.
- Successful raids award ordinary VP.
- Defensive victories do not award ordinary military VP.
- Only Silver scores directly as wealth: **5 Silver = 1 VP**.
- Other resources, trade volume, alliances, gifts and diplomacy do not directly award VP.
- Conversion and Christian Influence Track contribution do not directly award VP.
- Triggering Christianisation gives a fixed VP bonus.
- Objective Cards have fixed rewards by difficulty.
- A small number of special endgame bonuses will be selected later.
- No Ragnarök survival bonus.

Tie-breakers: most territories; most completed secret objectives; highest settlement development; most Silver; shared victory.

## 12. Clan elimination

A clan is eliminated when it has neither settlements nor warriors remaining.

Upon elimination:
- Resources disappear.
- Bonus Cards are discarded.
- Objective Cards are removed and remain secret.
- Settlements, ports and longboats become neutral assets.
- Ragnarök tracker advances.
- Crusade-related tracker is affected; exact treatment open.
- Eliminated clan is skipped in subsequent turns.
- If only one clan remains, the game ends immediately and that clan wins (D-049, 1 December 2026).

Neutral asset acquisition and interaction rules must be defined before implementing those interactions.

## 13. Digital product requirements

The engine tracks all game state: clans, resources (central stores), warriors, armies, settlements, ports, ships, territory/control, cards/deck order, alliances/wars, events/durations, turn/action sequence, objectives, scoring and endgame trackers.

Every action and event is recorded chronologically. Undo is permitted only for the most recent action if no other player has acted since.

Players use both action menus and direct map interaction. Legal actions are highlighted, illegal actions disabled, costs shown before confirmation and unmet requirements explained. Actions and resources remain visible.

Main interface: large central map; clan panels; trackers and card stacks; dedicated clan/home-settlement display; dedicated combat screen with armies, modifiers, dice and casualties.

Map: historically recognizable with clear territory boundaries; free zoom/pan; clan colors and ownership symbols; settlements, ports and warriors always visible; territory selection reveals terrain, resources, ownership, control, assets, warriors and legal actions subject to information rules.

All rules are enforced by the engine. Random outcomes are automatic in normal play. Production, ongoing effects, trackers and scoring are automatic. Manual random-result entry may exist only in developer/test mode.

Required game modes: single-player against AI, online multiplayer and asynchronous online play. Local hot-seat play has not been selected as a requirement.

Autosave after every completed action; multiple save slots; preserve all hidden information, deck order and random outcomes.

Developer test mode must support custom territories, resources, armies and game states. Automated tests cover important rules and edge cases.

## 14. Technical direction

Existing starter technology: TypeScript, React and Vite. The game engine must remain independent of the UI. The UI submits commands; the engine validates and resolves them. Architecture should support AI and online multiplayer from the beginning. Build small testable systems, integrate a playable prototype early, and prioritize a complete but basic game over early visual polish. Browser first; desktop should reuse the shared codebase where practical.

## 15. Open decisions register

Rules needing clarification:
1. Regional control VP amount and final scoring condition.
2. Longboat VP achievements, repeatability and retention after ship loss.
3. Minimum warriors required for coastal raids.
4. Whether defensive victories/failed attacks contribute to Christianisation and which clans qualify.
5. Exact elimination effect on Crusade-related tracker.
6. Neutral asset acquisition and use.
7. Whether/how split armies can regroup.
8. Exact timing and application of settlement resistance when the defending army and settlement both roll in the same round; current implementation treats the settlement as a casualty-inflicting element during the army battle, but only allows it to be defeated after all defending warriors are gone.

Values needing balancing:
- Production bonuses; construction/upgrade/recruitment costs and capacities.
- Terrain combat modifiers.
- Provisions movement costs and open-ocean surcharges.
- Raid rewards and casualty rules.
- VP values.
- Christianisation/Crusade thresholds.
- Ragnarök thresholds and modifiers.

Content still to create:
- Final map, territory definitions and resource assignments.
- Starting locations and port sites.
- Bonus, Objective, General Event, Settlement Event and Voyage Event card catalogues.
- AI strategies and personalities.

## 16. Specification governance

Labels:
- **Confirmed:** explicitly agreed.
- **Provisional:** direction agreed, values/details not final.
- **Recommendation:** proposed, not approved.
- **Open:** requires a decision.

For every rule change: record the decision, check conflicts, update this specification and architecture/roadmap, and add or update tests. No unapproved recommendation may silently become a game rule.

## Change log
### Version 1.2 — 28 November 2026
- §1.1: second Outpost now unlocks 4 actions immediately, with 2 extra actions and 2 immediate Action Cards; Round 8 four-action rule removed.
- §9: end-of-turn card draw equals the turn's action allowance (2 or 4).
- §2: stale "45–50 regions" scale replaced by the provisional Layout 0.5 (66 territories / 17 regions), pending confirmation.
- §1.1, §9: one Bonus Card per turn; no cards for the second-Outpost unlock; actions never require cards (D-054).
- §11: provisional VP values for settlements, ports, regional control and settlement captures (D-051); the game ends with final scoring after Round 15.
- §4: established presence for gathering defined (control of 2+ territories); one Gathering action covers all eligible regions (D-050).
- §12: the game ends immediately when only one clan remains (D-049).
- §3.5 and §5: port construction requires control of the territory and a warrior present (previously "no garrison").
- §6: movement limits (D-048, 29 November 2026): land movement at most 3 territories per expedition; coastal movement at most 5 links per move; an open-ocean crossing is one connection per action. Provisions remain 1 per warrior per expedition (D-037). D-047 of 28 November (stop at borders, Provisions per territory) was withdrawn the next day.
- §15: removed two items already resolved (longboat capacity by M-003; attacker stopping after a round by the 12 November withdrawal rule).

### 5 December 2026 additions
- §3: settlement upgrades cost a flat base price; only Outposts scale with total development (D-071, resolves OPEN-043).

### 4 December 2026 additions
- §4: market on every Gather, 2 goods → 1 Silver, up to 2; Market Day (B15) 1 : 1, up to 3 (D-070, resolves OPEN-042).

### 2 December 2026 additions
- §2: exploration is no longer a separate action. A Discovery is revealed when a clan first gains control of the site (D-069, OPEN-041). 16 tokens, 9 hidden on the remote North Atlantic sites.
- Starting pool: Estonian Lands replaces Götaland (G-024).

### 1 December 2026 additions
- §4: gathering covers every controlled territory, with no presence requirement (D-066), at most once per turn (D-068), 2 Dec 2026.
- §4: one central store per clan replaces regional storage and the Transport action; capturing a settlement takes 1 resource per level (D-065, 2 Dec 2026).
- §4, §6: Fish may be spent in place of Provisions (D-063); an expedition costs 1 Provision per army (D-064, replaces D-037).
- §10: provisional Ragnarök track and stage effects (D-059); Christian lands (D-057); influence sources (D-058); religion advantages (D-060); Christianisation threshold, prerequisites and VP (D-061); Crusade (D-062).

**End of Master Game Specification — Version 1.2**

## Army movement and combat implementation clarification (November 2026)

A Military Expedition costs 1 Provision per participating warrior, paid once before departure (provisional balancing value). Land armies may move at most 3 territories per expedition (D-048). Enemy territorial ownership alone does not block movement; entering a territory containing a hostile army or hostile settlement triggers combat and stops that group's movement until combat is resolved.

An army may split during an expedition; resulting groups may continue on separate routes using the original Provisions payment. A group that stops cannot resume during that turn without another Military Expedition. Friendly armies may merge when they share an owner and location. Multiple armies may coordinate an attack against one territory from separate origins; they fight as one attacking force, the attacker allocates casualties among contributing armies, and survivors retreat together to one entry territory (or to their Longboat for a sea-origin attack). Only the army physically present in a territory defends it.

Combat uses up to three attacker warrior dice and two defender warrior dice. Dice are rolled simultaneously, sorted high-to-low, and compared in pairs; the defender wins ties. A settlement rolls a separate defensive die with its level modifier and compares it against the highest attacking die, inflicting at most one additional attacker casualty per round. The settlement remains an active defensive element while defending warriors remain, but it cannot be defeated until those warriors are eliminated. Thereafter it continues rolling against the surviving attacker until defeated or the attacking force is eliminated. At least one attacker must survive Settlement Event resolution to retain the captured settlement.

After each combat round, the attacker chooses first whether to continue. If the attacker stops, surviving attackers withdraw immediately to the territory they entered the battle from. In a coordinated attack, the surviving force withdraws together to one participating entry territory chosen by the attacker. A sea-origin force withdraws to its Longboat. This is a specific between-round withdrawal rule and does not permit retreat during a combat round.

## Combat withdrawal clarification — 12 November 2026

The attacker decides first after each combat round whether to continue. Choosing to stop ends the attack and causes all surviving attackers to withdraw to their entry territory. Coordinated attackers withdraw together to one participating entry territory chosen by the attacker. A sea-origin force withdraws to its Longboat. The defender does not retreat.
