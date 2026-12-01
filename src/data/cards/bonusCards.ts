/**
 * Bonus Card catalogue, Draft 0.1 — approved for play-testing 1 Dec 2026
 * (D-055). Values are provisional. Review table: docs/CARDS_BONUS_DRAFT.md.
 *
 * Card instance ids are "<code>-<copy>", e.g. "B05-2", so a card's type can
 * always be recovered from its id (hands store ids only).
 */
import type { ActionCard } from "../../engine/types";

/** The command a card can be played with. "defend" is the defender's battle choice. */
export type CardContext =
  | "march"
  | "sail"
  | "oceanVoyage"
  | "battleRound"
  | "resolveSettlementEvent"
  | "buildOutpost"
  | "upgradeSettlement"
  | "buildLongboat"
  | "buildPort"
  | "recruit"
  | "gather"
  | "transport"
  | "defend";

export type BonusCardKind =
  | "forced-march"
  | "supply-train"
  | "fair-winds"
  | "skilled-navigator"
  | "battle-fury"
  | "berserkers"
  | "siege-engineers"
  | "plunder"
  | "master-builders"
  | "shipwrights"
  | "harbour-masons"
  | "call-to-arms"
  | "mercenaries"
  | "bountiful-harvest"
  | "market-day"
  | "hidden-hoard"
  | "swift-carts"
  | "shield-wall"
  | "ambush";

export interface BonusCardType {
  code: string;
  kind: BonusCardKind;
  name: string;
  /** Short label of what it is played with. */
  playedWith: string;
  effect: string;
  contexts: CardContext[];
  copies: number;
}

export const BONUS_CARD_TYPES: BonusCardType[] = [
  { code: "B01", kind: "forced-march", name: "Forced March", playedWith: "March", effect: "The army may move up to 4 territories instead of 3.", contexts: ["march"], copies: 3 },
  { code: "B02", kind: "supply-train", name: "Supply Train", playedWith: "March or Sail", effect: "This expedition costs no Provisions.", contexts: ["march", "sail"], copies: 3 },
  { code: "B03", kind: "fair-winds", name: "Fair Winds", playedWith: "Sail", effect: "The longboat may follow up to 7 coastal links instead of 5.", contexts: ["sail"], copies: 3 },
  { code: "B04", kind: "skilled-navigator", name: "Skilled Navigator", playedWith: "Ocean crossing", effect: "Draw 2 Voyage Events; the more favourable one applies, the other is discarded.", contexts: ["oceanVoyage"], copies: 2 },
  { code: "B05", kind: "battle-fury", name: "Battle Fury", playedWith: "Battle round (attacker)", effect: "+1 to your highest die this round.", contexts: ["battleRound"], copies: 3 },
  { code: "B06", kind: "berserkers", name: "Berserkers", playedWith: "Battle round (attacker)", effect: "Roll one extra die this round, up to 4.", contexts: ["battleRound"], copies: 2 },
  { code: "B07", kind: "siege-engineers", name: "Siege Engineers", playedWith: "Battle against a settlement", effect: "The settlement's defence bonus is 1 lower (minimum 0) for the rest of this battle.", contexts: ["battleRound"], copies: 2 },
  { code: "B08", kind: "plunder", name: "Plunder", playedWith: "Battle (attacker)", effect: "If you capture the settlement in this battle, take up to 3 Silver from the defender's stores in that region.", contexts: ["battleRound", "resolveSettlementEvent"], copies: 2 },
  { code: "B09", kind: "master-builders", name: "Master Builders", playedWith: "Build Outpost or Upgrade", effect: "Costs 1 less of each resource (minimum 0).", contexts: ["buildOutpost", "upgradeSettlement"], copies: 3 },
  { code: "B10", kind: "shipwrights", name: "Shipwrights", playedWith: "Build longboat", effect: "Costs 1 less Timber and 1 less Silver.", contexts: ["buildLongboat"], copies: 2 },
  { code: "B11", kind: "harbour-masons", name: "Harbour Masons", playedWith: "Build port", effect: "No rival surcharge, and 1 less Timber.", contexts: ["buildPort"], copies: 2 },
  { code: "B12", kind: "call-to-arms", name: "Call to Arms", playedWith: "Recruit", effect: "Recruit 1 warrior beyond this settlement's capacity this turn (still paid for).", contexts: ["recruit"], copies: 3 },
  { code: "B13", kind: "mercenaries", name: "Mercenaries", playedWith: "Recruit", effect: "Pay 2 Silver per warrior instead of 1 Provision and 1 Silver.", contexts: ["recruit"], copies: 2 },
  { code: "B14", kind: "bountiful-harvest", name: "Bountiful Harvest", playedWith: "Gather", effect: "+1 extra of each resource type gathered in each region.", contexts: ["gather"], copies: 3 },
  { code: "B15", kind: "market-day", name: "Market Day", playedWith: "Gather or Transport", effect: "Also exchange Fish for Silver at 2 : 1, up to 3 Silver (main settlement's region for Gather, destination region for Transport).", contexts: ["gather", "transport"], copies: 3 },
  { code: "B16", kind: "hidden-hoard", name: "Hidden Hoard", playedWith: "Gather", effect: "Also gain 2 Silver in your main settlement's region.", contexts: ["gather"], copies: 2 },
  { code: "B17", kind: "swift-carts", name: "Swift Carts", playedWith: "Transport", effect: "The destination region needs only a territory you control, not a settlement.", contexts: ["transport"], copies: 2 },
  { code: "B18", kind: "shield-wall", name: "Shield Wall", playedWith: "Defending a battle round", effect: "+1 to your highest defending die this round (or the settlement die if no warriors defend).", contexts: ["defend"], copies: 3 },
  { code: "B19", kind: "ambush", name: "Ambush", playedWith: "When your territory is attacked", effect: "The attacker rolls 1 fewer die in the first round.", contexts: ["defend"], copies: 2 },
];

const BY_CODE = new Map(BONUS_CARD_TYPES.map((t) => [t.code, t]));

/** The card type of a card instance id such as "B05-2". */
export function cardType(cardId: string): BonusCardType | undefined {
  return BY_CODE.get(cardId.split("-")[0]);
}

/** The full card object for an instance id (for the discard pile). */
export function cardObject(cardId: string): ActionCard {
  const type = cardType(cardId);
  return { id: cardId, name: type?.name ?? cardId, description: type?.effect ?? "" };
}

/** All 47 cards, one object per copy. */
export function createBonusCardDeck(): ActionCard[] {
  return BONUS_CARD_TYPES.flatMap((type) =>
    Array.from({ length: type.copies }, (_, i) => cardObject(`${type.code}-${i + 1}`)),
  );
}
