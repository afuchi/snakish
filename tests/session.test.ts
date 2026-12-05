import { describe, expect, it } from "vitest";
import { assertLedgerIntegrity } from "../src/engine/cardLedger";
import { createOpeningSession, createPlaceholderBaseDeck } from "../src/engine/session";

describe("opening game session", () => {
  it("builds the full placeholder base deck from the component manifest", () => {
    const deck = createPlaceholderBaseDeck();
    expect(deck).toHaveLength(80);
    expect(new Set(deck.map(card => card.id)).size).toBe(80);
    expect(deck.every(card => card.placeholder)).toBe(true);
  });

  it("combines setup dealing, opening board and shuffled New Cards deck", () => {
    const session = createOpeningSession(["p1","p2","p3"], () => 0);
    expect(session.ledger.playerCards.p1).toHaveLength(4);
    expect(session.ledger.playerCards.p2).toHaveLength(4);
    expect(session.ledger.playerCards.p3).toHaveLength(4);
    expect(session.ledger.boardCards.home).toBe(session.homeCardId);
    expect(["north","east","south","west"].every(slot=>!!session.ledger.boardCards[slot])).toBe(true);
    expect(session.openingLandscapeCardIds).toHaveLength(4);
    expect(Object.keys(session.ledger.boardCards)).toHaveLength(5);
    expect(session.ledger.newCards).toHaveLength(80 - 12 - 5);
    expect(assertLedgerIntegrity(session.ledger)).toBe(true);
  });

  it("rejects duplicate player IDs", () => {
    expect(() => createOpeningSession(["p1","p1"])).toThrow();
  });
});
