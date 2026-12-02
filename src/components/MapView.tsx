import type { GameState, TerritoryId } from "../engine/types";
import { LAYOUT_05_POSITIONS } from "../data/map/layout05Positions";
import { CHRISTIAN_REGION_IDS } from "../systems/endgame/christianisation";

/**
 * Prototype map view: territories as labelled nodes at approximate
 * geographic positions, with land, coastal and open-ocean links drawn
 * between them. This is a development view, not board art.
 */

const WIDTH = 990;

/** Territories whose label sits to the left of the node to avoid overlaps. */
const LABEL_LEFT = new Set([
  "hordaland", "rogaland", "more", "western-isles-argyll", "southern-scotland", "ulster", "connacht",
  "southern-ireland", "wales", "west-iceland", "reykjavik-southwest", "greenland-east",
  "danish-isles", "jutland", "gotaland", "polotsk", "kyiv", "volhynia", "frisia", "brittany",
  "mecklenburg", "faroe-islands", "orkney", "northern-scotland",
]);

/** Labels centred above (-) or below (+) the node where neither side fits. */
const LABEL_VERTICAL: Record<string, number> = {
  varmland: 18, ostlandet: -13, skane: 18, gotland: -13, "curonian-lands": 18, oland: 18,
};
const HEIGHT = 560;

/** Compresses the empty North Atlantic west of 10°W so the board stays readable. */
function project([lon, lat]: [number, number]): [number, number] {
  const compressedLon = lon < -10 ? -10 + (lon + 10) * 0.55 : lon;
  return [(compressedLon + 34) * 11.9 + 70, (71 - lat) * 22.5 + 24];
}

interface Props {
  state: GameState;
  selectedId: TerritoryId | null;
  destinations: Set<TerritoryId>;
  /** Destinations that would start a battle. */
  attackTargets?: Set<TerritoryId>;
  /** Destinations reached by an open-ocean crossing. */
  oceanTargets?: Set<TerritoryId>;
  onSelect: (id: TerritoryId) => void;
}

export function MapView({ state, selectedId, destinations, attackTargets, oceanTargets, onSelect }: Props) {
  const colorOf = new Map<string, string>([...state.players.map((p) => [p.id, p.color] as [string, string]), ["neutral", "#6b7680"]]);
  const pos = (id: TerritoryId) => project(LAYOUT_05_POSITIONS[id] ?? [0, 0]);

  const drawn = new Set<string>();
  const edges: { a: TerritoryId; b: TerritoryId; type: string }[] = [];
  for (const t of state.territories) {
    for (const c of t.connections) {
      const key = `${c.type}:${[t.id, c.territoryId].sort().join("|")}`;
      if (drawn.has(key)) continue;
      drawn.add(key);
      edges.push({ a: t.id, b: c.territoryId, type: c.type });
    }
  }

  return (
    <svg className="map" viewBox={`0 0 ${WIDTH} ${HEIGHT}`} role="img" aria-label="NORTHMEN map">
      <rect width={WIDTH} height={HEIGHT} className="map-sea" />

      {edges.map((e) => {
        const [x1, y1] = pos(e.a);
        const [x2, y2] = pos(e.b);
        return <line key={`${e.type}-${e.a}-${e.b}`} x1={x1} y1={y1} x2={x2} y2={y2} className={`edge edge-${e.type}`} />;
      })}

      {state.territories.map((t) => {
        const [x, y] = pos(t.id);
        const owner = t.ownerId ? colorOf.get(t.ownerId) : undefined;
        const settlement = state.settlements.find((s) => s.territoryId === t.id);
        const port = state.ports.find((p) => p.territoryId === t.id);
        const armies = state.armies.filter((a) => a.territoryId === t.id && !a.longboatId);
        // One badge per clan present, so both sides of a battle are visible.
        const byOwner = new Map<string, number>();
        for (const a of armies) byOwner.set(a.ownerId, (byOwner.get(a.ownerId) ?? 0) + a.warriorCount);
        const occupier = state.occupations?.[t.id];

        return (
          <g
            key={t.id}
            className={`node${selectedId === t.id ? " selected" : ""}${destinations.has(t.id) ? " destination" : ""}`}
            transform={`translate(${x} ${y})`}
            onClick={() => onSelect(t.id)}
          >
            <title>{`${t.name}${CHRISTIAN_REGION_IDS.has(t.regionId) ? " · Christian land" : ""}${state.discoveries?.[t.id] ? " · undiscovered" : ""}`}</title>
            <circle r={11} className="hit" />
            {CHRISTIAN_REGION_IDS.has(t.regionId) && <circle r={10.5} className="christian-ring" />}
            {state.discoveries?.[t.id] && (
              <g transform="translate(0 -15)" className="discovery-marker">
                <circle r={4.5} />
                <text textAnchor="middle" dy={2.5}>?</text>
              </g>
            )}
            {destinations.has(t.id) && <circle r={14} className={attackTargets?.has(t.id) ? "dest-ring attack" : oceanTargets?.has(t.id) ? "dest-ring ocean" : "dest-ring"} />}
            {state.pendingBattle?.territoryId === t.id && <circle r={16} className="battle-ring" />}
            {occupier && <circle r={12} className="occupation-ring" style={{ stroke: colorOf.get(occupier) }} />}
            <circle r={8} className="territory" style={{ fill: owner ?? "#26394a" }} />
            {t.portSite && <rect x={-3} y={9} width={6} height={3} className={port ? "port-built" : "port-site"} />}
            {settlement && (
              settlement.isMainSettlement
                ? <path d="M0,-5 L4,-1 L4,4 L-4,4 L-4,-1 Z" className="settlement main" />
                : <rect x={-3} y={-3} width={6} height={6} className="settlement" />
            )}
            {[...byOwner.entries()].map(([ownerId, count], i) => (
              <g key={ownerId} transform={`translate(${9 - i * 18} -9)`}>
                <circle r={6.5} style={{ fill: colorOf.get(ownerId) }} className="army-badge" />
                <text className="army-count" textAnchor="middle" dy={3}>{count}</text>
              </g>
            ))}
            {state.longboats.filter((b) => b.territoryId === t.id).map((b, i) => (
              <path
                key={b.id}
                transform={`translate(${-12 - i * 9} 8)`}
                d="M-4,0 L4,0 L2.5,3 L-2.5,3 Z M0,0 L0,-5 L3,-1.5 Z"
                className="boat"
                style={{ fill: b.ownerId ? colorOf.get(b.ownerId) : "#6b7680" }}
              >
                <title>{`Longboat${state.armies.some((a) => a.longboatId === b.id) ? " (crewed)" : ""}`}</title>
              </path>
            ))}
            <text
              className="label"
              textAnchor={t.id in LABEL_VERTICAL ? "middle" : LABEL_LEFT.has(t.id) ? "end" : "start"}
              x={t.id in LABEL_VERTICAL ? 0 : LABEL_LEFT.has(t.id) ? -11 : 11}
              y={LABEL_VERTICAL[t.id] ?? 3}
            >
              {t.name}
            </text>
          </g>
        );
      })}
    </svg>
  );
}
