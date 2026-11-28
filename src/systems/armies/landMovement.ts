import type { ArmyId, GameState, PlayerId, TerritoryId } from "../../engine/types";

/**
 * D-047 (28 Nov 2026, replaces D-037/D-038): every territory entered costs
 * 1 Provision per moving warrior (provisional value), and a group's movement
 * ends when it enters a territory its clan does not control.
 */
export const PROVISIONS_PER_WARRIOR_PER_STEP = 1;

export interface LandExpedition {
  id: string;
  playerId: PlayerId;
  /** Provisions paid so far across all moves in this expedition. */
  provisionsPaid: number;
  groups: Array<{ armyId: ArmyId; territoryId: TerritoryId; active: boolean }>;
}

export interface ExpeditionStartResult { state: GameState; expedition: LandExpedition }
export interface MovementResult {
  state: GameState;
  expedition: LandExpedition;
  encounter?: { territoryId: TerritoryId; enemyArmyIds: ArmyId[] };
  /** True when the group stopped because it entered territory its clan does not control. */
  stoppedAtBorder: boolean;
  provisionsPaid: number;
}

function getRegionalPool(state: GameState, playerId: PlayerId, territoryId: TerritoryId) {
  const territory = state.territories.find(t => t.id === territoryId);
  if (!territory) throw new Error("Territory does not exist.");
  const region = state.regions.find(r => r.id === territory.regionId);
  if (!region) throw new Error("Territory region does not exist.");
  const pool = region.storage[playerId];
  if (!pool) throw new Error("Player has no resource pool in this region.");
  return { region, pool };
}

/** Starts a land expedition. Nothing is paid until the armies actually move. */
export function startLandExpedition(state: GameState, playerId: PlayerId, armyIds: ArmyId[], expeditionId: string): ExpeditionStartResult {
  if (!armyIds.length || new Set(armyIds).size !== armyIds.length) throw new Error("Select one or more distinct armies.");
  const armies = armyIds.map(id => state.armies.find(a => a.id === id));
  if (armies.some(a => !a)) throw new Error("Every selected army must exist.");
  const selected = armies as NonNullable<(typeof armies)[number]>[];
  if (selected.some(a => a.ownerId !== playerId || a.longboatId)) throw new Error("Only your land armies can join a land expedition.");
  if (selected.some(a => a.territoryId !== selected[0].territoryId)) throw new Error("Armies must meet in the same territory before combining for an expedition.");
  return { state, expedition: { id: expeditionId, playerId, provisionsPaid: 0, groups: selected.map(a => ({ armyId: a.id, territoryId: a.territoryId, active: true })) } };
}

/**
 * Moves one group along land links. Movement ends on entering a territory the
 * clan does not control, or one containing an enemy army or settlement
 * (encounter). Any route beyond that point is ignored. The group pays
 * 1 Provision per warrior per territory entered, from the regional pool where
 * the move began; the move is refused if that pool cannot pay.
 */
export function moveExpeditionGroup(state: GameState, expedition: LandExpedition, armyId: ArmyId, route: TerritoryId[]): MovementResult {
  const group = expedition.groups.find(g => g.armyId === armyId);
  const army = state.armies.find(a => a.id === armyId);
  if (!group || !group.active || !army || army.ownerId !== expedition.playerId || army.longboatId) throw new Error("This army is not an active group in the expedition.");
  if (!route.length || route[0] !== group.territoryId) throw new Error("Route must begin in the army's current territory.");
  let current = group.territoryId;
  let steps = 0;
  let encounter: MovementResult["encounter"];
  let stoppedAtBorder = false;
  for (const nextId of route.slice(1)) {
    const from = state.territories.find(t => t.id === current);
    const edge = from?.connections.find(c => c.territoryId === nextId && c.type === "land");
    if (!edge) throw new Error(`No land connection exists from ${current} to ${nextId}.`);
    const next = state.territories.find(t => t.id === nextId);
    const enemyArmies = state.armies.filter(a => !a.longboatId && a.territoryId === nextId && a.ownerId !== expedition.playerId);
    const enemySettlement = state.settlements.some(s => s.territoryId === nextId && s.ownerId !== expedition.playerId);
    current = nextId;
    steps += 1;
    if (enemyArmies.length || enemySettlement) {
      encounter = { territoryId: nextId, enemyArmyIds: enemyArmies.map(a => a.id) };
      break;
    }
    if (next?.ownerId !== expedition.playerId) {
      stoppedAtBorder = true;
      break;
    }
  }
  const cost = steps * army.warriorCount * PROVISIONS_PER_WARRIOR_PER_STEP;
  const { region, pool } = getRegionalPool(state, expedition.playerId, group.territoryId);
  if (pool.provisions < cost) throw new Error(`Not enough Provisions: this march costs ${cost} (${army.warriorCount} warriors × ${steps} territories).`);
  const paidState = { ...state, regions: state.regions.map(r => r.id === region.id ? { ...r, storage: { ...r.storage, [expedition.playerId]: { ...pool, provisions: pool.provisions - cost } } } : r) };
  const nextState = { ...paidState, armies: paidState.armies.map(a => a.id === armyId ? { ...a, territoryId: current } : a) };
  const stopped = Boolean(encounter) || stoppedAtBorder;
  const nextExpedition = { ...expedition, provisionsPaid: expedition.provisionsPaid + cost, groups: expedition.groups.map(g => g.armyId === armyId ? { ...g, territoryId: current, active: !stopped } : g) };
  return { state: nextState, expedition: nextExpedition, encounter, stoppedAtBorder, provisionsPaid: cost };
}

export function stopExpeditionGroup(expedition: LandExpedition, armyId: ArmyId): LandExpedition {
  if (!expedition.groups.some(g => g.armyId === armyId && g.active)) throw new Error("Army is not an active expedition group.");
  return { ...expedition, groups: expedition.groups.map(g => g.armyId === armyId ? { ...g, active: false } : g) };
}
