import { describe, expect, it } from "vitest";
import { assertLedgerIntegrity } from "../src/engine/cardLedger";
import { createGameState, reducer } from "../src/engine/game";
import { createPlaceholderBaseDeck } from "../src/engine/session";
import type { DieFace } from "../src/engine/types";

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

describe("landscape challenge validation", () => {
  it("does not resolve a challenge with an incomplete dice roll", () => {
    const state = createGameState(["A","B"]);
    const challenge = {
      ...state,
      phase:"challenge" as const,
      challengeTarget:"north",
      board:{...state.board,north:{...state.board.north,placeholder:false,requirement:{ussisona:1}}},
      dice:["ussisona"] as DieFace[]
    };
    const next = reducer(challenge,{type:"RESOLVE_CHALLENGE"});
    expect(next).toBe(challenge);
    expect(next.phase).toBe("challenge");
  });
});

describe("verified enemy encounters", () => {
  function enemyGame() {
    const deck = createPlaceholderBaseDeck().map(card => card.kind === "enemy"
      ? { ...card, verified:true, placeholder:false, name:card.id,
          fightRequirement:{ussisona:1}, escapeRequirement:{varesejalg:1}, points:2 }
      : card);
    const game = createGameState(["A","B"],0,deck);
    const enemyId = game.cardLedger.newCards.find(id => game.cardLedger.cards[id].kind === "enemy");
    if (!enemyId) throw new Error("No enemy remains in New Cards");
    return { ...game, phase:"snatch" as const,
      cardLedger:{ ...game.cardLedger, newCards:[enemyId,...game.cardLedger.newCards.filter(id=>id!==enemyId)] } };
  }

  it("awards a defeated enemy to the player's scoring pile", () => {
    const drawn = reducer(enemyGame(),{type:"END_SNATCH"});
    expect(drawn.phase).toBe("enemy");
    const rolled = { ...drawn, dice:["ussisona","nui","kilp","vibu","varesejalg"] as DieFace[] };
    const next = reducer(rolled,{type:"RESOLVE_ENEMY"});
    expect(next.players[0].points).toBe(2);
    expect(next.cardLedger.pointsCards.p1).toContain(drawn.pendingCardId);
    expect(next.phase).toBe("travel");
    expect(next.turnIndex).toBe(1);
    expect(assertLedgerIntegrity(next.cardLedger)).toBe(true);
  });


  it("allows switching from fighting to escaping after the dice have been rolled", () => {
    const drawn = reducer(enemyGame(),{type:"END_SNATCH"});
    const rolled = { ...drawn, dice:["nui","nui","nui","nui","nui"] as DieFace[] };
    const switched = reducer(rolled,{type:"CHOOSE_ENEMY_APPROACH",approach:"escape"});
    expect(switched.enemyApproach).toBe("escape");
    const escapeRoll = { ...switched, dice:["varesejalg","nui","kilp","vibu","ussisona"] as DieFace[] };
    const next = reducer(escapeRoll,{type:"RESOLVE_ENEMY"});
    expect(next.cardLedger.usedCards).toContain(drawn.pendingCardId);
    expect(next.players[0].eggs).toBe(drawn.players[0].eggs);
  });

  it("discards an escaped enemy without taking an owl egg", () => {
    const drawn = reducer(enemyGame(),{type:"END_SNATCH"});
    const escape = reducer(drawn,{type:"CHOOSE_ENEMY_APPROACH",approach:"escape"});
    const rolled = { ...escape, dice:["varesejalg","nui","kilp","vibu","ussisona"] as DieFace[] };
    const next = reducer(rolled,{type:"RESOLVE_ENEMY"});
    expect(next.cardLedger.usedCards).toContain(drawn.pendingCardId);
    expect(next.players[0].eggs).toBe(drawn.players[0].eggs);
    expect(next.players[0].points).toBe(0);
    expect(next.phase).toBe("travel");
    expect(assertLedgerIntegrity(next.cardLedger)).toBe(true);
  });

  it("discards a failed enemy and one egg while leaving the pawn on its landscape", () => {
    const drawn = reducer(enemyGame(),{type:"END_SNATCH"});
    const onLandscape = { ...drawn, players:drawn.players.map((p,i)=>i===0?{...p,position:"north"}:p) };
    const rolled = { ...onLandscape, dice:["vibu","nui","kilp","vibu","nui"] as DieFace[] };
    const next = reducer(rolled,{type:"RESOLVE_ENEMY"});
    expect(next.players[0].position).toBe("north");
    expect(next.players[0].eggs).toBe(drawn.players[0].eggs-1);
    expect(next.cardLedger.usedCards).toContain(drawn.pendingCardId);
    expect(next.cardLedger.usedCards.some(id=>next.cardLedger.cards[id].kind==="owl-egg")).toBe(true);
    expect(assertLedgerIntegrity(next.cardLedger)).toBe(true);
  });
});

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
      board:{...game.board,north:{...game.board.north,placeholder:false}},
      dice:["ussisona","vibu","nui","kilp","nui"] as DieFace[], cardLedger:ledger };
    const next = reducer(rolling,{type:"USE_HELPER",helperCardId:helperId,dieIndex:4});
    expect(next.dice[4]).toBe("varesejalg");
    expect(next.cardLedger.usedCards).toContain(helperId);
    expect(next.cardLedger.playerCards.p1).not.toContain(helperId);
    expect(assertLedgerIntegrity(next.cardLedger)).toBe(true);
  });
});
