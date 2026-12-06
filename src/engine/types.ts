export const DIE_FACES = ["ussisona", "vibu", "nui", "kilp", "varesejalg", "muhu-mand"] as const;
export type DieFace = typeof DIE_FACES[number];
export type PlayerId = string;
export type LandscapeKind = "home" | "landscape" | "forest" | "village" | "swamp" | "meeme" | "unknown";

export interface Landscape {
  id: string;
  cardId?: string;
  underCardId?: string;
  name: string;
  printedText?: string;
  artAsset?: string;
  kind: LandscapeKind;
  roads: { n: boolean; e: boolean; s: boolean; w: boolean };
  position?: { x: number; y: number };
  requirement: Partial<Record<DieFace, number>>;
  points: number;
  evilMark: boolean;
  looted: boolean;
  placeholder?: boolean;
}
export interface Player {
  id: PlayerId;
  name: string;
  color: string;
  position: string;
  eggs: number;
  points: number;
  eliminated: boolean;
}
import type { CardLedger } from "./cardLedger";
import type { SetupDeckCard } from "./setup";

export interface GameState {
  cardLedger: CardLedger;
  homeCardId: string;
  openingLandscapeCardIds: string[];
  players: Player[];
  board: Record<string, Landscape>;
  turnIndex: number;
  phase: "travel" | "challenge" | "enemy" | "snatch" | "meeme" | "pending-card" | "finished";
  dice: DieFace[];
  rerollsLeft: number;
  challengeTarget: string | null;
  pendingCardId: string | null;
  enemyApproach: "fight" | "escape" | null;
  message: string;
  round: number;
}
export type GameAction =
  | { type: "MOVE"; destination: string }
  | { type: "MEEME_MOVE"; destination: string }
  | { type: "ROLL" }
  | { type: "REROLL"; indexes: number[] }
  | { type: "RESOLVE_CHALLENGE" }
  | { type: "END_SNATCH" }
  | { type: "PLACE_LANDSCAPE"; x: number; y: number; quarterTurns: number }
  | { type: "CHOOSE_ENEMY_APPROACH"; approach: "fight" | "escape" }
  | { type: "RESOLVE_ENEMY" }
  | { type: "USE_HELPER"; helperCardId: string; dieIndex: number }
  | { type: "RESET" }
  | { type: "NEW_GAME"; names: string[]; startingPlayerIndex: number; deck?: SetupDeckCard[] }
  | { type: "APPLY_CARD_ART"; deck: SetupDeckCard[] };