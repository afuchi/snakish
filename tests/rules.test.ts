import { describe, expect, it } from "vitest";
import { chooseStartingPlayer, countUssisona, resolveStartingPlayerRound, landscapeDistance, nearestHelperCandidates, resolveEnemyAttempt, startingEggCount, substituteDieFace } from "../src/engine/rules";
import { meetsRequirement } from "../src/engine/dice";
import { createGameState, createPlayers, initialState, reducer } from "../src/engine/game";
import { assertLedgerIntegrity } from "../src/engine/cardLedger";
import type { DieFace } from "../src/engine/types";

const roll = (...faces: DieFace[]) => faces;

describe("verified original setup rules", () => {
  it.each([[2,5],[3,4],[4,3],[5,3]])("deals %i players %i owl eggs each", (players, eggs) => {
    expect(startingEggCount(players)).toBe(eggs);
  });
  it("attaches a complete physical-card opening session to every new game", () => {
    const game = createGameState(["A","B","C"]);
    expect(Object.keys(game.cardLedger.cards)).toHaveLength(80);
    expect(game.cardLedger.playerCards.p1).toHaveLength(4);
    expect(game.openingLandscapeCardIds).toHaveLength(4);
    expect(assertLedgerIntegrity(game.cardLedger)).toBe(true);
  });
  it("starts a fresh configured game through the reducer", () => {
    const next = reducer(initialState, { type:"NEW_GAME", names:["A","B","C","D"], startingPlayerIndex:2 });
    expect(next.players.map(player=>player.name)).toEqual(["A","B","C","D"]);
    expect(next.turnIndex).toBe(2);
    expect(next.cardLedger.playerCards.p4).toHaveLength(3);
  });
  it("creates games for every supported player count and rejects invalid starting seats", () => {
    expect(createGameState(["A","B","C","D"]).players).toHaveLength(4);
    expect(createGameState(["A","B","C","D","E"], 4).turnIndex).toBe(4);
    expect(() => createGameState(["A","B"], 2)).toThrow(RangeError);
  });
  it("resets a game without losing its configured player roster", () => {
    const fourPlayerGame = createGameState(["A","B","C","D"], 2);
    const reset = reducer(fourPlayerGame, { type: "RESET" });
    expect(reset.players.map(player => player.name)).toEqual(["A","B","C","D"]);
    expect(reset.players.every(player => player.eggs === 3)).toBe(true);
    expect(reset.turnIndex).toBe(0);
  });
  it("builds player state with the correct starting eggs", () => {
    expect(createPlayers(["A","B","C"]).map(player => player.eggs)).toEqual([4,4,4]);
    expect(createPlayers(["A","B","C","D","E"]).map(player => player.eggs)).toEqual([3,3,3,3,3]);
  });
  it("rejects player counts outside the printed 2–5 range", () => {
    expect(() => startingEggCount(1)).toThrow(RangeError);
    expect(() => startingEggCount(6)).toThrow(RangeError);
  });
  it("selects the player with the most Ussisõna symbols and requests a reroll on a tie", () => {
    expect(countUssisona(roll("ussisona","ussisona","vibu","kilp","nui"))).toBe(2);
    expect(chooseStartingPlayer([
      roll("ussisona","vibu","nui","kilp","varesejalg"),
      roll("ussisona","ussisona","nui","kilp","varesejalg")
    ])).toBe(1);
    expect(chooseStartingPlayer([
      roll("ussisona","vibu","nui","kilp","varesejalg"),
      roll("ussisona","vibu","nui","kilp","varesejalg")
    ])).toBeNull();
  });
  it("rerolls only tied candidates and never compares their new roll to an old losing roll", () => {
    const rolls = [
      roll("ussisona","vibu","nui","kilp","varesejalg"),
      roll("ussisona","vibu","nui","kilp","varesejalg"),
      roll("ussisona","ussisona","vibu","kilp","varesejalg")
    ];
    expect(resolveStartingPlayerRound(rolls,[0,1,2])).toEqual({winner:2,tiedIndexes:[2]});
    rolls[0] = roll("ussisona","ussisona","nui","kilp","varesejalg");
    rolls[1] = roll("ussisona","vibu","nui","kilp","varesejalg");
    expect(resolveStartingPlayerRound(rolls,[0,1])).toEqual({winner:0,tiedIndexes:[0]});
    expect(() => resolveStartingPlayerRound(rolls,[0])).toThrow(RangeError);
  });
});

