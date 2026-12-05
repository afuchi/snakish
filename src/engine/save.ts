import { assertLedgerIntegrity } from "./cardLedger";
import { DIE_FACES, type GameState } from "./types";

const phases = ["travel", "challenge", "snatch", "meeme", "pending-card", "finished"] as const;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function isPlayer(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.color === "string" &&
    typeof value.position === "string" &&
    Number.isInteger(value.eggs) && Number(value.eggs) >= 0 &&
    Number.isFinite(value.points) && Number(value.points) >= 0 &&
    typeof value.eliminated === "boolean";
}

/** Rejects malformed or structurally incompatible local saves instead of crashing the game UI. */
export function parseGameSave(source: string): GameState | null {
  let value: unknown;
  try { value = JSON.parse(source); } catch { return null; }
  if (!isRecord(value) || !Array.isArray(value.players) || value.players.length < 2 ||
      value.players.length > 5 || !value.players.every(isPlayer) ||
      !Number.isInteger(value.turnIndex) || Number(value.turnIndex) < 0 ||
      Number(value.turnIndex) >= value.players.length ||
      !phases.includes(value.phase as typeof phases[number]) ||
      !Array.isArray(value.dice) ||
      !value.dice.every(face => (DIE_FACES as readonly unknown[]).includes(face)) ||
      !Number.isInteger(value.rerollsLeft) || Number(value.rerollsLeft) < 0 ||
      !Number.isInteger(value.round) || Number(value.round) < 1 ||
      typeof value.message !== "string" ||
      (value.pendingCardId !== undefined && value.pendingCardId !== null && typeof value.pendingCardId !== "string") ||
      (value.challengeTarget !== null && typeof value.challengeTarget !== "string") ||
      typeof value.homeCardId !== "string" ||
      !Array.isArray(value.openingLandscapeCardIds) ||
      !value.openingLandscapeCardIds.every(id => typeof id === "string") ||
      !isRecord(value.board) || !isRecord(value.cardLedger)) return null;

  if (!isRecord(value.cardLedger)) return null;
  if (value.pendingCardId === undefined) value.pendingCardId = null;
  if (!isRecord(value.cardLedger.pointsCards)) value.cardLedger.pointsCards = {};
  if (!Array.isArray(value.cardLedger.revealedCards)) value.cardLedger.revealedCards = [];
  try {
    assertLedgerIntegrity(value.cardLedger as never);
  } catch { return null; }

  const playerIds = new Set((value.players as Array<{id:string}>).map(player => player.id));
  if (playerIds.size !== value.players.length ||
      (value.phase === "challenge" && (!value.challengeTarget || !value.board[value.challengeTarget])) ||
      (value.phase === "pending-card" && (!value.pendingCardId || !(value.cardLedger as Record<string, any>).revealedCards.includes(value.pendingCardId)))) return null;

  return value as unknown as GameState;
}
