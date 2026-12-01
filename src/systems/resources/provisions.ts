/**
 * Paying Provisions (D-063, approved for playtesting 1 December 2026):
 * Fish may be spent in place of Provisions, 1 for 1, for any cost. Provisions
 * are spent first, then Fish. Fish is still Fish otherwise (Market Day can
 * still exchange it).
 */
import type { ResourceInventory } from "../../engine/types";

/** Provisions a clan can pay from this store: its Provisions plus its Fish. */
export function availableProvisions(inventory: Pick<ResourceInventory, "provisions" | "fish"> | undefined): number {
  return inventory ? inventory.provisions + inventory.fish : 0;
}

/** Spends Provisions (then Fish). Returns null when the store cannot pay. */
export function spendProvisions<T extends Pick<ResourceInventory, "provisions" | "fish">>(inventory: T, amount: number): T | null {
  if (amount <= 0) return inventory;
  if (availableProvisions(inventory) < amount) return null;
  const fromProvisions = Math.min(inventory.provisions, amount);
  return { ...inventory, provisions: inventory.provisions - fromProvisions, fish: inventory.fish - (amount - fromProvisions) };
}

type Cost = Partial<ResourceInventory>;

/** Whether a store can pay a cost, with Fish covering missing Provisions. */
export function canPay(inventory: ResourceInventory | undefined, cost: Cost): boolean {
  return Boolean(inventory && payCost(inventory, cost));
}

/** Pays a cost; Fish beyond any Fish the cost itself needs can cover Provisions. Returns null if unaffordable. */
export function payCost(inventory: ResourceInventory, cost: Cost): ResourceInventory | null {
  const after: ResourceInventory = {
    timber: inventory.timber - (cost.timber ?? 0),
    iron: inventory.iron - (cost.iron ?? 0),
    provisions: inventory.provisions,
    fish: inventory.fish - (cost.fish ?? 0),
    silver: inventory.silver - (cost.silver ?? 0),
  };
  if (after.timber < 0 || after.iron < 0 || after.fish < 0 || after.silver < 0) return null;
  return spendProvisions(after, cost.provisions ?? 0);
}
