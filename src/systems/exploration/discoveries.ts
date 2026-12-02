/**
 * Discoveries (D-069, approved for playtesting 2 December 2026; basis D-006:
 * exploration reveals hidden opportunities).
 *
 * At setup, 16 Discovery tokens are shuffled and one is placed face down on
 * each of the 9 remote sites (Iceland, Greenland & North Atlantic Isles); the
 * other 7 are set aside unseen. The first clan to gain control of a site takes
 * its token, reveals it and applies it at once. Each site gives its Discovery
 * once. Values are provisional.
 */
import type { GameState, PlayerId, ResourceType, TerritoryId } from "../../engine/types";
import { addToStore } from "../resources/stores";
import { drawActionCards } from "../cards/actionCards";
import { addInfluence } from "../endgame/christianisation";

export const DISCOVERY_SITE_IDS: TerritoryId[] = [
  "greenland-east",
  "greenland-west",
  "faroe-islands",
  "shetland",
  "orkney",
  "west-iceland",
  "north-iceland",
  "east-iceland",
  "reykjavik-southwest",
];

export type DiscoveryKind =
  | "walrus-ivory"
  | "driftwood-shore"
  | "bird-cliffs"
  | "rich-fishing-grounds"
  | "bog-iron"
  | "gyrfalcons"
  | "saga-of-the-voyage"
  | "sea-charts"
  | "settlers-join"
  | "ruins-of-the-papar"
  | "empty-shore";

export interface DiscoveryType {
  code: string;
  kind: DiscoveryKind;
  name: string;
  effect: string;
  tokens: number;
}

export const DISCOVERY_TYPES: DiscoveryType[] = [
  { code: "D1", kind: "walrus-ivory", name: "Walrus Ivory", effect: "+3 Silver.", tokens: 2 },
  { code: "D2", kind: "driftwood-shore", name: "Driftwood Shore", effect: "+4 Timber.", tokens: 2 },
  { code: "D3", kind: "bird-cliffs", name: "Bird Cliffs", effect: "+4 Provisions.", tokens: 2 },
  { code: "D4", kind: "rich-fishing-grounds", name: "Rich Fishing Grounds", effect: "This territory produces +1 Fish every round while you control it.", tokens: 2 },
  { code: "D5", kind: "bog-iron", name: "Bog Iron", effect: "+3 Iron.", tokens: 1 },
  { code: "D6", kind: "gyrfalcons", name: "Gyrfalcons", effect: "+2 Silver and +1 VP.", tokens: 1 },
  { code: "D7", kind: "saga-of-the-voyage", name: "Saga of the Voyage", effect: "+1 VP.", tokens: 2 },
  { code: "D8", kind: "sea-charts", name: "Sea Charts", effect: "Draw 2 Bonus Cards.", tokens: 1 },
  { code: "D9", kind: "settlers-join", name: "Settlers Join You", effect: "+2 warriors in this territory.", tokens: 1 },
  { code: "D10", kind: "ruins-of-the-papar", name: "Ruins of the Papar", effect: "+1 Christian influence.", tokens: 1 },
  { code: "D11", kind: "empty-shore", name: "Empty Shore", effect: "Nothing: not every voyage pays.", tokens: 1 },
];

/** Token ids look like "D4-2" (type code, copy number). */
export function discoveryType(tokenId: string): DiscoveryType | undefined {
  const code = tokenId.split("-")[0];
  return DISCOVERY_TYPES.find((t) => t.code === code);
}

export function createDiscoveryTokens(): string[] {
  return DISCOVERY_TYPES.flatMap((t) => Array.from({ length: t.tokens }, (_, i) => `${t.code}-${i + 1}`));
}

/** Shuffles the 16 tokens and places one face down on each site that exists on the map. */
export function placeDiscoveries(state: GameState, random: () => number): GameState {
  const tokens = createDiscoveryTokens();
  for (let i = tokens.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [tokens[i], tokens[j]] = [tokens[j], tokens[i]];
  }
  const sites = DISCOVERY_SITE_IDS.filter((id) => state.territories.some((t) => t.id === id));
  return { ...state, discoveries: Object.fromEntries(sites.map((id, i) => [id, tokens[i]])), discoveriesClaimed: [] };
}

export function hasHiddenDiscovery(state: GameState, territoryId: TerritoryId): boolean {
  return Boolean(state.discoveries?.[territoryId]);
}

