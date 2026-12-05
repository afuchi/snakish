import type { DieFace, Landscape, Player } from "./types";
import { meetsRequirement } from "./dice";

export type EnemyApproach = "fight" | "escape";
export type EnemyResult = "victory" | "escaped" | "lost";

export interface EnemyChallenge {
  fightRequirement: Partial<Record<DieFace, number>>;
  escapeRequirement: Partial<Record<DieFace, number>>;
}

export function startingEggCount(playerCount: number): number {
  if (!Number.isInteger(playerCount) || playerCount < 2 || playerCount > 5) {
    throw new RangeError("The original game supports 2–5 players.");
  }
  if (playerCount === 2) return 5;
  if (playerCount === 3) return 4;
  return 3;
}

export function countUssisona(roll: DieFace[]): number {
  return roll.filter(face => face === "ussisona").length;
}

/** Returns the sole starting player, or null when the highest roll is tied. */
export function chooseStartingPlayer(rolls: DieFace[][]): number | null {
  if (rolls.length < 2 || rolls.some(roll => roll.length !== 5)) {
    throw new RangeError("Each player must roll all five dice.");
  }
  const scores = rolls.map(countUssisona);
  const high = Math.max(...scores);
  const winners = scores.flatMap((score, index) => score === high ? [index] : []);
  return winners.length === 1 ? winners[0] : null;
}

/** A helper substitutes one die result with its printed symbol for one use. */
export function substituteDieFace(roll: DieFace[], dieIndex: number, replacement: DieFace): DieFace[] {
  if (!Number.isInteger(dieIndex) || dieIndex < 0 || dieIndex >= roll.length) {
    throw new RangeError("Die index is outside the current roll.");
  }
  return roll.map((face, index) => index === dieIndex ? replacement : face);
}

export function resolveEnemyAttempt(
  roll: DieFace[],
  enemy: EnemyChallenge,
  approach: EnemyApproach
): EnemyResult {
  const requirement = approach === "fight" ? enemy.fightRequirement : enemy.escapeRequirement;
  if (!Object.keys(requirement).length) return "lost";
  const success = meetsRequirement(roll, requirement);
  if (!success) return "lost";
  return approach === "fight" ? "victory" : "escaped";
}

function connected(a: Landscape, b: Landscape): boolean {
  if (!a.position || !b.position) return false;
  const dx = b.position.x - a.position.x;
  const dy = b.position.y - a.position.y;
  if (dx === 0 && dy === -1) return a.roads.n && b.roads.s;
  if (dx === 1 && dy === 0) return a.roads.e && b.roads.w;
  if (dx === 0 && dy === 1) return a.roads.s && b.roads.n;
  if (dx === -1 && dy === 0) return a.roads.w && b.roads.e;
  return false;
}

/** Road-graph distance, measured in landscape cards. Unreachable players are omitted. */
export function landscapeDistance(
  board: Record<string, Landscape>,
  fromId: string,
  toId: string
): number | null {
  if (fromId === toId) return 0;
  if (!board[fromId] || !board[toId]) return null;
  const queue: Array<{ id: string; distance: number }> = [{ id: fromId, distance: 0 }];
  const visited = new Set([fromId]);
  while (queue.length) {
    const current = queue.shift()!;
    for (const candidate of Object.values(board)) {
      if (visited.has(candidate.id) || !connected(board[current.id], candidate)) continue;
      if (candidate.id === toId) return current.distance + 1;
      visited.add(candidate.id);
      queue.push({ id: candidate.id, distance: current.distance + 1 });
    }
  }
  return null;
}

/** Returns every eligible helper at the minimum road distance, preserving player order for display. */
export function nearestHelperCandidates(
  players: Player[],
  board: Record<string, Landscape>,
  activePlayerId: string,
  hasUnusedHelper: (player: Player) => boolean
): Player[] {
  const active = players.find(player => player.id === activePlayerId);
  if (!active) return [];
  const candidates = players
    .filter(player => player.id !== activePlayerId && !player.eliminated && hasUnusedHelper(player))
    .map(player => ({ player, distance: landscapeDistance(board, active.position, player.position) }))
    .filter((entry): entry is { player: Player; distance: number } => entry.distance !== null);
  if (!candidates.length) return [];
  const nearest = Math.min(...candidates.map(entry => entry.distance));
  return candidates.filter(entry => entry.distance === nearest).map(entry => entry.player);
}
