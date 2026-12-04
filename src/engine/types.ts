
export type PlayerId = string;
export type RegionId = string;
export type TerritoryId = string;
export type ArmyId = string;
export type LongboatId = string;
export type VoyageEventCardId = string;

export type ResourceType =
  | "timber"
  | "iron"
  | "provisions"
  | "fish"
  | "silver";

export type ResourceInventory = Record<ResourceType, number>;

// The seven terrain types in NORTHMEN.
export type TerrainType =
  | "forest"
  | "mountains"
  | "farmland"
  | "coastal"
  | "marshland"
  | "open-plains"
  | "arctic-tundra";

// Types of routes connecting playable territories.
export type ConnectionType =
  | "land"
  | "coastal"
  | "open-ocean";

export interface TerritoryConnection {
  territoryId: TerritoryId;
  type: ConnectionType;
}

export type ReligionStatus = "pagan" | "christian";

export type ActionCardId = string;
export type ObjectiveCardId = string;
export type SettlementEventCardId = string;

// A card drawn when a qualifying settlement is captured.
export interface SettlementEventCard {
  id: SettlementEventCardId;
  name: string;
  description: string;
}

export interface Player {
  id: PlayerId;
  name: string;
  clanName: string;
  color: string;

  religion: ReligionStatus;
  /** Set when the clan has made its permanent choice in the Christianisation final round. */
  religionChosen?: boolean;
  /** Military VP from settlement captures (D-051), kept for the rest of the game. */
  victoryPoints: number;
  /** Played by the computer (src/ai); saved with the game. */
  isComputer?: boolean;
  /** VP from Discoveries (D-069), kept for final scoring. */
  discoveryVictoryPoints?: number;
  /** Endgame VP kept for final scoring: the Christianisation bonus, later Crusade rewards. */
  endgameVictoryPoints?: number;

  actionCardIds: ActionCardId[];
  objectiveCardIds: ObjectiveCardId[];

  /**
   * Set permanently once the clan owns 2 Outposts: immediately when the 2nd
   * is built, or at a turn boundary if acquired another way (D-003).
   */
  fourActionsUnlocked?: boolean;

  /** Set when the clan has been eliminated (O-008); it is skipped in later turns. */
  eliminated?: boolean;
}

// An Action Card that can be held and played by a clan.
export interface ActionCard {
  id: ActionCardId;
  name: string;
  description: string;
}

// Tracks a player who must discard Action Cards at the end of their turn.
export interface PendingActionCardSelection {
  playerId: PlayerId;
  discardCount: number;
}

// A large geographical area containing multiple territories.
export interface Region {
  id: RegionId;
  name: string;
  territoryIds: TerritoryId[];
}

// An individual playable area on the game map.
export interface Territory {
  id: TerritoryId;
  name: string;
  regionId: RegionId;
  terrain: TerrainType;
  primaryResource: ResourceType;
  secondaryResource: ResourceType;
  connections: TerritoryConnection[];
  /** Designated port site (Master Specification §3.5, G-019/G-020). */
  portSite?: boolean;
  ownerId?: PlayerId;
}
// A clan's warriors grouped together in one territory.
export interface Army {
  id: ArmyId;
  ownerId: PlayerId;
  territoryId: TerritoryId;
  warriorCount: number;
  /** Present while this army is aboard a longboat. */
  longboatId?: LongboatId;
}

// A clan-owned ship used to transport warriors.
export type LongboatLocation = "at-port" | "anchored" | "at-sea";

export interface Longboat {
  id: LongboatId;
  /** Undefined means the vessel is neutral or abandoned. */
  ownerId?: PlayerId;
  /** Current coastal territory; also identifies the anchorage. */
  territoryId: TerritoryId;
  /** at-sea is transient and must never persist at turn end. */
  location: LongboatLocation;
  /** Original construction port; retained after capture. */
  homePortId?: PortId;
  /** Current port, only when location is at-port. */
  portId?: PortId;
}

// Development levels for settlements.
export type SettlementLevel =
  | "outpost"
  | "village"
  | "trading-post"
  | "town";

export type SettlementId = string;
export type PortId = string;

