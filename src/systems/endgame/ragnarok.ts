/**
 * Ragnarök track (§10; D-059, approved for playtesting 1 December 2026).
 *
 * A public, shared track from 0 to 18 that can move both ways. Stages:
 *   0–5   calm
 *   6–11  Stage 1, Omens: Gathering gives 1 less in each region (minimum 0);
 *         recruiting costs +1 Provision per warrior.
 *   12–17 Stage 2, Fimbulwinter: Gathering is halved (rounded down) in each region;
 *         expeditions cost 2 Provisions per warrior; open-ocean crossings are
 *         forbidden; ports produce no Fish. The Stage 1 recruiting surcharge still applies.
 *   18    Stage 3, Ragnarök: the game ends at once with normal scoring.
 *
 * All values are PROVISIONAL. This module only depends on types so that any
 * system can read the current stage without import cycles.
 */
import type { GameState, ResourceType } from "../../engine/types";
import type { ProductionResult } from "../resources/production";

export const RAGNAROK_MAX = 18;
export const RAGNAROK_STAGE_THRESHOLDS = { omens: 6, fimbulwinter: 12, ragnarok: 18 } as const;

/** How far each event moves the track (positive = towards Ragnarök). */
export const RAGNAROK_TRIGGERS = {
  clanEliminated: 3,
  settlementCaptured: 1,
  crusadeDeclared: 7,
  catastrophicEvent: 2,
  allianceBrokenByAttack: 2,
  christianisation: -5,
  peacefulRound: -1,
} as const;

export type RagnarokStage = 0 | 1 | 2 | 3;

export const RAGNAROK_STAGE_NAMES: Record<RagnarokStage, string> = {
  0: "Calm",
  1: "Omens",
  2: "Fimbulwinter",
  3: "Ragnarök",
};

export function ragnarokLevel(state: GameState): number {
  return state.ragnarok ?? 0;
}

export function stageForLevel(level: number): RagnarokStage {
  if (level >= RAGNAROK_STAGE_THRESHOLDS.ragnarok) return 3;
  if (level >= RAGNAROK_STAGE_THRESHOLDS.fimbulwinter) return 2;
  if (level >= RAGNAROK_STAGE_THRESHOLDS.omens) return 1;
  return 0;
}

export function ragnarokStage(state: GameState): RagnarokStage {
  return stageForLevel(ragnarokLevel(state));
}

/** Moves the track, clamped to 0–18. Returns the new state and any stage change. */
export function moveRagnarok(state: GameState, amount: number): { state: GameState; from: RagnarokStage; to: RagnarokStage } {
  const from = ragnarokStage(state);
  const level = Math.max(0, Math.min(RAGNAROK_MAX, ragnarokLevel(state) + amount));
  const next = { ...state, ragnarok: level };
  return { state: next, from, to: stageForLevel(level) };
}

/** Provisions each warrior costs to begin an expedition (land or sea). */
export function expeditionProvisionsPerWarrior(state: GameState): number {
  return ragnarokStage(state) >= 2 ? 2 : 1;
}

/** Provisions to begin an expedition with this many warriors (per warrior; per army in the OPEN-039 experiment). */
export function expeditionCost(state: GameState, warriors: number): number {
  if (warriors <= 0) return 0;
  return state.balanceVariant?.expeditionCostPerArmy ? expeditionProvisionsPerWarrior(state) : warriors * expeditionProvisionsPerWarrior(state);
}

/** Extra Provisions per recruited warrior while the Omens or Fimbulwinter last. */
export function recruitmentProvisionsSurcharge(state: GameState): number {
  return ragnarokStage(state) >= 1 ? 1 : 0;
}

export function oceanClosed(state: GameState): boolean {
  return ragnarokStage(state) >= 2;
}

export function portsProduceFish(state: GameState): boolean {
  return ragnarokStage(state) < 2;
}

const ORDER: ResourceType[] = ["timber", "iron", "provisions", "fish", "silver"];

/**
 * Applies the stage's Gathering reduction region by region. Results are
 * merged into one entry per region and resource. Stage 1 removes 1 from the
 * region's total; Stage 2 halves it (rounded down). Losses come off the
 * largest resource first (ties: Timber, Iron, Provisions, Fish, Silver).
 */
export function reduceGathering(state: GameState, results: ProductionResult[]): ProductionResult[] {
  const stage = ragnarokStage(state);
  if (stage === 0 || !results.length) return results;

  const byRegion = new Map<string, Map<ResourceType, ProductionResult>>();
  for (const r of results) {
    const region = byRegion.get(r.regionId) ?? new Map<ResourceType, ProductionResult>();
    const existing = region.get(r.resource);
    region.set(r.resource, existing ? { ...existing, amount: existing.amount + r.amount } : { ...r });
    byRegion.set(r.regionId, region);
  }

  const reduced: ProductionResult[] = [];
  for (const region of byRegion.values()) {
    const entries = [...region.values()];
    const total = entries.reduce((sum, e) => sum + e.amount, 0);
    const keep = stage >= 2 ? Math.floor(total / 2) : Math.max(0, total - 1);
    let toRemove = total - keep;
    while (toRemove > 0) {
      entries.sort((a, b) => b.amount - a.amount || ORDER.indexOf(a.resource) - ORDER.indexOf(b.resource));
      entries[0] = { ...entries[0], amount: entries[0].amount - 1 };
      toRemove -= 1;
    }
    reduced.push(...entries.filter((e) => e.amount > 0));
  }
  return reduced;
}
