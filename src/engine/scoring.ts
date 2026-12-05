import type { Player } from "./types";

export interface ScoreLine {
  playerId: string;
  name: string;
  points: number;
  eggsRemaining: number;
  eliminated: boolean;
}

export function scoreTable(players: Player[]): ScoreLine[] {
  return players.map(player=>({
    playerId:player.id,
    name:player.name,
    points:player.points,
    eggsRemaining:player.eggs,
    eliminated:player.eliminated
  })).sort((a,b)=>b.points-a.points);
}

/** Reports a winner only when the caller supplies the rulebook-confirmed end condition. */
export function winnerAtGameEnd(players: Player[], gameEnded: boolean): Player | null {
  if(!gameEnded||!players.length) return null;
  const eligible=players.filter(player=>!player.eliminated);
  if(eligible.length!==1) return null;
  return eligible[0];
}

export function applyEggLoss(player: Player, amount=1): Player {
  if(!Number.isInteger(amount)||amount<0) throw new RangeError("Egg loss must be a non-negative integer.");
  const eggs=Math.max(0,player.eggs-amount);
  return {...player,eggs,eliminated:eggs===0};
}
