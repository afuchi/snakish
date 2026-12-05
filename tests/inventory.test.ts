import {describe,expect,it} from "vitest";
import {createCardLedger} from "../src/engine/cardLedger";
import {playerInventory,spendHelper,unusedHelpers} from "../src/engine/inventory";
describe("player card inventory",()=>{
 it("lists owned cards and does not activate placeholders",()=>{
  const ledger=createCardLedger([{id:"h",kind:"helper",placeholder:true},{id:"egg",kind:"owl-egg"}],{}, {p1:["h","egg"]});
  expect(playerInventory(ledger,"p1")).toHaveLength(2);
  expect(spendHelper(ledger,"h","p1").ok).toBe(false);
  expect(unusedHelpers(ledger,"p1")).toEqual([]);
 });
 it("spends only a real transcribed helper once",()=>{
  const ledger=createCardLedger([{id:"h",kind:"helper"}],{}, {p1:["h"]});
  const result=spendHelper(ledger,"h","p1");
  expect(result.ok).toBe(true);
  if(result.ok)expect(result.card.used).toBe(true);
 });
});
