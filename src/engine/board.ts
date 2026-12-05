import type { Landscape } from "./types";

/** Two cards connect only when they occupy immediately adjacent grid cells and both matching road edges exist. */
export function areRoadConnected(a: Landscape, b: Landscape): boolean {
  if (!a.position || !b.position) return false;
  const dx = b.position.x - a.position.x;
  const dy = b.position.y - a.position.y;
  if (dx === 0 && dy === -1) return a.roads.n && b.roads.s;
  if (dx === 1 && dy === 0) return a.roads.e && b.roads.w;
  if (dx === 0 && dy === 1) return a.roads.s && b.roads.n;
  if (dx === -1 && dy === 0) return a.roads.w && b.roads.e;
  return false;
}

export function connectedLandscapeIds(board: Record<string, Landscape>, fromId: string): string[] {
  const from = board[fromId];
  if (!from) return [];
  return Object.values(board).filter(card => card.id !== fromId && areRoadConnected(from, card)).map(card => card.id);
}

export function canTravelBetween(board: Record<string, Landscape>, fromId: string, toId: string): boolean {
  const from = board[fromId], to = board[toId];
  return !!from && !!to && areRoadConnected(from, to);
}

/** Finds reachable, empty orthogonal grid coordinates. This is geometry only, not a claim about official placement rules. */
export function adjacentEmptyCoordinates(board: Record<string, Landscape>): Array<{ x: number; y: number }> {
  const occupied = new Set(Object.values(board).filter(card => card.position).map(card => `${card.position!.x},${card.position!.y}`));
  const candidates = new Map<string, { x: number; y: number }>();
  for (const card of Object.values(board)) {
    if (!card.position) continue;
    for (const [dx, dy] of [[0,-1],[1,0],[0,1],[-1,0]]) {
      const point = { x: card.position.x + dx, y: card.position.y + dy };
      const key = `${point.x},${point.y}`;
      if (!occupied.has(key)) candidates.set(key, point);
    }
  }
  return [...candidates.values()];
}
