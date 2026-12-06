import { describe, expect, it } from "vitest";
import { canTravelBetween } from "../src/engine/board";
import { createGameState } from "../src/engine/game";
import { createPlaceholderBaseDeck } from "../src/engine/session";

describe("transcribed card catalogue in new games", () => {
  it("uses verified opening landscape names, roads, tasks and physical IDs", () => {
    const deck = createPlaceholderBaseDeck().map((card, index) => {
      if (card.kind !== "landscape" || index > 3) return card;
      return {
        ...card,
        name: `Test Landscape ${index + 1}`,
        verified: true,
        placeholder: false,
        roads: { n: true, e: false, s: false, w: false },
        requirement: { ussisona: 2 },
        points: 3,
        evilMark: index === 1
      };
    });
    const game = createGameState(["A", "B"], 0, deck);
    const north = game.board.north;
    expect(north.name).toBe("Test Landscape 1");
    expect(north.placeholder).toBe(false);
    expect(north.requirement).toEqual({ ussisona: 2 });
    expect(north.points).toBe(3);
    expect(north.cardId).toBe(game.cardLedger.boardCards.north);
    expect(canTravelBetween(game.board, "home", "north")).toBe(true);
    expect(game.board.east.name).toBe("Test Landscape 2");
    expect(game.board.east.evilMark).toBe(true);
  });

  it("recognizes the verified Meeme landscape from its transcribed name", () => {
    const deck = createPlaceholderBaseDeck().map((card, index) =>
      card.kind === "landscape" && index === 1
        ? { ...card, name: "Meeme", verified: true, placeholder: false,
            roads: { n: true, e: true, s: true, w: true },
            requirement: {}, points: 0, evilMark: false }
        : card
    );
    const game = createGameState(["A", "B"], 0, deck);
    expect(game.board.east.kind).toBe("meeme");
  });
});
