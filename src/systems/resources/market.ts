import type { GameState, PlayerId, ResourceInventory, ResourceType } from "../../engine/types";
import { addToStore } from "./stores";

/** Goods that can be sold at the market for Silver (D-070). */
export type TradeGood = Exclude<ResourceType, "silver">;
export const TRADE_GOODS: readonly TradeGood[] = ["timber", "iron", "provisions", "fish"];

export interface MarketTerms {
  /** Goods paid for 1 Silver. */
  rate: number;
  /** Most Silver bought in one Gather. */
  cap: number;
}

/** D-070: every Gather may also sell goods for Silver at 2 : 1, up to 2 Silver. */
export const MARKET: MarketTerms = { rate: 2, cap: 2 };
/** D-070: Market Day (B15) makes that Gather's market 1 : 1, up to 3 Silver. */
export const MARKET_DAY: MarketTerms = { rate: 1, cap: 3 };

export function marketTerms(marketDay: boolean): MarketTerms {
  return marketDay ? MARKET_DAY : MARKET;
}

/**
 * Checks a list of trades against a store: each entry buys 1 Silver for `rate` of that good.
 * Returns the reason when the trades are not allowed.
 */
export function marketProblem(store: ResourceInventory, trades: readonly ResourceType[], terms: MarketTerms): string | null {
  if (trades.length > terms.cap) return `The market sells at most ${terms.cap} Silver per Gather.`;
  const need = new Map<ResourceType, number>();
  for (const good of trades) {
    if (!TRADE_GOODS.includes(good as TradeGood)) return "Only Timber, Iron, Provisions or Fish can be traded for Silver.";
    need.set(good, (need.get(good) ?? 0) + terms.rate);
  }
  for (const [good, amount] of need) {
    if (store[good] < amount) return `Not enough ${good[0].toUpperCase()}${good.slice(1)} to trade (${amount} needed, ${store[good]} in store).`;
  }
  return null;
}

/** Applies valid trades (check with `marketProblem` first). */
export function applyMarket(state: GameState, playerId: PlayerId, trades: readonly TradeGood[], terms: MarketTerms): GameState {
  let next = state;
  for (const good of trades) next = addToStore(next, playerId, good, -terms.rate);
  return trades.length ? addToStore(next, playerId, "silver", trades.length) : next;
}

/** Trades paid from the most plentiful goods first, up to `count` Silver (used by the computer player). */
export function plentifulTrades(store: ResourceInventory, terms: MarketTerms, count = terms.cap): TradeGood[] {
  const left = { ...store };
  const trades: TradeGood[] = [];
  while (trades.length < Math.min(count, terms.cap)) {
    const good = [...TRADE_GOODS].filter((g) => left[g] >= terms.rate).sort((a, b) => left[b] - left[a])[0];
    if (!good) break;
    left[good] -= terms.rate;
    trades.push(good);
  }
  return trades;
}

/** Describes trades for messages, e.g. "4 Timber and 2 Fish". */
export function describeTrades(trades: readonly TradeGood[], terms: MarketTerms): string {
  const paid = new Map<TradeGood, number>();
  for (const good of trades) paid.set(good, (paid.get(good) ?? 0) + terms.rate);
  return [...paid].map(([good, n]) => `${n} ${good[0].toUpperCase()}${good.slice(1)}`).join(" and ");
}
