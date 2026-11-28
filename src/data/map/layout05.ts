/**
 * NORTHMEN map topology — Geographical Master Layout 0.5.
 *
 * Status: territory list Provisional (G-001); connections approved
 * 28 November 2026 (G-014 to G-018), every land link still subject to
 * checking against the drawn territory borders.
 *
 * This file holds topology only. Terrain, resources, ports and starting
 * positions are not decided yet for the 66-territory layout and are
 * deliberately absent.
 *
 * Source of truth for review: docs/MAP_CONNECTIONS_DRAFT.md
 */
import type { ConnectionType, RegionId, TerritoryConnection, TerritoryId } from "../../engine/types";

export interface MapRegion {
  id: RegionId;
  code: string;
  name: string;
}

export interface MapTerritory {
  id: TerritoryId;
  code: string;
  name: string;
  regionId: RegionId;
}

export interface MapEdge {
  a: TerritoryId;
  b: TerritoryId;
  type: ConnectionType;
}

export const LAYOUT_05_REGIONS: MapRegion[] = [
  { id: "northern-central-norway", code: "R01", name: "Northern & Central Norway" },
  { id: "western-southern-norway", code: "R02", name: "Western & Southern Norway" },
  { id: "central-sweden", code: "R03", name: "Central Sweden" },
  { id: "southern-sweden", code: "R04", name: "Southern Sweden" },
  { id: "denmark-skane", code: "R05", name: "Denmark & Skåne" },
  { id: "finland-karelia", code: "R06", name: "Finland & Karelia" },
  { id: "greenland-north-atlantic", code: "R07", name: "Greenland & North Atlantic Isles" },
  { id: "iceland", code: "R08", name: "Iceland" },
  { id: "scotland", code: "R09", name: "Scotland" },
  { id: "ireland", code: "R10", name: "Ireland" },
  { id: "england-wales", code: "R11", name: "England & Wales" },
  { id: "continental-gateway", code: "R12", name: "Continental Gateway" },
  { id: "southern-baltic", code: "R13", name: "Southern Baltic" },
  { id: "eastern-baltic", code: "R14", name: "Eastern Baltic" },
  { id: "novgorod-ladoga", code: "R15", name: "Novgorod & Ladoga" },
  { id: "western-rus", code: "R16", name: "Western Rus" },
  { id: "kievan-rus", code: "R17", name: "Kievan Rus" },
];

const T = (code: string, id: string, name: string, regionId: RegionId): MapTerritory => ({
  id,
  code,
  name,
  regionId,
});

