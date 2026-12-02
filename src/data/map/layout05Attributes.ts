/**
 * Territory attributes for Layout 0.5.
 * Approved 28 November 2026 (G-019 to G-022); values remain open to balancing.
 * Review table: docs/MAP_TERRITORY_ATTRIBUTES_DRAFT.md
 */
import type { ResourceType, TerrainType, TerritoryId } from "../../engine/types";

export interface TerritoryAttributes {
  terrain: TerrainType;
  primaryResource: ResourceType;
  secondaryResource: ResourceType;
  /** Designated port site (Master Specification §3.5). */
  portSite: boolean;
}

export const LAYOUT_05_ATTRIBUTES: Record<TerritoryId, TerritoryAttributes> = {
  "finnmark": { terrain: "arctic-tundra", primaryResource: "timber", secondaryResource: "fish", portSite: false },
  "troms": { terrain: "mountains", primaryResource: "fish", secondaryResource: "timber", portSite: true },
  "nordland": { terrain: "mountains", primaryResource: "fish", secondaryResource: "timber", portSite: true },
  "trondelag": { terrain: "farmland", primaryResource: "provisions", secondaryResource: "timber", portSite: true },
  "more": { terrain: "mountains", primaryResource: "fish", secondaryResource: "timber", portSite: true },
  "sogn": { terrain: "mountains", primaryResource: "timber", secondaryResource: "fish", portSite: false },
  "hordaland": { terrain: "coastal", primaryResource: "timber", secondaryResource: "fish", portSite: true },
  "rogaland": { terrain: "farmland", primaryResource: "provisions", secondaryResource: "fish", portSite: true },
  "ostlandet": { terrain: "forest", primaryResource: "iron", secondaryResource: "timber", portSite: true },
  "jamtland": { terrain: "forest", primaryResource: "timber", secondaryResource: "iron", portSite: false },
  "varmland": { terrain: "forest", primaryResource: "iron", secondaryResource: "timber", portSite: false },
  "svealand": { terrain: "forest", primaryResource: "iron", secondaryResource: "timber", portSite: true },
  "gotaland": { terrain: "farmland", primaryResource: "provisions", secondaryResource: "timber", portSite: true },
  "oland": { terrain: "coastal", primaryResource: "fish", secondaryResource: "provisions", portSite: false },
  "gotland": { terrain: "coastal", primaryResource: "fish", secondaryResource: "iron", portSite: true },
  "jutland": { terrain: "farmland", primaryResource: "provisions", secondaryResource: "timber", portSite: true },
  "danish-isles": { terrain: "coastal", primaryResource: "fish", secondaryResource: "provisions", portSite: true },
  "skane": { terrain: "farmland", primaryResource: "provisions", secondaryResource: "fish", portSite: true },
  "finland": { terrain: "forest", primaryResource: "timber", secondaryResource: "fish", portSite: true },
  "lappland": { terrain: "arctic-tundra", primaryResource: "timber", secondaryResource: "iron", portSite: false },
  "karelia": { terrain: "forest", primaryResource: "timber", secondaryResource: "iron", portSite: false },
  "greenland-east": { terrain: "arctic-tundra", primaryResource: "fish", secondaryResource: "timber", portSite: false },
  "greenland-west": { terrain: "arctic-tundra", primaryResource: "fish", secondaryResource: "timber", portSite: false },
  "faroe-islands": { terrain: "coastal", primaryResource: "fish", secondaryResource: "provisions", portSite: true },
  "shetland": { terrain: "coastal", primaryResource: "fish", secondaryResource: "timber", portSite: true },
  "orkney": { terrain: "coastal", primaryResource: "fish", secondaryResource: "provisions", portSite: true },
  "west-iceland": { terrain: "coastal", primaryResource: "fish", secondaryResource: "iron", portSite: true },
  "north-iceland": { terrain: "mountains", primaryResource: "provisions", secondaryResource: "fish", portSite: false },
  "east-iceland": { terrain: "mountains", primaryResource: "fish", secondaryResource: "timber", portSite: true },
  "reykjavik-southwest": { terrain: "farmland", primaryResource: "provisions", secondaryResource: "fish", portSite: true },
  "northern-scotland": { terrain: "mountains", primaryResource: "timber", secondaryResource: "fish", portSite: false },
  "western-isles-argyll": { terrain: "coastal", primaryResource: "fish", secondaryResource: "timber", portSite: true },
  "central-scotland": { terrain: "forest", primaryResource: "timber", secondaryResource: "provisions", portSite: false },
  "southern-scotland": { terrain: "farmland", primaryResource: "provisions", secondaryResource: "fish", portSite: false },
  "ulster": { terrain: "coastal", primaryResource: "fish", secondaryResource: "timber", portSite: true },
  "connacht": { terrain: "forest", primaryResource: "timber", secondaryResource: "fish", portSite: false },
  "southern-ireland": { terrain: "farmland", primaryResource: "provisions", secondaryResource: "fish", portSite: true },
  "northumbria": { terrain: "farmland", primaryResource: "provisions", secondaryResource: "iron", portSite: true },
  "yorkshire": { terrain: "farmland", primaryResource: "provisions", secondaryResource: "iron", portSite: true },
  "mercia": { terrain: "farmland", primaryResource: "provisions", secondaryResource: "iron", portSite: true },
  "wessex": { terrain: "farmland", primaryResource: "provisions", secondaryResource: "iron", portSite: true },
  "wales": { terrain: "mountains", primaryResource: "timber", secondaryResource: "provisions", portSite: false },
  "frisia": { terrain: "marshland", primaryResource: "provisions", secondaryResource: "fish", portSite: true },
  "flanders": { terrain: "farmland", primaryResource: "provisions", secondaryResource: "iron", portSite: false },
  "saxony": { terrain: "open-plains", primaryResource: "iron", secondaryResource: "provisions", portSite: false },
  "brittany": { terrain: "coastal", primaryResource: "fish", secondaryResource: "timber", portSite: true },
  "mecklenburg": { terrain: "forest", primaryResource: "timber", secondaryResource: "provisions", portSite: true },
  "pomerania": { terrain: "forest", primaryResource: "iron", secondaryResource: "timber", portSite: true },
  "rugia": { terrain: "coastal", primaryResource: "fish", secondaryResource: "timber", portSite: true },
  "prussia": { terrain: "forest", primaryResource: "timber", secondaryResource: "iron", portSite: true },
  "liv-coast": { terrain: "coastal", primaryResource: "timber", secondaryResource: "fish", portSite: true },
  "curonian-lands": { terrain: "forest", primaryResource: "timber", secondaryResource: "fish", portSite: true },
  "semigallia": { terrain: "forest", primaryResource: "timber", secondaryResource: "iron", portSite: false },
  "estonian-lands": { terrain: "forest", primaryResource: "timber", secondaryResource: "fish", portSite: true },
  "staraya-ladoga": { terrain: "forest", primaryResource: "timber", secondaryResource: "iron", portSite: false },
  "novgorod": { terrain: "forest", primaryResource: "timber", secondaryResource: "iron", portSite: false },
  "pskov": { terrain: "forest", primaryResource: "timber", secondaryResource: "iron", portSite: false },
  "belozero": { terrain: "forest", primaryResource: "timber", secondaryResource: "fish", portSite: false },
  "polotsk": { terrain: "forest", primaryResource: "timber", secondaryResource: "iron", portSite: false },
  "vitebsk-upper-dvina": { terrain: "forest", primaryResource: "timber", secondaryResource: "iron", portSite: false },
  "smolensk": { terrain: "forest", primaryResource: "iron", secondaryResource: "timber", portSite: false },
  "volhynia": { terrain: "farmland", primaryResource: "provisions", secondaryResource: "timber", portSite: false },
  "kyiv": { terrain: "farmland", primaryResource: "provisions", secondaryResource: "iron", portSite: false },
  "chernihiv": { terrain: "forest", primaryResource: "timber", secondaryResource: "provisions", portSite: false },
  "pereiaslav": { terrain: "farmland", primaryResource: "provisions", secondaryResource: "timber", portSite: false },
  "lower-dnieper": { terrain: "open-plains", primaryResource: "provisions", secondaryResource: "fish", portSite: false },
};

/**
 * Starting-territory pool (G-022, revised by G-023 and G-024). At game start,
 * one territory per clan is drawn at random from this pool. All five lie in
 * different regions and at least 4 land moves apart, so no clan can reach
 * another clan's home in a single march (D-048 limit of 3).
 * G-024 (2 Dec 2026): Estonian Lands replaces Götaland, which was crowded in
 * southern Scandinavia (simulation: win rates 8–36% instead of 4–60%).
 */
export const STARTING_CANDIDATE_IDS: TerritoryId[] = [
  "trondelag",
  "rogaland",
  "estonian-lands",
  "jutland",
  "finland",
];

/** Minimum land distance between any two starting territories (G-023). */
export const MIN_START_LAND_DISTANCE = 4;