/**
 * Claims the Discoveries of sites whose control changed between two states:
 * the new controller takes and applies the token. Returns notes for the chronicle.
 */
export function claimDiscoveries(before: GameState, after: GameState, random: () => number = Math.random): { state: GameState; notes: string[] } {
  let next = after;
  const notes: string[] = [];
  for (const [territoryId, tokenId] of Object.entries(after.discoveries ?? {})) {
    if (!tokenId) continue;
    const was = before.territories.find((t) => t.id === territoryId)?.ownerId;
    const now = next.territories.find((t) => t.id === territoryId)?.ownerId;
    if (!now || now === was || !next.players.some((p) => p.id === now)) continue;
    const applied = applyDiscovery(next, now, territoryId, tokenId, random);
    const { [territoryId]: _taken, ...rest } = applied.state.discoveries ?? {};
    next = {
      ...applied.state,
      discoveries: rest,
      discoveriesClaimed: [...(applied.state.discoveriesClaimed ?? []), { territoryId, tokenId, playerId: now, round: next.round }],
    };
    const place = next.territories.find((t) => t.id === territoryId)?.name ?? territoryId;
    const name = next.players.find((p) => p.id === now)?.name ?? now;
    const type = discoveryType(tokenId)!;
    notes.push(`Discovery in ${place}: ${name} finds ${type.name}. ${type.effect}`, ...applied.notes);
  }
  return { state: next, notes };
}

function applyDiscovery(state: GameState, playerId: PlayerId, territoryId: TerritoryId, tokenId: string, random: () => number): { state: GameState; notes: string[] } {
  const kind = discoveryType(tokenId)?.kind;
  const gain = (s: GameState, resource: ResourceType, n: number) => addToStore(s, playerId, resource, n);
  const vp = (s: GameState, n: number): GameState => ({
    ...s,
    players: s.players.map((p) => (p.id === playerId ? { ...p, discoveryVictoryPoints: (p.discoveryVictoryPoints ?? 0) + n } : p)),
  });
  switch (kind) {
    case "walrus-ivory":
      return { state: gain(state, "silver", 3), notes: [] };
    case "driftwood-shore":
      return { state: gain(state, "timber", 4), notes: [] };
    case "bird-cliffs":
      return { state: gain(state, "provisions", 4), notes: [] };
    case "rich-fishing-grounds":
      return { state: { ...state, fishingGrounds: [...(state.fishingGrounds ?? []), territoryId] }, notes: [] };
    case "bog-iron":
      return { state: gain(state, "iron", 3), notes: [] };
    case "gyrfalcons":
      return { state: vp(gain(state, "silver", 2), 1), notes: [] };
    case "saga-of-the-voyage":
      return { state: vp(state, 1), notes: [] };
    case "sea-charts": {
      const drawn = drawActionCards(state, 2, random);
      return {
        state: {
          ...drawn.state,
          players: drawn.state.players.map((p) => (p.id === playerId ? { ...p, actionCardIds: [...p.actionCardIds, ...drawn.drawnCards.map((c) => c.id)] } : p)),
        },
        notes: [],
      };
    }
    case "settlers-join": {
      const here = state.armies.find((a) => a.ownerId === playerId && a.territoryId === territoryId && !a.longboatId);
      const armies = here
        ? state.armies.map((a) => (a.id === here.id ? { ...a, warriorCount: a.warriorCount + 2 } : a))
        : [...state.armies, { id: `army-discovery-${territoryId}`, ownerId: playerId, territoryId, warriorCount: 2 }];
      return { state: { ...state, armies }, notes: [] };
    }
    case "ruins-of-the-papar": {
      if (state.christianisation) return { state, notes: [] };
      return addInfluence(state, playerId, 1);
    }
    default:
      return { state, notes: [] };
  }
}

/** D4 Rich Fishing Grounds: +1 Fish every round for whoever controls the territory. */
export function fishingGroundsProduction(state: GameState) {
  return (state.fishingGrounds ?? []).flatMap((territoryId) => {
    const t = state.territories.find((x) => x.id === territoryId);
    return t?.ownerId && state.players.some((p) => p.id === t.ownerId)
      ? [{ playerId: t.ownerId, regionId: t.regionId, resource: "fish" as const, amount: 1, source: "primary" as const }]
      : [];
  });
}