export const LAYOUT_05_TERRITORIES: MapTerritory[] = [
  T("T01", "finnmark", "Finnmark", "northern-central-norway"),
  T("T02", "troms", "Troms", "northern-central-norway"),
  T("T03", "nordland", "Nordland", "northern-central-norway"),
  T("T04", "trondelag", "Trøndelag", "northern-central-norway"),
  T("T05", "more", "Møre", "western-southern-norway"),
  T("T06", "sogn", "Sogn", "western-southern-norway"),
  T("T07", "hordaland", "Hordaland", "western-southern-norway"),
  T("T08", "rogaland", "Rogaland", "western-southern-norway"),
  T("T09", "ostlandet", "Østlandet", "western-southern-norway"),
  T("T10", "jamtland", "Jämtland", "central-sweden"),
  T("T11", "varmland", "Värmland", "central-sweden"),
  T("T12", "svealand", "Svealand", "central-sweden"),
  T("T13", "gotaland", "Götaland", "southern-sweden"),
  T("T14", "oland", "Öland", "southern-sweden"),
  T("T15", "gotland", "Gotland", "southern-sweden"),
  T("T16", "jutland", "Jutland", "denmark-skane"),
  T("T17", "danish-isles", "Danish Isles", "denmark-skane"),
  T("T18", "skane", "Skåne", "denmark-skane"),
  T("T19", "finland", "Finland", "finland-karelia"),
  T("T20", "lappland", "Lappland", "finland-karelia"),
  T("T21", "karelia", "Karelia", "finland-karelia"),
  T("T22", "greenland-east", "Greenland East", "greenland-north-atlantic"),
  T("T23", "greenland-west", "Greenland West", "greenland-north-atlantic"),
  T("T24", "faroe-islands", "Faroe Islands", "greenland-north-atlantic"),
  T("T25", "shetland", "Shetland", "greenland-north-atlantic"),
  T("T26", "orkney", "Orkney", "greenland-north-atlantic"),
  T("T27", "west-iceland", "West Iceland", "iceland"),
  T("T28", "north-iceland", "North Iceland", "iceland"),
  T("T29", "east-iceland", "East Iceland", "iceland"),
  T("T30", "reykjavik-southwest", "Reykjavík & Southwest", "iceland"),
  T("T31", "northern-scotland", "Northern Scotland", "scotland"),
  T("T32", "western-isles-argyll", "Western Isles & Argyll", "scotland"),
  T("T33", "central-scotland", "Central Scotland", "scotland"),
  T("T34", "southern-scotland", "Southern Scotland", "scotland"),
  T("T35", "ulster", "Ulster", "ireland"),
  T("T36", "connacht", "Connacht", "ireland"),
  T("T37", "southern-ireland", "Southern Ireland", "ireland"),
  T("T38", "northumbria", "Northumbria", "england-wales"),
  T("T39", "yorkshire", "Yorkshire", "england-wales"),
  T("T40", "mercia", "Mercia", "england-wales"),
  T("T41", "wessex", "Wessex", "england-wales"),
  T("T42", "wales", "Wales", "england-wales"),
  T("T43", "frisia", "Frisia", "continental-gateway"),
  T("T44", "flanders", "Flanders", "continental-gateway"),
  T("T45", "saxony", "Saxony", "continental-gateway"),
  T("T46", "brittany", "Brittany", "continental-gateway"),
  T("T47", "mecklenburg", "Mecklenburg", "southern-baltic"),
  T("T48", "pomerania", "Pomerania", "southern-baltic"),
  T("T49", "rugia", "Rugia", "southern-baltic"),
  T("T50", "prussia", "Prussia", "southern-baltic"),
  T("T51", "liv-coast", "Liv Coast", "eastern-baltic"),
  T("T52", "curonian-lands", "Curonian Lands", "eastern-baltic"),
  T("T53", "semigallia", "Semigallia", "eastern-baltic"),
  T("T54", "estonian-lands", "Estonian Lands", "eastern-baltic"),
  T("T55", "staraya-ladoga", "Staraya Ladoga", "novgorod-ladoga"),
  T("T56", "novgorod", "Novgorod", "novgorod-ladoga"),
  T("T57", "pskov", "Pskov", "novgorod-ladoga"),
  T("T58", "belozero", "Belozero", "novgorod-ladoga"),
  T("T59", "polotsk", "Polotsk", "western-rus"),
  T("T60", "vitebsk-upper-dvina", "Vitebsk / Upper Dvina", "western-rus"),
  T("T61", "smolensk", "Smolensk", "western-rus"),
  T("T62", "volhynia", "Volhynia", "western-rus"),
  T("T63", "kyiv", "Kyiv", "kievan-rus"),
  T("T64", "chernihiv", "Chernihiv", "kievan-rus"),
  T("T65", "pereiaslav", "Pereiaslav", "kievan-rus"),
  T("T66", "lower-dnieper", "Lower Dnieper", "kievan-rus"),
];

/** Territories that must never have land links (G-006, Scandinavia decisions). */
export const ISLAND_TERRITORY_IDS: TerritoryId[] = [
  "oland", "gotland", "danish-isles", "rugia",
  "faroe-islands", "shetland", "orkney",
  "greenland-east", "greenland-west",
];

const pairs = (type: ConnectionType, list: string): MapEdge[] =>
  list
    .trim()
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [a, b] = line.split(/\s+/);
      return { a, b, type };
    });

