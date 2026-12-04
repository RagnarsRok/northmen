# NORTHMEN — Implementation Status

**Last verified:** 28 November 2026. Type check, 169/169 tests in 15 files and production build all pass.

Status key: **Tested** = implemented with automated tests · **Partial** = foundation only · **Placeholder** = values or content not approved · **Not started**

## Engine systems

| System | Files | Status | Notes |
|---|---|---|---|
| Domain types and initial state | `engine/types.ts`, `engine/initialState.ts` | Tested | Initial state has empty map collections; no real map data |
| Turns and action allowance | `systems/turns/turns.ts` | Tested | 2 actions; 2nd Outpost unlocks 4 immediately (+2 actions, no cards); 1 Bonus Card drawn at the end of each turn (D-054); unused actions expire; 7-card hand limit; starting player rotates. Matches D-003, D-041 (unused actions expire), D-044, D-054 |
| Bonus Cards (called Action Cards in the code) | `data/cards/bonusCards.ts`, `systems/cards/actionCards.ts`, `engine/commands.ts`, `app/App.tsx` | Tested | All 19 types / 47 cards (D-055) shuffled into every game; 1 drawn per turn (D-054). Played via `cardId` on the matching command; `defend` command for Shield Wall and Ambush; `discardCards` command for the 7-card hand limit. UI: hand panel (ready a card for the next matching action; Forced March and Fair Winds widen the shown destinations), attacker card choice and defender card buttons in the battle panel, hand-limit discard. Simplifications: Skilled Navigator applies the more favourable Voyage Event automatically; in hot-seat the defender's cards are visible in the battle panel |
| Resource production and inventory | `systems/resources/` | Tested | Primary, port Fish, gathering from every controlled territory, once per turn (D-066, D-068), with a market selling goods for Silver on each Gather (D-070, `systems/resources/market.ts`; choices in the Economy panel; the computer player sells its most plentiful goods) into one central store per clan (D-065, `systems/resources/stores.ts`); Transport removed, playable in the UI. Production increments for settlement development are open |
| Settlements: build, upgrade, capture succession | `systems/settlements/settlements.ts` | Tested | Costs are **Placeholder** (see below) |
| Settlement Events | `systems/settlements/settlementEvents.ts` | Partial | Deck mechanics work; 30 placeholder cards with no real effects |
| Recruitment | `systems/settlements/recruitment.ts` | Tested | Capacities and costs are **Placeholder** |
| Ports | `systems/ports/port.ts` | Tested | Requires a designated port site, control and a warrior present (D-042); rival-presence surcharge applied. Costs **Placeholder** |
| Longboats | `systems/longboats/longboats.ts` | Tested | Construction, loading, capture, neutralisation, destruction |
| Maritime movement and Voyage Events | `systems/maritime/` | Tested | Playable through the command layer and UI. Ocean landings and end-of-turn anchoring now accept any coast with a sea route, not only Coastal terrain. | Coastal movement limited to 5 links (D-048) and no longer requires Coastal terrain at each stop. Ocean surcharges and event catalogue **Placeholder** |
| Armies and land movement | `systems/armies/landMovement.ts`, `armyOperations.ts` | Tested | D-048: at most 3 territories per expedition; 1 Provision per army per expedition (D-064, replaces D-037, provisional) |
| Splitting armies when moving | `engine/commands.ts`, `app/App.tsx` | Tested | §6: March (and boarding a longboat) can take only some of an army's warriors; the rest stay as their own army. Armies do not merge again automatically (regrouping is spec open item 7) |
| Build options panel | `app/App.tsx` | Browser-checked | Outpost, port and upgrade always show their cost and, when blocked, the exact reason (control, warrior present, missing resources in that region) |
| Paying Provisions with Fish | `systems/resources/provisions.ts` | Tested | D-063: every Provisions cost (recruiting, Outposts, upgrades, ports, longboats, land and sea expeditions, ocean surcharges) can be paid with Fish once Provisions run out |
| Military expeditions and combat orchestration | `systems/armies/militaryExpeditions.ts` | Tested | Coordinated attacks, casualty allocation, withdrawal, capture |
| Combat dice | `systems/combat/combat.ts` | Tested | 3/2 dice caps, defender wins ties, settlement die. Settlement defence modifiers (Outpost 1, Village 1, Trading Post 2, Town 3) are **Placeholder**. No terrain modifiers (OPEN-010) |
| Map topology (Layout 0.5) | `data/map/layout05.ts` | Tested | 66 territories, 17 regions, all approved connections (G-014 to G-018) with structural checks. Terrain, resources and port sites assigned (G-019 to G-021); `createLayout05Map` builds regions and territories; random start selection from a spaced pool (G-022, G-023). Not yet used by a game-setup command |
| New-game setup | `engine/setup.ts` | Tested | Layout 0.5 map, random starts, main settlement and army per clan. Starting values **Placeholder** (OPEN-023) |
| Territory control by occupation | `systems/control/occupation.ts` | Tested | O-002 with prototype timing (OPEN-024) |
| Command layer | `engine/commands.ts` | Tested | Recruit, build Outpost, upgrade, build port, build longboat, gather, land march (D-048), sail along the coast (≤5 links, embark and land), open-ocean crossing with a Voyage Event, landing (which can start a battle; withdrawal returns to the longboat), land battles (one attacking army: rounds, withdrawal, settlement capture with Settlement Event), end turn; validation, rejection reasons, history. Production at round start (OPEN-025). No undo yet |
| History, undo, autosave, save slots | `engine/commands.ts`, `services/persistence/saves.ts` | Partial | Command history recorded. Autosave after every action and 3 manual save slots in browser storage, versioned save format (D-026). Random-number state not saved, so dice after loading are not a replay. Undo (D-023) not started |
| Clan elimination and capture spoils | `systems/elimination/elimination.ts`, `systems/resources/stores.ts` | Tested | O-008/O-009: resources and cards removed, ports and longboats neutral, other territories released, clan skipped in turns. D-065: capturing a settlement takes 1 resource per level from the loser's store (attacker chooses the first resource; Silver by default). Game ends when one clan remains (D-049) |
| Diplomacy and trade | — | Not started | |
| Exploration | — | Not started | |
| Raids | — | Not started | |
| Scoring and round limit | `systems/scoring/scoring.ts` | Tested | Final scoring after Round 15 (D-002), §11 categories with D-051 provisional values, regional control (O-003/O-004, min. 2 territories D-052), eliminated clans cannot win (D-053), tie-breakers, shared victory; live VP in the clan list. Objectives, raids, maritime achievements not scored yet |
| Ragnarök track | `systems/endgame/ragnarok.ts`, `engine/commands.ts`, `app/App.tsx` | Tested | D-059: track 0–18 shown in the top bar; captures +1, eliminations +3, peaceful round −1; Omens and Fimbulwinter effects on Gathering, recruiting, expeditions, ocean crossings and port Fish; Stage 3 ends the game with final scoring. Crusade, Christianisation, General Event and alliance triggers wait for those systems |
| Christianisation | `systems/endgame/christianisation.ts`, `engine/commands.ts`, `app/App.tsx`, `components/MapView.tsx` | Tested | D-057, D-058, D-060, D-061: Christian lands marked on the map; influence track in the top bar with prerequisites in its tooltip; Send Envoys action; +1 per Village or larger in Christian lands at round end, −1 for a sack; trigger with 3 endgame VP and Ragnarök −5; final round with 4 actions and the permanent religion choice; game ends after the final round; Christian Silver and pagan recruiting advantages |
| Crusade | `systems/endgame/crusade.ts`, `engine/commands.ts`, `app/App.tsx` | Tested | D-062: declaration with a supporter confirmation, side choices, joining in the first extra round, withdrawing, contribution points for land captures, rewards as endgame VP, Ragnarök +7. Longboat and raid points wait for sea combat and raids (OPEN-032) |
| Computer player (version 1) | `ai/bot.ts`, `ai/evaluate.ts`, `ai/battleOdds.ts`, `app/App.tsx` | Tested | Plays every command type, including longboats, coastal sailing and ocean crossings (2 Dec 2026); values footholds in unclaimed regions. It judges one action ahead with a heuristic evaluation and uses Monte Carlo battle odds. It handles battles, defence cards, religion, Crusade sides and hand-limit discards. Setup: each clan is Human or Computer; computer clans play by themselves, and a human defender gets the chance to play defence cards. Simulation: `scripts/simulate.ts`. Limits are listed in `docs/BALANCE_REPORT_SIMULATION_2026-12-01.md` §3 |
| Discoveries | `systems/exploration/discoveries.ts`, `components/MapView.tsx`, `app/App.tsx` | Tested | D-069: 16 tokens, 9 hidden on remote sites (gold ? on the map). Claimed on first control and applied at once. The chronicle names the find; the territory panel shows who found what. A Discoveries column was added to the score table. The computer player values holding an undiscovered site |
| AI and multiplayer | — | Not started | |
| User interface | `app/App.tsx`, `components/MapView.tsx` | Partial | Playable hot-seat prototype: setup screen, schematic map, territory panel, clan stores, chronicle, battle panel with dice, end turn. Not tested automatically |