// A clan-owned settlement located in a territory.
export interface Settlement {
  id: SettlementId;
  ownerId: PlayerId;
  territoryId: TerritoryId;
  level: SettlementLevel;
  isMainSettlement: boolean;
}

// A port is independently owned and located in a territory.
export interface Port {
  id: PortId;
  ownerId: PlayerId;
  territoryId: TerritoryId;
}



export type VoyageEventCategory =
  | "favorable-conditions"
  | "dangerous-weather"
  | "discovery"
  | "encounter"
  | "tragedy"
  | "legendary";

export type VoyageEventEffect =
  | { type: "surcharge-adjustment"; amount: number }
  | { type: "shipwreck" }
  | { type: "divert"; destinationTerritoryId: TerritoryId }
  | { type: "strand"; destinationTerritoryId: TerritoryId }
  | { type: "resource-gain"; resource: ResourceType; amount: number }
  | { type: "no-effect" };

export interface VoyageEventChoice {
  id: string;
  label: string;
  effect: VoyageEventEffect;
}

export interface VoyageEventCard {
  id: VoyageEventCardId;
  name: string;
  description: string;
  category: VoyageEventCategory;
  /** Event adjustment is limited to -5 through +5 Provisions. */
  surchargeAdjustment?: number;
  effect?: VoyageEventEffect;
  choices?: VoyageEventChoice[];
}

export interface PendingOceanVoyage {
  playerId: PlayerId;
  longboatId: LongboatId;
  originTerritoryId: TerritoryId;
  destinationTerritoryId: TerritoryId;
  normalArmyProvisionsCost: number;
  baseSurcharges: number[];
}

// The central state of the entire game.
export interface GameState {
  version: 1;
  round: number;
  activePlayerIndex: number;
  remainingActions: number;
  /** Action allowance granted at the start of the current turn (2 or 4). */
  turnActionAllowance?: number;
  /** True once the active player's end-of-turn card draw has happened. */
  endOfTurnCardsDrawn?: boolean;
  players: Player[];
  regions: Region[];
  territories: Territory[];
  armies: Army[];
  longboats: Longboat[];
  voyageEventDeck?: VoyageEventCard[];
  voyageEventDiscard?: VoyageEventCard[];
  pendingOceanVoyage?: PendingOceanVoyage | null;
  settlements: Settlement[];
  recruitmentUsed: Record<SettlementId, number>;
  ports: Port[];
  actionDeck: ActionCard[];
  actionDiscard: ActionCard[];
  pendingActionCardSelection: PendingActionCardSelection | null;
  settlementEventDeck: SettlementEventCard[];
  settlementEventDiscard: SettlementEventCard[];
  activeSettlementEvent: SettlementEventCard | null;
  /**
   * Territories a clan is occupying but does not yet control (O-002).
   * Recorded when the clan ends its turn there; control transfers at the
   * start of the clan's next turn if the occupation still holds.
   */
  occupations?: Record<TerritoryId, PlayerId>;
  /** Chronological record of accepted commands (D-022). */
  history?: HistoryEntry[];
  /** A battle in progress; all other commands wait until it is finished. */
  pendingBattle?: PendingBattle | null;
  /** Set when the game has ended; no further commands are accepted. */
  gameOver?: GameOver | null;
  /** Ragnarök track, 0–18 (D-059). Missing in older saves means 0. */
  ragnarok?: number;
  /** Set once the active clan has gathered this turn (D-068: one Gather per turn). */
  gatheredThisTurn?: boolean;
  /** Whether any settlement changed hands this round (a peaceful round eases Ragnarök). */
  settlementCapturedThisRound?: boolean;
  /** Shared Christian Influence Track (D-058). Missing in older saves means 0. */
  christianInfluence?: number;
  /** Influence each clan has added itself (for the triggering prerequisite). */
  influenceContributed?: Record<PlayerId, number>;
  /** Set once Christianisation has triggered (§10). */
  christianisation?: ChristianisationState | null;
  /** Each clan's central store of resources, usable anywhere (D-065; replaces regional storage). */
  stores: Record<PlayerId, ResourceInventory>;
  /**
   * Balance experiments for simulations only (OPEN-039). Absent in normal games,
   * which therefore follow the current rules exactly.
   */
  balanceVariant?: BalanceVariant;
  /** Hidden Discovery tokens still on the map, by site (D-069). */
  discoveries?: Record<TerritoryId, string>;
  /** Discoveries already revealed (public). */
  discoveriesClaimed?: Array<{ territoryId: TerritoryId; tokenId: string; playerId: PlayerId; round: number }>;
  /** Territories with Rich Fishing Grounds: +1 Fish every round for their controller. */
  fishingGrounds?: TerritoryId[];
  /** The Crusade, once declared (§10, D-062). */
  crusade?: CrusadeState | null;
  /** Who owned each settlement when the current round began ("established" settlements, D-057). */
  settlementOwnersAtRoundStart?: Record<string, PlayerId>;
}

