import { describe, expect, it } from "vitest";
import { canTravelBetween } from "../src/engine/board";
import { createGameState } from "../src/engine/game";
import { createPlaceholderBaseDeck } from "../src/engine/session";
import { parseGameSave } from "../src/engine/save";

describe("transcribed card catalogue in new games", () => {
  it("uses verified opening landscape names, roads, tasks and physical IDs", () => {
    const deck = createPlaceholderBaseDeck().map((card, index) => {
      if (card.kind !== "landscape" || index > 4) return card;
      return {
        ...card,
        name: `Test Landscape ${index}`,
        printedText: "Printed card flavour text",
        artAsset: "/cards/test-landscape.jpg",
        verified: true,
        placeholder: false,
        roads: { n: true, e: false, s: false, w: false },
        requirement: { ussisona: 2 },
        points: 3,
        evilMark: index === 2
      };
    });
    const game = createGameState(["A", "B"], 0, deck);
    const north = game.board.north;
    expect(north.cardId).toBe(game.openingLandscapeCardIds[0]);
    expect(north.name).toBe(game.cardLedger.cards[north.cardId!].name);
    expect(north.name).toContain("Test Landscape");
    expect(north.placeholder).toBe(false);
    expect(north.requirement).toEqual({ ussisona: 2 });
    expect(north.printedText).toBe("Printed card flavour text");
    expect(north.artAsset).toBe("/cards/test-landscape.jpg");
    expect(north.points).toBe(3);
    expect(north.cardId).toBe(game.cardLedger.boardCards.north);
    expect(canTravelBetween(game.board, "home", "north")).toBe(true);
    expect(game.board.east.cardId).toBe(game.openingLandscapeCardIds[1]);
    expect(game.board.east.name).toBe(game.cardLedger.cards[game.board.east.cardId!].name);
    expect(game.board.east.evilMark).toBe(true);
    expect(parseGameSave(JSON.stringify(game))).not.toBeNull();
  });

  it("recognizes the verified Meeme landscape from its transcribed name", () => {
    const deck = createPlaceholderBaseDeck().map((card, index) =>
      card.kind === "landscape" && index === 2
        ? { ...card, name: "Meeme", verified: true, placeholder: false,
            roads: { n: true, e: true, s: true, w: true },
            requirement: {}, points: 0, evilMark: false }
        : card
    );
    const game = createGameState(["A", "B"], 0, deck);
    expect(game.board.east.kind).toBe("meeme");
  });
});