export const LAYOUT_05_EDGES: MapEdge[] = [
  // Batch 1 — Scandinavia and Denmark (G-014)
  ...pairs("land", `
    finnmark troms
    troms nordland
    nordland trondelag
    trondelag more
    more sogn
    sogn hordaland
    hordaland rogaland
    sogn ostlandet
    hordaland ostlandet
    rogaland ostlandet
    trondelag jamtland
    jamtland varmland
    varmland ostlandet
    varmland svealand
    svealand gotaland
    gotaland skane
    finnmark lappland
    lappland finland
    lappland karelia
    finland karelia
    finland staraya-ladoga
    karelia staraya-ladoga
  `),
  ...pairs("coastal", `
    finnmark troms
    troms nordland
    nordland trondelag
    trondelag more
    more sogn
    sogn hordaland
    hordaland rogaland
    rogaland ostlandet
    ostlandet jutland
    ostlandet gotaland
    rogaland jutland
    jutland danish-isles
    danish-isles skane
    skane gotaland
    gotaland oland
    oland gotland
    gotland svealand
    svealand finland
    svealand estonian-lands
    finland karelia
  `),
  // Batch 2 — North Atlantic and Iceland (G-015)
  ...pairs("land", `
    west-iceland north-iceland
    north-iceland east-iceland
    east-iceland reykjavik-southwest
    reykjavik-southwest west-iceland
  `),
  ...pairs("coastal", `
    west-iceland north-iceland
    north-iceland east-iceland
    east-iceland reykjavik-southwest
    reykjavik-southwest west-iceland
    greenland-east greenland-west
    faroe-islands shetland
    shetland orkney
    orkney western-isles-argyll
    orkney northern-scotland
  `),
  ...pairs("open-ocean", `
    greenland-east west-iceland
    faroe-islands east-iceland
    western-isles-argyll reykjavik-southwest
    connacht reykjavik-southwest
    faroe-islands hordaland
    shetland more
    orkney frisia
  `),
  // Batch 3 — British Isles (G-016)
  ...pairs("land", `
    northern-scotland central-scotland
    northern-scotland western-isles-argyll
    central-scotland western-isles-argyll
    central-scotland southern-scotland
    western-isles-argyll southern-scotland
    southern-scotland northumbria
    northumbria yorkshire
    yorkshire mercia
    mercia wessex
    mercia wales
    ulster connacht
    connacht southern-ireland
    ulster southern-ireland
  `),
  ...pairs("coastal", `
    western-isles-argyll ulster
    western-isles-argyll northern-scotland
    ulster connacht
    connacht southern-ireland
    ulster southern-scotland
    southern-ireland wales
    southern-ireland wessex
    wessex brittany
    wales wessex
    wessex flanders
    northern-scotland central-scotland
    central-scotland northumbria
    northumbria yorkshire
    yorkshire mercia
    mercia frisia
  `),
  ...pairs("open-ocean", `
    rogaland mercia
  `),
  // Batch 4 — Continental Gateway and Baltic (G-017)
  ...pairs("land", `
    jutland frisia
    jutland saxony
    frisia flanders
    flanders saxony
    frisia saxony
    saxony mecklenburg
    mecklenburg pomerania
    pomerania prussia
    prussia curonian-lands
    curonian-lands semigallia
    semigallia liv-coast
    liv-coast estonian-lands
  `),
  ...pairs("coastal", `
    jutland frisia
    brittany flanders
    brittany southern-ireland
    danish-isles mecklenburg
    mecklenburg pomerania
    pomerania rugia
    rugia danish-isles
    rugia gotland
    gotland prussia
    gotland liv-coast
    gotland curonian-lands
    prussia liv-coast
    liv-coast estonian-lands
    estonian-lands karelia
  `),
  // Batch 5 — Rus (G-018)
  ...pairs("land", `
    staraya-ladoga novgorod
    staraya-ladoga belozero
    novgorod belozero
    novgorod pskov
    pskov polotsk
    pskov estonian-lands
    pskov liv-coast
    polotsk semigallia
    polotsk vitebsk-upper-dvina
    vitebsk-upper-dvina smolensk
    polotsk smolensk
    polotsk volhynia
    smolensk kyiv
    smolensk chernihiv
    chernihiv kyiv
    chernihiv pereiaslav
    kyiv pereiaslav
    kyiv volhynia
    pereiaslav lower-dnieper
  `),
];

/** Builds each territory's connection list from the undirected edge list. */
export function buildConnectionIndex(
  edges: MapEdge[] = LAYOUT_05_EDGES,
): Record<TerritoryId, TerritoryConnection[]> {
  const index: Record<TerritoryId, TerritoryConnection[]> = {};

  for (const territory of LAYOUT_05_TERRITORIES) {
    index[territory.id] = [];
  }

  for (const edge of edges) {
    index[edge.a]?.push({ territoryId: edge.b, type: edge.type });
    index[edge.b]?.push({ territoryId: edge.a, type: edge.type });
  }

  return index;
}
