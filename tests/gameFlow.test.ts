import { describe, expect, it } from "vitest";
import { assertLedgerIntegrity } from "../src/engine/cardLedger";
import { createGameState, reducer } from "../src/engine/game";
import { createPlaceholderBaseDeck } from "../src/engine/session";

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

describe("Rabamine landscape placement", () => {
  function verifiedLandscapeGame() {
    const deck = createPlaceholderBaseDeck().map(card => card.kind === "landscape"
      ? { ...card, verified:true, placeholder:false, name:card.id,
          roads:{n:true,e:true,s:true,w:true}, requirement:{ussisona:1}, points:2, evilMark:false }
      : card);
    const game = createGameState(["A","B"],0,deck);
    const cardId = game.cardLedger.newCards.find(id => game.cardLedger.cards[id].kind === "landscape");
    if (!cardId) throw new Error("No landscape card remains in New Cards");
    return { ...game, phase:"snatch" as const,
      cardLedger:{ ...game.cardLedger, newCards:[cardId,...game.cardLedger.newCards.filter(id=>id!==cardId)] } };
  }

  it("places a verified drawn landscape and passes the turn", () => {
    const state = verifiedLandscapeGame();
    const revealed = reducer(state,{type:"END_SNATCH"});
    expect(revealed.phase).toBe("pending-card");
    const cardId = revealed.pendingCardId!;
    const placed = reducer(revealed,{type:"PLACE_LANDSCAPE",x:0,y:-2,quarterTurns:0});
    expect(placed.phase).toBe("travel");
    expect(placed.turnIndex).toBe(1);
    expect(placed.board[cardId].position).toEqual({x:0,y:-2});
    expect(placed.cardLedger.boardCards[cardId]).toBe(cardId);
    expect(placed.pendingCardId).toBeNull();
    expect(assertLedgerIntegrity(placed.cardLedger)).toBe(true);
  });

  it("ends the game after the final New Cards landscape is placed", () => {
    const state = verifiedLandscapeGame();
    const finalCardId = state.cardLedger.newCards[0];
    const rest = state.cardLedger.newCards.slice(1);
    const cards = { ...state.cardLedger.cards };
    rest.forEach(id => { cards[id] = { ...cards[id], zone:{kind:"used-cards"} }; });
    const final = { ...state, cardLedger:{
      ...state.cardLedger, cards, newCards:[finalCardId], usedCards:[...state.cardLedger.usedCards,...rest]
    } };
    const revealed = reducer(final,{type:"END_SNATCH"});
    const placed = reducer(revealed,{type:"PLACE_LANDSCAPE",x:0,y:-2,quarterTurns:0});
    expect(placed.phase).toBe("finished");
    expect(placed.cardLedger.boardCards[finalCardId]).toBe(finalCardId);
  });
});