export interface BalanceVariant {
  /** Extra Provisions each main settlement produces at the start of every round. */
  mainSettlementProvisions?: number;
  /** Silver experiment: Silver held at the end scores 1 VP per this many (default 5). */
  silverPerVp?: number;
  /** Christianisation experiment: threshold per clan (default 4). */
  influencePerClan?: number;
  /** Christianisation experiment: Envoys need no contact (contact is still needed to trigger). */
  envoysAnywhere?: boolean;
  /** Christianisation experiment: Outposts in Christian lands also give +1 influence a round. */
  outpostInfluence?: boolean;
}

export type CrusadeSide = "crusader" | "opposer" | "neutral";

export interface CrusadeState {
  declaredBy: PlayerId;
  supporterId: PlayerId;
  declaredRound: number;
  /** The last round of the game while the Crusade runs (declaration round + 2). */
  endRound: number;
  sides: Record<PlayerId, CrusadeSide>;
  /** Clans that still have to choose a side right after the declaration. */
  pendingSideChoices: PlayerId[];
  withdrawn: PlayerId[];
  /** The side a withdrawn clan left (its points still count for that side). */
  formerSides?: Record<PlayerId, CrusadeSide>;
  points: Record<PlayerId, number>;
  /** "territory:id" / "settlement:id" keys already scored in this Crusade. */
  scoredTargets: string[];
  rewarded?: boolean;
}

export interface ChristianisationState {
  triggeredBy: PlayerId;
  triggerRound: number;
  /** The final round: all clans have 4 actions and choose their religion. */
  finalRound: number;
}

export interface GameOver {
  /** "last-clan-standing" (D-049), the end of Round 15 (D-002) or Ragnarök Stage 3 (D-059). */
  reason: "last-clan-standing" | "round-limit" | "ragnarok" | "christianisation" | "crusade";
  /** More than one when the victory is shared (§11 tie-breakers exhausted). */
  winnerIds: PlayerId[];
  round: number;
}

export interface BattleRoundLog {
  /** Sorted high to low. */
  attackerRolls: number[];
  defenderRolls: number[];
  settlementRoll?: number;
  /** Settlement die after its level modifier. */
  settlementTotal?: number;
  attackerLosses: number;
  defenderLosses: number;
  settlementDefeated: boolean;
}

export interface PendingBattle {
  attackerId: PlayerId;
  defenderId: PlayerId;
  territoryId: TerritoryId;
  /** Territory the attackers entered from; withdrawal goes back there (D-034). */
  entryTerritoryId: TerritoryId;
  attackingArmyId: ArmyId;
  defendingArmyId?: ArmyId;
  settlementId?: SettlementId;
  /** Set for a landing from a longboat; withdrawal returns the army to it (D-034). */
  seaLongboatId?: LongboatId;
  /** Bonus Card effects lasting for the battle (Siege Engineers, Plunder) or until the next round (defender's cards). */
  siegeEngineers?: boolean;
  plunder?: boolean;
  ambush?: boolean;
  defenderShieldWall?: boolean;
  stage: "fighting" | "settlement-event";
  rounds: BattleRoundLog[];
}

export interface HistoryEntry {
  round: number;
  playerId: PlayerId;
  commandType: string;
  summary: string;
}
