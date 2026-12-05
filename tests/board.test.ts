import { describe, expect, it } from "vitest";
import { adjacentEmptyCoordinates, areRoadConnected, canTravelBetween, connectedLandscapeIds } from "../src/engine/board";
import { initialState } from "../src/engine/game";
import type { Landscape } from "../src/engine/types";

describe("coordinate-based board graph", () => {
  it("only connects orthogonal neighbors with reciprocal road edges", () => {
    const board = initialState.board;
    expect(canTravelBetween(board, "home", "north")).toBe(true);
    expect(canTravelBetween(board, "home", "east")).toBe(true);
    expect(canTravelBetween(board, "north", "south")).toBe(false);
  });
  it("does not connect distant cards merely because their road edges match", () => {
    const a: Landscape = { id:"a", name:"A", kind:"forest", position:{x:0,y:0}, roads:{n:false,e:true,s:false,w:false}, requirement:{}, points:0, evilMark:false, looted:false };
    const b: Landscape = { id:"b", name:"B", kind:"forest", position:{x:2,y:0}, roads:{n:false,e:false,s:false,w:true}, requirement:{}, points:0, evilMark:false, looted:false };
    expect(areRoadConnected(a,b)).toBe(false);
  });
  it("lists connected destinations and unique empty neighboring coordinates", () => {
    const board = initialState.board;
    expect(connectedLandscapeIds(board,"home").sort()).toEqual(["east","north","south","west"]);
    const slots = adjacentEmptyCoordinates(board);
    expect(new Set(slots.map(p=>`${p.x},${p.y}`)).size).toBe(slots.length);
    expect(slots.some(p=>p.x===0 && p.y===0)).toBe(false);
  });
});
