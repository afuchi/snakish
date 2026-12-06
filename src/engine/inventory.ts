import { claimBoardCardForPoints, discardPlayerCard, markPlayerCardUsed, type CardLedger } from "./cardLedger";

export interface InventoryEntry {
  cardId: string;
  kind: string;
  used: boolean;
  placeholder: boolean;
}

export function playerInventory(ledger:CardLedger,playerId:string):InventoryEntry[] {
  return (ledger.playerCards[playerId]??[]).map(cardId=>{
    const card=ledger.cards[cardId];
    return {cardId,kind:card.kind,used:card.used,placeholder:!!card.placeholder};
  });
}

/** Marks a selected helper as spent; its actual effect must be supplied by verified card data. */
export function spendHelper(ledger:CardLedger,cardId:string,playerId:string) {
  const card=ledger.cards[cardId];
  if(!card||card.kind!=="helper"||card.placeholder)return {ok:false as const,ledger,reason:"Only a transcribed helper card can be activated."};
  return markPlayerCardUsed(ledger,cardId,playerId);
}

export function unusedHelpers(ledger:CardLedger,playerId:string):string[] {
  return playerInventory(ledger,playerId).filter(card=>card.kind==="helper"&&!card.used&&!card.placeholder).map(card=>card.cardId);
}


export type HelperRewardResult =
  | { ok: true; ledger: CardLedger; helperCardId: string; rewardCardId: string }
  | { ok: false; ledger: CardLedger; reason: string };

/**
 * Resolves decisive help on a board challenge: the helper is discarded and
 * the challenged board card goes to the helper owner's scoring pile.
 */
export function awardBoardCardToHelper(
  ledger: CardLedger,
  helperCardId: string,
  helperPlayerId: string,
  boardSlotId: string
): HelperRewardResult {
  const helper = ledger.cards[helperCardId];
  if (!helper || helper.kind !== "helper" || helper.placeholder || helper.used ||
      helper.zone.kind !== "player" || helper.zone.playerId !== helperPlayerId) {
    return { ok: false, ledger, reason: "A usable helper owned by that player is required." };
  }
  if (!ledger.boardCards[boardSlotId]) {
    return { ok: false, ledger, reason: "There is no challenge card in that board slot." };
  }
  const spent = discardPlayerCard(ledger, helperCardId, helperPlayerId);
  if (!spent.ok) return { ok: false, ledger, reason: spent.reason };
  const reward = claimBoardCardForPoints(spent.ledger, boardSlotId, helperPlayerId);
  if (!reward.ok) return { ok: false, ledger, reason: reward.reason };
  return { ok: true, ledger: reward.ledger, helperCardId, rewardCardId: reward.card.id };
}
