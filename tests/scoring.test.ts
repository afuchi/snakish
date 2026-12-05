import {describe,expect,it} from "vitest";
import {applyEggLoss,scoreTable,winnerAtGameEnd} from "../src/engine/scoring";
import {createPlayers} from "../src/engine/game";
describe("score and elimination helpers",()=>{
 it("sorts score display without changing player state",()=>{
  const players=createPlayers(["A","B"]);players[1].points=3;
  expect(scoreTable(players)[0].playerId).toBe("p2");
 });
 it("eliminates at zero eggs and never below zero",()=>{
  const player={...createPlayers(["A","B"])[0],eggs:1};
  expect(applyEggLoss(player).eliminated).toBe(true);
  expect(applyEggLoss(player,4).eggs).toBe(0);
 });
 it("only declares a sole survivor when game end is explicit",()=>{
  const players=createPlayers(["A","B"]);players[1].eliminated=true;
  expect(winnerAtGameEnd(players,true)?.id).toBe("p1");
  expect(winnerAtGameEnd(players,false)).toBeNull();
 });
});