## Placeholder values in code (not approved)

| Value | Code | Decision |
|---|---|---|
| Outpost 2T/0I/1P × total development; upgrades flat: Village 3T/1I/2P; Trading Post 4T/2I/2P/2S; Town 5T/3I/3P/4S (D-071) | `settlements.ts` | OPEN-011 (values provisional) |
| Recruitment capacity Outpost 1, Village 1, Trading Post 2, Town 3; cost per warrior | `recruitment.ts` | OPEN-011 |
| Port 2 Timber, 1 Iron, 1 Provision; rival surcharge +1 Silver | `port.ts` | OPEN-011, OPEN-021 |
| Settlement defence modifiers by level | `combat.ts` | D-029 (values open) |
| 30 Settlement Event cards | `settlementEvents.ts` | D-018 / OPEN-015 |
| 20 Voyage Event cards, all with no effect | `voyageEvents.ts` | D-019 / M-019 |
| All Bonus Card effect values (e.g. +1 die, 3 Silver Plunder, 4-step Forced March, 7-link Fair Winds) | `bonusCards.ts`, `commands.ts` | D-055 (provisional) |
| Ocean base surcharge 2 Provisions per crossing | `maritimeMovement.ts` | M-018 |
| Developer test mode: 20 of each resource at start | `engine/setup.ts` | D-027 (test tool, not a rule) |

## Interpretations in code awaiting confirmation
None at present.
