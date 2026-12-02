/**
 * Central stores (D-065, approved for playtesting 2 December 2026): each clan
 * keeps one store of resources, usable anywhere on the map. Territories still
 * produce where they are, gathering still needs presence in a region, and
 * regional control still scores; production simply goes into the clan's store.
 * Replaces regional storage (D-008) and the Transport action.
 */
import type { GameState, PlayerId, ResourceInventory, ResourceType } from "../../engine/types";
import { availableProvisions, payCost, spendProvisions } from "./provisions";

export const RESOURCE_ORDER: ResourceType[] = ["timber", "iron", "provisions", "fish", "silver"];

export function emptyStore(): ResourceInventory {
  return { timber: 0, iron: 0, provisions: 0, fish: 0, silver: 0 };
}

export function getStore(state: GameState, playerId: PlayerId): ResourceInventory {
  return state.stores?.[playerId] ?? emptyStore();
}

export function setStore(state: GameState, playerId: PlayerId, store: ResourceInventory): GameState {
  return { ...state, stores: { ...(state.stores ?? {}), [playerId]: store } };
}

export function addToStore(state: GameState, playerId: PlayerId, resource: ResourceType, amount: number): GameState {
  const store = getStore(state, playerId);
  return setStore(state, playerId, { ...store, [resource]: Math.max(0, store[resource] + amount) });
}

/** Pays a cost from the clan's store (Fish may cover Provisions, D-063). Returns null if it cannot pay. */
export function payFromStore(state: GameState, playerId: PlayerId, cost: Partial<ResourceInventory>): GameState | null {
  const paid = payCost(getStore(state, playerId), cost);
  return paid ? setStore(state, playerId, paid) : null;
}

export function canPayFromStore(state: GameState, playerId: PlayerId, cost: Partial<ResourceInventory>): boolean {
  return payCost(getStore(state, playerId), cost) !== null;
}

/** Pays Provisions (then Fish) from the store. Returns null if it cannot pay. */
export function spendProvisionsFromStore(state: GameState, playerId: PlayerId, amount: number): GameState | null {
  const paid = spendProvisions(getStore(state, playerId), amount);
  return paid ? setStore(state, playerId, paid) : null;
}

export function provisionsAvailable(state: GameState, playerId: PlayerId): number {
  return availableProvisions(getStore(state, playerId));
}

/**
 * D-065: capturing a settlement takes 1 resource per settlement level
 * (Outpost 1, Village 2, Trading Post 3, Town 4) from the loser's store, chosen
 * by the attacker: `first` is taken first, then Silver, Iron, Timber,
 * Provisions, Fish. Replaces the loss of regional stores (O-007).
 */
export const SPOILS_PER_LEVEL = { outpost: 1, village: 2, "trading-post": 3, town: 4 } as const;
const SPOILS_ORDER: ResourceType[] = ["silver", "iron", "timber", "provisions", "fish"];

export function takeSpoils(
  state: GameState,
  fromId: PlayerId,
  toId: PlayerId,
  amount: number,
  first?: ResourceType,
): { state: GameState; taken: Partial<ResourceInventory> } {
  const from = { ...getStore(state, fromId) };
  const to = { ...getStore(state, toId) };
  const order = first ? [first, ...SPOILS_ORDER.filter((r) => r !== first)] : SPOILS_ORDER;
  const taken: Partial<ResourceInventory> = {};
  let left = amount;
  for (const resource of order) {
    const n = Math.min(left, from[resource]);
    if (!n) continue;
    from[resource] -= n;
    to[resource] += n;
    taken[resource] = n;
    left -= n;
    if (!left) break;
  }
  return { state: setStore(setStore(state, fromId, from), toId, to), taken };
}

export function describeResources(amounts: Partial<ResourceInventory>): string {
  const names: Record<ResourceType, string> = { timber: "Timber", iron: "Iron", provisions: "Provisions", fish: "Fish", silver: "Silver" };
  const parts = RESOURCE_ORDER.filter((r) => (amounts[r] ?? 0) > 0).map((r) => `${amounts[r]} ${names[r]}`);
  return parts.length ? parts.join(", ") : "nothing";
}

/**
 * Save migration (schema 1 → 2): adds each clan's regional stores into one
 * central store and removes the regional storage.
 */
export function centralizeRegionalStores(state: GameState): GameState {
  const regions = state.regions as Array<GameState["regions"][number] & { storage?: Record<PlayerId, ResourceInventory> }>;
  if (!regions.some((r) => r.storage)) return state.stores ? state : { ...state, stores: Object.fromEntries(state.players.map((p) => [p.id, emptyStore()])) };
  const stores: Record<PlayerId, ResourceInventory> = Object.fromEntries(state.players.map((p) => [p.id, { ...emptyStore(), ...(state.stores?.[p.id] ?? {}) }]));
  for (const region of regions) {
    for (const [playerId, inv] of Object.entries(region.storage ?? {})) {
      if (!stores[playerId]) stores[playerId] = emptyStore();
      for (const r of RESOURCE_ORDER) stores[playerId][r] += inv?.[r] ?? 0;
    }
  }
  return { ...state, stores, regions: regions.map(({ storage: _storage, ...rest }) => rest) };
}
