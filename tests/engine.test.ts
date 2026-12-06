import { describe, expect, it } from "vitest";
import { meetsRequirement } from "../src/engine/dice";
import { createGameState, initialState, reducer } from "../src/engine/game";
import { createPlaceholderBaseDeck } from "../src/engine/session";
import type { DieFace, GameState } from "../src/engine/types";

describe("rune dice", () => {
  it("matches the required symbols", () => {
    const roll: DieFace[] = ["ussisona", "varesejalg", "nui", "kilp", "vibu"];
    expect(meetsRequirement(roll, { ussisona: 1, varesejalg: 1 })).toBe(true);
    expect(meetsRequirement(roll, { ussisona: 2, varesejalg: 1 })).toBe(false);
  });

  it("rejects empty requirements and rolls that do not contain five dice", () => {
    const complete: DieFace[] = ["ussisona", "varesejalg", "nui", "kilp", "vibu"];
    expect(meetsRequirement(complete, {})).toBe(false);
    expect(meetsRequirement(complete.slice(0, 4), { ussisona: 1 })).toBe(false);
    expect(meetsRequirement(complete, { ussisona: 0 })).toBe(false);
  });

  it("uses two Muhu Mänd symbols as one missing symbol", () => {
    const roll: DieFace[] = ["ussisona", "muhu-mand", "muhu-mand", "kilp", "nui"];
    expect(meetsRequirement(roll, { ussisona: 1, varesejalg: 1 })).toBe(true);
  });
});


function verifiedTestGame() {
  const deck = createPlaceholderBaseDeck().map(card => card.kind === "landscape"
    ? { ...card, verified: true, placeholder: false, name: card.id,
        roads: { n: true, e: true, s: true, w: true },
        requirement: { ussisona: 1, varesejalg: 1 }, points: 1, evilMark: true }
    : card);
  return createGameState(["A", "B"], 0, deck);
}

describe("turn foundation", () => {
  it("keeps the physical card ledger IDs aligned with opening board slots", () => {
    expect(initialState.board.home.cardId).toBe(initialState.cardLedger.boardCards.home);
    for (const slot of ["north", "east", "south", "west"]) {
      expect(initialState.board[slot].cardId).toBe(initialState.cardLedger.boardCards[slot]);
    }
  });

  it("allows a player to travel out from Kodu and return along connected roads", () => {
    const outbound = reducer(initialState, { type: "MOVE", destination: "north" });
    expect(outbound.players[0].position).toBe("north");
    const returned = reducer({ ...outbound, phase: "travel" }, { type: "MOVE", destination: "home" });
    expect(returned.players[0].position).toBe("home");
  });

  it("claims a completed landscape for the scoring pile and replaces its board slot", () => {
    const start = verifiedTestGame();
    const conqueredCardId = start.board.north.cardId;
    let state = reducer(start, { type: "MOVE", destination: "north" });
    state = { ...state, dice: ["ussisona", "varesejalg", "nui", "kilp", "vibu"] };
    state = reducer(state, { type: "RESOLVE_CHALLENGE" });
    expect(state.players[0].points).toBe(1);
    expect(state.cardLedger.pointsCards.p1).toHaveLength(1);
    expect(state.cardLedger.boardCards.north).toBeDefined();
    expect(state.board.north.cardId).toBe(conqueredCardId);
    expect(state.board.north.underCardId).toBe(state.cardLedger.boardCards.north);
    expect(state.board.north.looted).toBe(true);
    expect(state.phase).toBe("snatch");
  });

  it("returns a failed challenge to Kodu and only removes an egg for an evil-mark landscape", () => {
    const start = verifiedTestGame();
    let state: GameState = reducer(start, { type: "MOVE", destination: "east" });
    state = { ...state, dice: ["ussisona", "ussisona", "ussisona", "ussisona", "ussisona"] };
    state = reducer(state, { type: "RESOLVE_CHALLENGE" });
    expect(state.players[0].position).toBe("home");
    expect(state.players[0].eggs).toBe(4);
  });
});
