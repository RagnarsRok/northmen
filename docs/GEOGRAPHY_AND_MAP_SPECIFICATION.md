# NORTHMEN — Geography and Map Specification

**Version:** 0.1 draft, 28 November 2026
**Status:** Provisional (pending review). Nothing in this document is a confirmed rule until approved and recorded in `DECISIONS.md` (items G-001 to G-009).
**Source:** the previous AI platform's handover audit of 28 November 2026. The original map files (spreadsheets, map images, adjacency workbooks) are not yet in this repository; see "Reference material needed" below.

## 1. Working layout: Geographical Master Layout 0.5

66 playable territories in 17 regions. Territory names are working labels that still need historical and geographical checking.

| # | Region | Territories | Count |
|---|---|---|---|
| 1 | Northern & Central Norway | Finnmark, Troms, Nordland, Trøndelag | 4 |
| 2 | Western & Southern Norway | Møre, Sogn, Hordaland, Rogaland, Østlandet | 5 |
| 3 | Central Sweden | Jämtland, Värmland, Svealand | 3 |
| 4 | Southern Sweden | Götaland, Öland, Gotland | 3 |
| 5 | Denmark & Skåne | Jutland, Danish Isles, Skåne | 3 |
| 6 | Finland & Karelia | Finland, Lappland, Karelia | 3 |
| 7 | Greenland & North Atlantic Isles | Greenland East, Greenland West, Faroe Islands, Shetland, Orkney | 5 |
| 8 | Iceland | West Iceland, North Iceland, East Iceland, Reykjavík & Southwest | 4 |
| 9 | Scotland | Northern Scotland, Western Isles & Argyll, Central Scotland, Southern Scotland | 4 |
| 10 | Ireland | Ulster, Connacht, Southern Ireland | 3 |
| 11 | England & Wales | Northumbria, Yorkshire, Mercia, Wessex, Wales | 5 |
| 12 | Continental Gateway | Frisia, Flanders, Saxony, Brittany | 4 |
| 13 | Southern Baltic | Mecklenburg, Pomerania, Rugia, Prussia | 4 |
| 14 | Eastern Baltic | Liv Coast, Curonian Lands, Semigallia, Estonian Lands | 4 |
| 15 | Novgorod & Ladoga | Staraya Ladoga, Novgorod, Pskov, Belozero | 4 |
| 16 | Western Rus | Polotsk, Vitebsk / Upper Dvina, Smolensk, Volhynia | 4 |
| 17 | Kievan Rus | Kyiv, Chernihiv, Pereiaslav, Lower Dnieper | 4 |
| | **Total** | | **66** |

**Greenland (G-010, confirmed):** Greenland East and Greenland West are the Norse Eastern and Western Settlements, both on the southwest coast, not halves of the island.

**North America exploration theatre:** Helluland, Markland and Vinland, shown in a separate inset and not counted among the 66. Their identifications are scholarly interpretations, not surveyed territories. Exploration mechanics (discovery, rewards, repeat visits) are open.

## 1a. Connections
All connections were approved on 28 November 2026 (G-014 to G-018) and are listed in `MAP_CONNECTIONS_DRAFT.md`. They are encoded in `src/data/map/layout05.ts` and checked automatically.

**Land masses:** the land network splits into the mainland (Scandinavia, Finland, the Baltic, Rus and the Continental Gateway except Brittany: 40 territories), Great Britain (9), Ireland (3), Iceland (4), Brittany (1) and the islands (one each). Brittany has no land neighbour because Francia is not on the map; it is reached by sea only.

## 2. Map rules (provisional)
- Ocean spaces are not territories. Maritime routes connect coastal territories.
- Rivers are geographical features only and create no movement routes.
- Land adjacency must be validated from the final territory polygons. A connected graph is not proof that a border is real.
- Borders are drawn by hand against real coastlines and plausible historical regions. No invented land bridges.
- Automated Voronoi subdivision is rejected as final geometry.

## 3. Adjacency notes from earlier drafts (not final)
- Jutland–Frisia is the continental land gateway, subject to polygon validation.
- Danish Isles, Gotland and Öland are islands, reached by sea only. The earlier Götaland–Öland land edge was removed.
- Skåne is separated from Jutland and the Danish Isles by straits, so access is by sea.
- Jämtland–Trøndelag is a land connection only if the final polygons meet.
- Novgorod–Belozero was a stopgap land edge to avoid an isolated territory; it is not confirmed.
- Norway's borders should follow fjords, mountains and coastlines. Lappland is a broad inland territory, not a copy of modern borders.
- Gnezdovo is a landmark within Smolensk, not a territory.

## 4. Still open
- Final names, borders, anchor points and polygons for all 66 territories.
- Open-ocean route categories and surcharges (connections themselves approved: G-014 to G-018).
- Terrain, resources and port sites are approved (G-019 to G-021, `MAP_TERRITORY_ATTRIBUTES_DRAFT.md`); balance still to be tested.
- Starting territories are random from a five-territory pool at least 4 land moves apart (G-022, G-023); balance still to be tested.
- Whether "Option B" from earlier discussions is Layout 0.5 (G-009).

## 5. Superseded material
Do not use these as the current map: the 54-region spreadsheet (`NORTHMEN_Region_and_Resource_Master_Table_0.1.xlsx`), the 68-territory layouts and adjacency workbooks, and the 50-, 65- and 77-territory map images. Generated map images are style references only; their names and geography are not authoritative.

## 6. Recommended approval sequence (Recommendation)
1. Approve the territory list. 2. Place territory anchor points. 3. Draw borders by hand. 4. Validate land adjacency. 5. Assign sea routes, resources, ports and starting positions.

## 7. Base-map source (Provisional)
The current coastline reference was rendered from intermediate-resolution GSHHS data via Basemap. It is a modern reference, not final board art. Natural Earth 1:10m was looked at as a higher-resolution option; check its licence before adopting it. A north–south stretch (1.42× around 59°N) was used in one draft as a layout treatment, not a geographic fact.

## 8. Reference material needed
Add to `docs/reference/map/`: the region spreadsheet, the map images, any adjacency workbooks, and the Layout 0.5 / Option B description.