describe("verified rune and encounter rules", () => {
  it("allows two Muhu Mänd symbols to replace one missing symbol, not two", () => {
    expect(meetsRequirement(roll("ussisona","muhu-mand","muhu-mand","kilp","nui"), { ussisona:1, varesejalg:1 })).toBe(true);
    expect(meetsRequirement(roll("ussisona","muhu-mand","muhu-mand","kilp","nui"), { ussisona:1, varesejalg:2 })).toBe(false);
  });
  it("lets a one-use helper substitute a die symbol", () => {
    const changed = substituteDieFace(roll("ussisona","vibu","nui","kilp","nui"), 4, "varesejalg");
    expect(changed[4]).toBe("varesejalg");
    expect(() => substituteDieFace(roll("ussisona"), 2, "kilp")).toThrow(RangeError);
  });
  it("resolves fighting and escaping against their separate printed requirements", () => {
    const enemy = {
      fightRequirement: { ussisona:2 },
      escapeRequirement: { varesejalg:2 }
    };
    expect(resolveEnemyAttempt(roll("ussisona","ussisona","nui","kilp","vibu"), enemy, "fight")).toBe("victory");
    expect(resolveEnemyAttempt(roll("varesejalg","varesejalg","nui","kilp","vibu"), enemy, "escape")).toBe("escaped");
    expect(resolveEnemyAttempt(roll("vibu","vibu","nui","kilp","nui"), enemy, "fight")).toBe("lost");
  });
});

describe("road-distance helper priority", () => {
  it("measures connected landscape distance and excludes disconnected cards", () => {
    const board = initialState.board;
    expect(landscapeDistance(board, "home", "north")).toBe(1);
    expect(landscapeDistance(board, "north", "south")).toBe(2);
    expect(landscapeDistance(board, "home", "missing")).toBeNull();
  });
  it("returns all nearest eligible helpers without inventing a tie-break", () => {
    const players = [
      { id:"p1", name:"A", color:"red", position:"home", eggs:5, points:0, eliminated:false },
      { id:"p2", name:"B", color:"blue", position:"north", eggs:5, points:0, eliminated:false },
      { id:"p3", name:"C", color:"green", position:"east", eggs:5, points:0, eliminated:false }
    ];
    expect(nearestHelperCandidates(players, initialState.board, "p1", p => p.id !== "p3").map(p => p.id)).toEqual(["p2"]);
  });
});

describe("turn action validation", () => {
  it("does not consume a reroll when no valid dice are selected", () => {
    const moved = reducer(initialState, { type:"MOVE", destination:"north" });
    const rolled = reducer(moved, { type:"ROLL" });
    expect(rolled.phase).toBe("challenge");
    expect(rolled.dice).toHaveLength(5);
    expect(reducer(rolled, { type:"REROLL", indexes:[] })).toBe(rolled);
    expect(reducer(rolled, { type:"REROLL", indexes:[-1, 8] })).toBe(rolled);
  });
});

describe("Meeme movement", () => {
  it("allows a player on Meeme to move to any other board card", () => {
    const onMeeme = reducer(initialState, { type:"MOVE", destination:"west" });
    expect(onMeeme.phase).toBe("meeme");
    expect(onMeeme.players[0].position).toBe("west");

    const moved = reducer(onMeeme, { type:"MEEME_MOVE", destination:"east" });
    expect(moved.players[0].position).toBe("east");
    expect(moved.phase).toBe("challenge");
    expect(moved.challengeTarget).toBe("east");
  });

  it("rejects Meeme moves to itself or unknown cards", () => {
    const onMeeme = reducer(initialState, { type:"MOVE", destination:"west" });
    expect(reducer(onMeeme, { type:"MEEME_MOVE", destination:"west" })).toBe(onMeeme);
    expect(reducer(onMeeme, { type:"MEEME_MOVE", destination:"missing" })).toBe(onMeeme);
  });
});
