import { assertLedgerIntegrity } from "./cardLedger";
import { DIE_FACES, type GameState } from "./types";

const phases = ["travel", "challenge", "enemy", "snatch", "meeme", "pending-card", "finished"] as const;
const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(item => typeof item === "string");
}

function isStringArrayRecord(value: unknown): value is Record<string, string[]> {
  return isRecord(value) && Object.values(value).every(isStringArray);
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every(item => typeof item === "string");
}

function isLandscape(value: unknown, key: string): boolean {
  if (!isRecord(value) || value.id !== key || typeof value.name !== "string" ||
      !["home", "landscape", "forest", "village", "swamp", "meeme", "unknown"].includes(String(value.kind))) return false;
  const roads = value.roads;
  const requirement = value.requirement;
  if (!isRecord(roads) || !["n", "e", "s", "w"].every(side => typeof roads[side] === "boolean") ||
      !isRecord(requirement) ||
      !Object.entries(requirement).every(([face, count]) =>
        (DIE_FACES as readonly string[]).includes(face) && Number.isInteger(count) && Number(count) > 0
      ) ||
      typeof value.points !== "number" || !Number.isFinite(value.points) || value.points < 0 ||
      typeof value.evilMark !== "boolean" || typeof value.looted !== "boolean") return false;
  if (value.position !== undefined &&
      (!isRecord(value.position) || typeof value.position.x !== "number" || !Number.isFinite(value.position.x) || typeof value.position.y !== "number" || !Number.isFinite(value.position.y))) return false;
  if (value.cardId !== undefined && typeof value.cardId !== "string") return false;
  if (value.printedText !== undefined && typeof value.printedText !== "string") return false;
  if (value.artAsset !== undefined && typeof value.artAsset !== "string") return false;
  if (value.underCardId !== undefined && typeof value.underCardId !== "string") return false;
  if (value.placeholder !== undefined && typeof value.placeholder !== "boolean") return false;
  return true;
}

function isCardLedger(value: unknown): boolean {
  if (!isRecord(value) || !isRecord(value.cards) ||
      !isStringArray(value.newCards) || !isStringArray(value.usedCards) ||
      !isStringRecord(value.boardCards) || !isStringArrayRecord(value.playerCards) ||
      !isStringArrayRecord(value.pointsCards) || !isStringArray(value.revealedCards) ||
      !isStringArray(value.removedCards)) return false;
  for (const [id, raw] of Object.entries(value.cards)) {
    if (!isRecord(raw) || raw.id !== id ||
        !["home", "landscape", "owl-egg", "enemy", "helper"].includes(String(raw.kind)) ||
        typeof raw.used !== "boolean" ||
        (raw.placeholder !== undefined && typeof raw.placeholder !== "boolean") ||
        (raw.verified !== undefined && typeof raw.verified !== "boolean") ||
        ["name", "printedText", "artAsset", "effectText"].some(field => raw[field] !== undefined && typeof raw[field] !== "string") ||
        (raw.replacementFace !== undefined && !(DIE_FACES as readonly string[]).includes(String(raw.replacementFace))) ||
        (raw.points !== undefined && (typeof raw.points !== "number" || !Number.isFinite(raw.points) || raw.points < 0)) ||
        !isRecord(raw.zone) ||
        !["new-cards", "used-cards", "board", "player", "points", "revealed", "removed"].includes(String(raw.zone.kind))) return false;
    if (["board", "player", "points"].includes(String(raw.zone.kind)) &&
        typeof (raw.zone.kind === "board" ? raw.zone.landscapeId : raw.zone.playerId) !== "string") return false;
  }
  return true;
}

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
      !Array.isArray(value.dice) || (value.dice.length !== 0 && value.dice.length !== 5) ||
      !value.dice.every(face => (DIE_FACES as readonly unknown[]).includes(face)) ||
      !Number.isInteger(value.rerollsLeft) || Number(value.rerollsLeft) < 0 || Number(value.rerollsLeft) > 2 ||
      !Number.isInteger(value.round) || Number(value.round) < 1 ||
      typeof value.message !== "string" ||
      (value.pendingCardId !== undefined && value.pendingCardId !== null && typeof value.pendingCardId !== "string") ||
      (value.enemyApproach !== undefined && value.enemyApproach !== null && value.enemyApproach !== "fight" && value.enemyApproach !== "escape") ||
      (value.challengeTarget !== null && typeof value.challengeTarget !== "string") ||
      typeof value.homeCardId !== "string" ||
      !Array.isArray(value.openingLandscapeCardIds) ||
      !value.openingLandscapeCardIds.every(id => typeof id === "string") ||
      !isRecord(value.board) || !isRecord(value.cardLedger)) return null;

  if (!isRecord(value.cardLedger)) return null;
  if (value.pendingCardId === undefined) value.pendingCardId = null;
  if (value.enemyApproach === undefined) value.enemyApproach = null;
  if (!isRecord(value.cardLedger.pointsCards)) value.cardLedger.pointsCards = {};
  if (!Array.isArray(value.cardLedger.revealedCards)) value.cardLedger.revealedCards = [];
  if (!Object.entries(value.board).every(([key, card]) => isLandscape(card, key)) ||
      !isCardLedger(value.cardLedger)) return null;
  try {
    assertLedgerIntegrity(value.cardLedger as never);
  } catch { return null; }

  const cardLedger = value.cardLedger as Record<string, any>;
  const pendingCardId = typeof value.pendingCardId === "string" ? value.pendingCardId : null;
  const pendingCard = pendingCardId && isRecord(cardLedger.cards) ? (cardLedger.cards as Record<string, any>)[pendingCardId] : null;
  const revealedCards = cardLedger.revealedCards as string[];
  const playerIds = new Set((value.players as Array<{id:string}>).map(player => player.id));
  if (playerIds.size !== value.players.length ||
      (value.phase === "challenge" && (!value.challengeTarget || !value.board[value.challengeTarget])) ||
      (value.phase === "pending-card" && (!pendingCardId || !revealedCards.includes(pendingCardId))) ||
      (value.phase === "enemy" && (!pendingCardId || !value.enemyApproach ||
        !revealedCards.includes(pendingCardId) || pendingCard?.kind !== "enemy" ||
        pendingCard?.verified !== true || pendingCard?.placeholder === true))) return null;

  return value as unknown as GameState;
}
