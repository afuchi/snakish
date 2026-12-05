import { markPlayerCardUsed, type CardLedger } from "./cardLedger";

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
