import { describe, expect, it } from "vitest";
import { createGameState } from "../src/engine/game";
import { parseGameSave } from "../src/engine/save";

describe("local game save validation", () => {
  it("restores a complete game state", () => {
    const state = createGameState(["A", "B"], 1);
    expect(parseGameSave(JSON.stringify(state))).toEqual(state);
  });

  it("rejects malformed JSON and structurally incomplete saves", () => {
    expect(parseGameSave("{broken")).toBeNull();
    expect(parseGameSave(JSON.stringify({ players: [], turnIndex: 0 }))).toBeNull();
  });

  it("rejects corrupted card zones and invalid active-player indexes", () => {
    const state = createGameState(["A", "B"]);
    const corrupted = structuredClone(state);
    corrupted.cardLedger.newCards.pop();
    expect(parseGameSave(JSON.stringify(corrupted))).toBeNull();

    const invalidTurn = { ...state, turnIndex: 8 };
    expect(parseGameSave(JSON.stringify(invalidTurn))).toBeNull();
  });

  it("rejects a challenge save whose target no longer exists", () => {
    const state = createGameState(["A", "B"]);
    const invalid = { ...state, phase: "challenge", challengeTarget: "missing" };
    expect(parseGameSave(JSON.stringify(invalid))).toBeNull();
  });
});
