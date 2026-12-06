import { describe, expect, it } from "vitest";
import { createGameState, reducer } from "../src/engine/game";
import { createPlaceholderBaseDeck } from "../src/engine/session";
import { parseGameSave } from "../src/engine/save";

describe("local game save validation", () => {
  it("restores a complete game state", () => {
    const state = createGameState(["A", "B"], 1);
    expect(parseGameSave(JSON.stringify(state))).toEqual(state);
  });

  it("migrates valid older saves without the new card-ledger fields", () => {
    const state = createGameState(["A", "B"]);
    const legacy = structuredClone(state) as any;
    delete legacy.cardLedger.pointsCards;
    delete legacy.cardLedger.revealedCards;
    delete legacy.pendingCardId;
    expect(parseGameSave(JSON.stringify(legacy))).not.toBeNull();
  });


  it("migrates older saves without the enemy approach field", () => {
    const state = createGameState(["A", "B"]);
    const legacy = structuredClone(state) as any;
    delete legacy.enemyApproach;
    const restored = parseGameSave(JSON.stringify(legacy));
    expect(restored).not.toBeNull();
    expect(restored?.enemyApproach).toBeNull();
  });

  it("restores a saved verified enemy encounter", () => {
    const deck = createPlaceholderBaseDeck().map(card => card.kind === "enemy"
      ? { ...card, verified:true, placeholder:false, name:card.id,
          fightRequirement:{ussisona:1}, escapeRequirement:{varesejalg:1}, points:2 }
      : card);
    const game = createGameState(["A","B"],0,deck);
    const enemyId = game.cardLedger.newCards.find(id => game.cardLedger.cards[id].kind === "enemy")!;
    const arranged = { ...game, phase:"snatch" as const,
      cardLedger:{ ...game.cardLedger, newCards:[enemyId,...game.cardLedger.newCards.filter(id=>id!==enemyId)] } };
    const encounter = reducer(arranged,{type:"END_SNATCH"});
    expect(encounter.phase).toBe("enemy");
    expect(parseGameSave(JSON.stringify(encounter))).not.toBeNull();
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


  it("rejects malformed board records and excessive reroll counts", () => {
    const state = createGameState(["A", "B"]);
    const badBoard = structuredClone(state) as any;
    badBoard.board.north.roads.n = "yes";
    expect(parseGameSave(JSON.stringify(badBoard))).toBeNull();

    const badRerolls = { ...state, rerollsLeft: 99 };
    expect(parseGameSave(JSON.stringify(badRerolls))).toBeNull();
  });

  it("rejects a challenge save whose target no longer exists", () => {
    const state = createGameState(["A", "B"]);
    const invalid = { ...state, phase: "challenge", challengeTarget: "missing" };
    expect(parseGameSave(JSON.stringify(invalid))).toBeNull();
  });
});
