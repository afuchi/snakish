import type { DieFace } from "./types";
import { meetsRequirement } from "./dice";
import { resolveEnemyAttempt, type EnemyApproach, type EnemyChallenge, type EnemyResult } from "./rules";

export interface EncounterState {
  enemyCardId: string;
  approach: EnemyApproach | null;
  dice: DieFace[];
  rerollsRemaining: number;
  status: "choosing" | "rolling" | "resolved";
  result: EnemyResult | null;
}

export function beginEncounter(enemyCardId: string): EncounterState {
  if (!enemyCardId.trim()) throw new Error("Encounter requires an enemy card identity.");
  return { enemyCardId, approach:null, dice:[], rerollsRemaining:2, status:"choosing", result:null };
}

export function chooseEncounterApproach(state: EncounterState, approach: EnemyApproach): EncounterState {
  if (state.status === "resolved") return state;
  return {...state, approach, status:"rolling"};
}

export function setEncounterRoll(state: EncounterState, dice: DieFace[]): EncounterState {
  if (state.status !== "rolling" || !state.approach || state.dice.length !== 0 || dice.length !== 5) return state;
  return {...state, dice:[...dice], status:"rolling"};
}

export function rerollEncounterDice(state: EncounterState, indexes: number[], fresh: DieFace[]): EncounterState {
  if (state.status !== "rolling" || !state.approach || !state.dice.length || state.rerollsRemaining <= 0) return state;
  const selected=[...new Set(indexes)].filter(i=>Number.isInteger(i)&&i>=0&&i<5);
  if (!selected.length || fresh.length !== selected.length) return state;
  const dice=[...state.dice];
  selected.forEach((index,i)=>dice[index]=fresh[i]);
  return {...state,dice,rerollsRemaining:state.rerollsRemaining-1};
}

export function resolveEncounter(state: EncounterState, enemy: EnemyChallenge): EncounterState {
  if(state.status!=="rolling"||!state.approach||state.dice.length!==5) return state;
  const result=resolveEnemyAttempt(state.dice,enemy,state.approach);
  return {...state,status:"resolved",result};
}

export function encounterRequirementMet(dice: DieFace[], requirement: Partial<Record<DieFace,number>>): boolean {
  return dice.length===5 && meetsRequirement(dice,requirement);
}
