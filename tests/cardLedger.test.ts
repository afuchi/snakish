import { describe, expect, it } from "vitest";
import { assertLedgerIntegrity, claimBoardCard, claimBoardCardForPoints, placeRevealedCardOnBoard, createCardLedger, discardBoardCard, discardPlayerCard, drawToBoard, markPlayerCardUsed, revealTopCard, claimRevealedCard } from "../src/engine/cardLedger";
import type { SetupDeckCard } from "../src/engine/setup";

const deck: SetupDeckCard[] = [
  { id: "land-a", kind: "landscape" },
  { id: "enemy-a", kind: "enemy" },
  { id: "helper-a", kind: "helper" },
  { id: "egg-a", kind: "owl-egg" }
];

describe("physical card ledger", () => {
  it("tracks every card in exactly one zone", () => {
    const ledger = createCardLedger(deck, { north: "land-a" }, { p1: ["egg-a"] });
    expect(ledger.newCards).toEqual(["enemy-a", "helper-a"]);
    expect(assertLedgerIntegrity(ledger)).toBe(true);
  });

  it("draws the next card into an empty board slot without changing its identity", () => {
    const start = createCardLedger(deck);
    const draw = drawToBoard(start, "north");
    expect(draw.ok).toBe(true);
    if (!draw.ok) return;
    expect(draw.card.id).toBe("land-a");
    expect(draw.card.zone).toEqual({ kind: "board", landscapeId: "north" });
    expect(assertLedgerIntegrity(draw.ledger)).toBe(true);
    expect(drawToBoard(draw.ledger, "north").ok).toBe(false);
  });

  it("claims a board card into a player's inventory", () => {
    const draw = drawToBoard(createCardLedger(deck), "north");
    if (!draw.ok) throw new Error(draw.reason);
    const claim = claimBoardCard(draw.ledger, "north", "p1");
    expect(claim.ok).toBe(true);
    if (!claim.ok) return;
    expect(claim.ledger.playerCards.p1).toEqual(["land-a"]);
    expect(assertLedgerIntegrity(claim.ledger)).toBe(true);
  });

  it("moves a conquered board card into the separate points pile", () => {
    const start = createCardLedger(deck, { north: "land-a" });
    const claim = claimBoardCardForPoints(start, "north", "p1");
    expect(claim.ok).toBe(true);
    if (!claim.ok) return;
    expect(claim.ledger.pointsCards.p1).toEqual(["land-a"]);
    expect(claim.ledger.playerCards.p1).toBeUndefined();
    expect(claim.card.zone).toEqual({ kind: "points", playerId: "p1" });
    expect(assertLedgerIntegrity(claim.ledger)).toBe(true);
  });

  it("reveals the top New Cards card and transfers an egg or helper into a hand", () => {
    const start = createCardLedger(deck, {}, {}, ["egg-a", "helper-a", "enemy-a", "land-a"]);
    const revealed = revealTopCard(start);
    expect(revealed.ok).toBe(true);
    if (!revealed.ok) return;
    expect(revealed.card.id).toBe("egg-a");
    expect(revealed.card.zone).toEqual({ kind: "revealed" });
    const claimed = claimRevealedCard(revealed.ledger, "egg-a", "p1");
    expect(claimed.ok).toBe(true);
    if (!claimed.ok) return;
    expect(claimed.ledger.playerCards.p1).toEqual(["egg-a"]);
    expect(assertLedgerIntegrity(claimed.ledger)).toBe(true);
  });

  it("allows a player card to be used once, then discarded", () => {
    const start = createCardLedger(deck, {}, { p1: ["helper-a"] });
    const used = markPlayerCardUsed(start, "helper-a", "p1");
    expect(used.ok).toBe(true);
    if (!used.ok) return;
    expect(markPlayerCardUsed(used.ledger, "helper-a", "p1").ok).toBe(false);
    const discarded = discardPlayerCard(used.ledger, "helper-a", "p1");
    expect(discarded.ok).toBe(true);
    if (!discarded.ok) return;
    expect(discarded.ledger.usedCards).toContain("helper-a");
    expect(assertLedgerIntegrity(discarded.ledger)).toBe(true);
  });

  it("moves a board card to Used Cards and preserves the zone invariant", () => {
    const start = createCardLedger(deck, { east: "land-a" });
    const discarded = discardBoardCard(start, "east");
    expect(discarded.ok).toBe(true);
    if (!discarded.ok) return;
    expect(discarded.ledger.usedCards).toEqual(["land-a"]);
    expect(assertLedgerIntegrity(discarded.ledger)).toBe(true);
  });

  it("rejects duplicate physical card identities", () => {
    expect(() => createCardLedger([{ id: "same", kind: "enemy" }, { id: "same", kind: "helper" }])).toThrow();
  });

  it("places a revealed landscape into a newly chosen board slot", () => {
    const start = createCardLedger(deck, {}, {}, ["land-a", "enemy-a", "helper-a", "egg-a"]);
    const revealed = revealTopCard(start);
    expect(revealed.ok).toBe(true);
    if (!revealed.ok) return;
    const placed = placeRevealedCardOnBoard(revealed.ledger, "land-a", "new-slot");
    expect(placed.ok).toBe(true);
    if (!placed.ok) return;
    expect(placed.ledger.boardCards["new-slot"]).toBe("land-a");
    expect(placed.card.zone).toEqual({kind:"board",landscapeId:"new-slot"});
    expect(assertLedgerIntegrity(placed.ledger)).toBe(true);
  });
});
