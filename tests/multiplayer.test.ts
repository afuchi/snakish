import {describe,expect,it} from "vitest";
import {applyRoomCommand,createRoomSnapshot,reconnectSnapshot} from "../src/engine/multiplayer";
import {createGameState} from "../src/engine/game";
describe("authoritative multiplayer protocol",()=>{
 it("accepts only current-revision commands from the active member",()=>{
  const snapshot=createRoomSnapshot("room-1","p1",createGameState(["A","B"]));
  const result=applyRoomCommand(snapshot,{commandId:"cmd-1",playerId:"p1",expectedRevision:0,action:{type:"MOVE",destination:"north"}},new Set());
  expect(result.accepted).toBe(true);
  if(result.accepted)expect(result.snapshot.revision).toBe(1);
 });
 it("rejects stale, duplicate and out-of-turn commands",()=>{
  const snapshot=createRoomSnapshot("room-1","p1",createGameState(["A","B"]));
  expect(applyRoomCommand(snapshot,{commandId:"x",playerId:"p1",expectedRevision:1,action:{type:"MOVE",destination:"north"}},new Set()).accepted).toBe(false);
  expect(applyRoomCommand(snapshot,{commandId:"x",playerId:"p1",expectedRevision:0,action:{type:"MOVE",destination:"north"}},new Set(["x"])).accepted).toBe(false);
  expect(applyRoomCommand(snapshot,{commandId:"y",playerId:"p2",expectedRevision:0,action:{type:"MOVE",destination:"north"}},new Set()).accepted).toBe(false);
 });
 it("reconnects a member to the latest authoritative snapshot",()=>{
  const snapshot=createRoomSnapshot("room-1","p1",createGameState(["A","B"]));
  const next=reconnectSnapshot(snapshot,"p2","socket-2",100);
  expect(next.members.find(m=>m.playerId==="p2")).toMatchObject({connected:true,connectionId:"socket-2",lastSeenAt:100});
 });
});
