import {describe,expect,it} from "vitest";
import {createCardLedger} from "../src/engine/cardLedger";
import {awardBoardCardToHelper,playerInventory,spendHelper,unusedHelpers,useHelperForDie} from "../src/engine/inventory";
describe("player card inventory",()=>{
 it("lists owned cards and does not activate placeholders",()=>{
  const ledger=createCardLedger([{id:"h",kind:"helper",placeholder:true},{id:"egg",kind:"owl-egg"}],{}, {p1:["h","egg"]});
  expect(playerInventory(ledger,"p1")).toHaveLength(2);
  expect(spendHelper(ledger,"h","p1").ok).toBe(false);
  expect(unusedHelpers(ledger,"p1")).toEqual([]);
 });
 it("spends only a real transcribed helper once",()=>{
  const ledger=createCardLedger([{id:"h",kind:"helper",verified:true}],{}, {p1:["h"]});
  const result=spendHelper(ledger,"h","p1");
  expect(result.ok).toBe(true);
  if(result.ok)expect(result.card.used).toBe(true);
 });

 it("awards a challenged board card to the player who supplied decisive help",()=>{
  const ledger=createCardLedger([
   {id:"helper-real",kind:"helper",verified:true,replacementFace:"varesejalg"},
   {id:"landscape-real",kind:"landscape"}
  ],{north:"landscape-real"},{p2:["helper-real"]});
  const result=awardBoardCardToHelper(ledger,"helper-real","p2","north");
  expect(result.ok).toBe(true);
  if(!result.ok)return;
  expect(result.ledger.usedCards).toContain("helper-real");
  expect(result.ledger.pointsCards.p2).toContain("landscape-real");
  expect(result.ledger.pointsCards.p1).toBeUndefined();
 });
 it("does not consume a helper when the reward card is unavailable",()=>{
  const ledger=createCardLedger([{id:"helper-real",kind:"helper",verified:true,replacementFace:"varesejalg"}],{}, {p2:["helper-real"]});
  const result=awardBoardCardToHelper(ledger,"helper-real","p2","north");
  expect(result.ok).toBe(false);
  expect(result.ledger.playerCards.p2).toContain("helper-real");
 });

 it("replaces one die with the helper's printed symbol and discards the helper",()=>{
  const ledger=createCardLedger([{id:"helper-real",kind:"helper",verified:true,replacementFace:"varesejalg"}],{}, {p1:["helper-real"]});
  const dice=["ussisona","vibu","nui","kilp","nui"] as const;
  const result=useHelperForDie(ledger,"helper-real","p1",[...dice],4);
  expect(result.ok).toBe(true);
  if(!result.ok)return;
  expect(result.dice[4]).toBe("varesejalg");
  expect(result.ledger.usedCards).toContain("helper-real");
  expect(result.ledger.playerCards.p1).toBeUndefined();
 });
});
