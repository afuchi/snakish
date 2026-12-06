import {describe,expect,it} from "vitest";
import {landscapePlacementOptions,placeLandscape} from "../src/engine/boardPlacement";
import {initialState} from "../src/engine/game";
import type {Landscape} from "../src/engine/types";
const card:Landscape={id:"new",name:"New",kind:"forest",roads:{n:false,e:false,s:false,w:true},requirement:{},points:0,evilMark:false,looted:false};
describe("landscape placement",()=>{
 it("places a landscape only on an empty coordinate with a reciprocal road",()=>{
  const result=placeLandscape(initialState.board,card,{x:1,y:-1});
  expect(result.ok).toBe(true);
  if(result.ok)expect(result.placed.position).toEqual({x:1,y:-1});
 });
 it("rejects occupied and disconnected coordinates",()=>{
  expect(placeLandscape(initialState.board,card,{x:0,y:0}).ok).toBe(false);
  expect(placeLandscape(initialState.board,{...card,roads:{n:false,e:true,s:false,w:false}},{x:0,y:-2}).ok).toBe(false);
 });

 it("offers only rotations and adjacent positions with reciprocal road connections",()=>{
  const northOnly={...card,roads:{n:true,e:false,s:false,w:false}};
  const options=landscapePlacementOptions(initialState.board,northOnly);
  expect(options.length).toBeGreaterThan(0);
  expect(options.every(option=>option.quarterTurns>=0&&option.quarterTurns<4)).toBe(true);
  expect(options.some(option=>option.position.x===0&&option.position.y===-2&&option.quarterTurns===2)).toBe(true);
 });
});
