function content(value) {
    const iterate =
      typeof value === "string" ? undefined : value?.[iteratorKey];
    if (typeof iterate !== "function") {
      return emitBlock(value);
    }

    // Reuse the method from a potentially stateful getter, with its original
    // receiver. The for-of loop closes the iterator if the host rejects a block.
    const blocks = { [iteratorKey]: () => apply(iterate, value, []) };
    for (const block of blocks) {
      emitBlock(block);
    }
  }
describe("helper actions in active rolls", () => {
  it("uses a verified helper to replace one die and moves it to Used Cards", () => {
    const deck = createPlaceholderBaseDeck().map(card => card.kind === "helper"
      ? { ...card, verified:true, placeholder:false, name:card.id,
          effectText:"Verified test helper", replacementFace:"varesejalg" as DieFace }
      : card);
    const game = createGameState(["A","B"],0,deck);
    const helperId = game.cardLedger.newCards.find(id => game.cardLedger.cards[id].kind === "helper")!;
    const cards = { ...game.cardLedger.cards, [helperId]:{...game.cardLedger.cards[helperId],zone:{kind:"player" as const,playerId:"p1"}} };
    const ledger = {
      ...game.cardLedger,
      cards,
      newCards:game.cardLedger.newCards.filter(id=>id!==helperId),
      playerCards:{...game.cardLedger.playerCards,p1:[...game.cardLedger.playerCards.p1,helperId]}
    };
    const rolling = { ...game, phase:"challenge" as const, challengeTarget:"north",
      dice:["ussisona","vibu","nui","kilp","nui"] as DieFace[], cardLedger:ledger };
    const next = reducer(rolling,{type:"USE_HELPER",helperCardId:helperId,dieIndex:4});
    expect(next.dice[4]).toBe("varesejalg");
    expect(next.cardLedger.usedCards).toContain(helperId);
    expect(next.cardLedger.playerCards.p1).not.toContain(helperId);
    expect(assertLedgerIntegrity(next.cardLedger)).toBe(true);
  });
});
