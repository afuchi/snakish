import { describe, expect, it } from "vitest";
import { meetsRequirement } from "../src/engine/dice";
import { initialState, reducer } from "../src/engine/game";
import type { DieFace, GameState } from "../src/engine/types";

describe("rune dice", () => {
  it("matches the required symbols", () => {
    const roll: DieFace[] = ["uss", "oks", "oda", "silm", "rist"];
    expect(meetsRequirement(roll, { uss: 1, oks: 1 })).toBe(true);
    expect(meetsRequirement(roll, { uss: 2, oks: 1 })).toBe(false);
  });

  it("uses two Muhu Mänd symbols as one missing symbol", () => {
    const roll: DieFace[] = ["uss", "muhu-mänd", "muhu-mänd", "silm", "oda"];
    expect(meetsRequirement(roll, { uss: 1, oks: 1 })).toBe(true);
  });
});

describe("turn foundation", () => {
  it("allows a player to travel out from Kodu and return along connected roads", () => {
    const outbound = reducer(initialState, { type: "MOVE", destination: "north" });
    expect(outbound.players[0].position).toBe("north");
    const returned = reducer({ ...outbound, phase: "travel" }, { type: "MOVE", destination: "home" });
    expect(returned.players[0].position).toBe("home");
  });

  it("awards a completed landscape as points and marks it looted", () => {
    let state = reducer(initialState, { type: "MOVE", destination: "north" });
    state = { ...state, dice: ["uss", "oks", "oda", "silm", "rist"] };
    state = reducer(state, { type: "RESOLVE_CHALLENGE" });
    expect(state.players[0].points).toBe(1);
    expect(state.board.north.looted).toBe(true);
    expect(state.phase).toBe("snatch");
  });

  it("returns a failed challenge to Kodu and only removes an egg for an evil-mark landscape", () => {
    let state: GameState = reducer(initialState, { type: "MOVE", destination: "east" });
    state = { ...state, dice: ["uss", "uss", "uss", "uss", "uss"] };
    state = reducer(state, { type: "RESOLVE_CHALLENGE" });
    expect(state.players[0].position).toBe("home");
    expect(state.players[0].eggs).toBe(4);
  });
});
