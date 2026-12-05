import type { Landscape } from "./types";
import { areRoadConnected } from "./board";

export type PlacementResult =
  | { ok: true; board: Record<string, Landscape>; placed: Landscape }
  | { ok: false; board: Record<string, Landscape>; reason: string };

/** Places a fully transcribed landscape at an empty coordinate connected by reciprocal roads. */
export function placeLandscape(
  board: Record<string, Landscape>,
  landscape: Landscape,
  position: { x: number; y: number }
): PlacementResult {
  if (!landscape.id || board[landscape.id]) return { ok:false, board, reason:"Landscape identity is missing or already on the board." };
  if (Object.values(board).some(card => card.position?.x === position.x && card.position?.y === position.y)) {
    return { ok:false, board, reason:"That board coordinate is occupied." };
  }
  const placed = { ...landscape, position:{...position}, roads:{...landscape.roads}, requirement:{...landscape.requirement} };
  const connected = Object.values(board).some(card => areRoadConnected(card, placed));
  if (!connected) return { ok:false, board, reason:"A new landscape must connect to an existing reciprocal road." };
  return { ok:true, board:{...board,[placed.id]:placed}, placed };
}

export function removeLandscape(board: Record<string, Landscape>, landscapeId: string): Record<string, Landscape> {
  if (!board[landscapeId] || board[landscapeId].kind === "home") return board;
  const next = {...board};
  delete next[landscapeId];
  return next;
}
