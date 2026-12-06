import { describe, expect, it } from "vitest";
import { assertLedgerIntegrity } from "../src/engine/cardLedger";
import { createGameState, reducer } from "../src/engine/game";

describe("Rabamine card resolution", () => {
  function withTopCard(kind: "owl-egg" | "helper" | "enemy" | "landscape") {
    const state = createGameState(["A", "B"]);
    const cardId = state.cardLedger.newCards.find(id => state.cardLedger.cards[id].kind === kind);
    if (!cardId) throw new Error("The placeholder deck is missing " + kind);
    const newCards = [cardId, ...state.cardLedger.newCards.filter(id => id !== cardId)];
    return { ...state, phase: "snatch" as const, cardLedger: { ...state.cardLedger, newCards } };
  }

  it("adds a drawn owl egg to the active player's hand and life total", () => {
    const state = withTopCard("owl-egg");
    const next = reducer(state, { type: "END_SNATCH" });
    expect(next.players[0].eggs).toBe(state.players[0].eggs + 1);
    expect(next.cardLedger.playerCards.p1).toContain(state.cardLedger.newCards[0]);
    expect(next.phase).toBe("travel");
    expect(next.turnIndex).toBe(1);
    expect(assertLedgerIntegrity(next.cardLedger)).toBe(true);
  });

  it("adds a drawn helper to the active player's inventory", () => {
    const state = withTopCard("helper");
    const next = reducer(state, { type: "END_SNATCH" });
    expect(next.cardLedger.playerCards.p1).toContain(state.cardLedger.newCards[0]);
    expect(next.phase).toBe("travel");
    expect(assertLedgerIntegrity(next.cardLedger)).toBe(true);
  });

  it("pauses on an untranscribed enemy or landscape instead of inventing its effect", () => {
    for (const kind of ["enemy", "landscape"] as const) {
      const state = withTopCard(kind);
      const next = reducer(state, { type: "END_SNATCH" });
      expect(next.phase).toBe("pending-card");
      expect(next.pendingCardId).toBe(state.cardLedger.newCards[0]);
      expect(next.cardLedger.revealedCards).toContain(next.pendingCardId);
      expect(assertLedgerIntegrity(next.cardLedger)).toBe(true);
    }
  });


  it("still performs Rabamine after the active player loses their final egg", () => {
    const state = withTopCard("owl-egg");
    const eliminated = {
      ...state,
      players: state.players.map((player, index) => index === 0
        ? { ...player, eggs: 0, eliminated: true }
        : player)
    };
    const next = reducer(eliminated, { type: "END_SNATCH" });
    expect(next.cardLedger.playerCards.p1).toContain(state.cardLedger.newCards[0]);
    expect(next.players[0].eggs).toBe(1);
    expect(next.players[0].eliminated).toBe(true);
    expect(next.turnIndex).toBe(1);
    expect(next.phase).toBe("travel");
    expect(assertLedgerIntegrity(next.cardLedger)).toBe(true);
  });

  it("ends the game when the New Cards deck is empty", () => {
    const state = createGameState(["A", "B"]);
    const empty = { ...state, phase: "snatch" as const, cardLedger: { ...state.cardLedger, newCards: [] } };
    const next = reducer(empty, { type: "END_SNATCH" });
    expect(next.phase).toBe("finished");
    expect(next.message).toContain("Mäng lõppes");
  });
});
