import {describe,expect,it} from "vitest";
import {beginEncounter,chooseEncounterApproach,setEncounterRoll,rerollEncounterDice,resolveEncounter} from "../src/engine/encounter";
describe("encounter interaction state",()=>{
 it("requires an approach and five dice before resolving",()=>{
  let state=beginEncounter("enemy-1");
  expect(resolveEncounter(state,{fightRequirement:{ussisona:1},escapeRequirement:{varesejalg:1}})).toBe(state);
  state=chooseEncounterApproach(state,"fight");
  state=setEncounterRoll(state,["ussisona","nui","kilp","vibu","varesejalg"]);
  state=resolveEncounter(state,{fightRequirement:{ussisona:1},escapeRequirement:{varesejalg:1}});
  expect(state.result).toBe("victory");
 });
 it("limits rerolls and keeps immutable state",()=>{
  let state=chooseEncounterApproach(beginEncounter("enemy-1"),"escape");
  state=setEncounterRoll(state,["nui","nui","nui","nui","nui"]);
  const next=rerollEncounterDice(state,[0,0,9],["varesejalg"]);
  expect(next.rerollsRemaining).toBe(1);
  expect(state.rerollsRemaining).toBe(2);
 });

 it("allows switching between fighting and escaping while dice are being rolled",()=>{
  let state=chooseEncounterApproach(beginEncounter("enemy-2"),"fight");
  state=setEncounterRoll(state,["nui","nui","nui","nui","nui"]);
  const changed=chooseEncounterApproach(state,"escape");
  expect(changed.approach).toBe("escape");
  expect(changed.dice).toEqual(state.dice);
  expect(changed.rerollsRemaining).toBe(2);
  expect(resolveEncounter(changed,{fightRequirement:{ussisona:1},escapeRequirement:{nui:1}}).result).toBe("escaped");
 });
 it("does not allow unlimited initial rolls or consume rerolls for an empty selection",()=>{
  const start=chooseEncounterApproach(beginEncounter("enemy-3"),"fight");
  const rolled=setEncounterRoll(start,["ussisona","nui","kilp","vibu","varesejalg"]);
  expect(setEncounterRoll(rolled,["nui","nui","nui","nui","nui"])).toBe(rolled);
  expect(rerollEncounterDice(rolled,[],[])).toBe(rolled);
 });
});
