import { startingEggCount } from "./rules";
import type { DieFace } from "./types";

export type DeckCardKind = "home" | "landscape" | "owl-egg" | "enemy" | "helper";

export interface SetupDeckCard {
  id: string;
  kind: DeckCardKind;
  placeholder?: boolean;
  verified?: boolean;
  name?: string;
  printedText?: string;
  artAsset?: string;
  roads?: { n: boolean; e: boolean; s: boolean; w: boolean };
  requirement?: Partial<Record<DieFace, number>>;
  points?: number;
  evilMark?: boolean;
  fightRequirement?: Partial<Record<DieFace, number>>;
  escapeRequirement?: Partial<Record<DieFace, number>>;
  effectText?: string;
  replacementFace?: DieFace;
}

export interface OpeningSetup {
  home: SetupDeckCard;
  openingLandscapes: SetupDeckCard[];
  dealtEggs: Record<string, string[]>;
  newCardsDeck: SetupDeckCard[];
}

export function shuffle<T>(items: T[], random: () => number = Math.random): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Applies the printed setup order to a physical deck transcription:
 * deal eggs, find Kodu, take the first four landscape cards, then shuffle
 * every remaining card into the New Cards deck.
 */
export function prepareOpeningSetup(
  orderedCards: SetupDeckCard[],
  playerIds: string[],
  random: () => number = Math.random
): OpeningSetup {
  const eggsPerPlayer = startingEggCount(playerIds.length);
  const remaining = [...orderedCards];
  const dealtEggs: Record<string, string[]> = {};

  for (const playerId of playerIds) {
    dealtEggs[playerId] = [];
    for (let egg = 0; egg < eggsPerPlayer; egg++) {
      const index = remaining.findIndex(card => card.kind === "owl-egg");
      if (index < 0) throw new Error("Not enough owl-egg cards for the selected player count.");
      dealtEggs[playerId].push(remaining.splice(index, 1)[0].id);
    }
  }

  const homeIndex = remaining.findIndex(card => card.kind === "home");
  if (homeIndex < 0) throw new Error("The deck is missing the Kodu card.");
  const home = remaining.splice(homeIndex, 1)[0];

  const openingLandscapes: SetupDeckCard[] = [];
  for (let i = 0; i < 4; i++) {
    const landscapeIndex = remaining.findIndex(card => card.kind === "landscape");
    if (landscapeIndex < 0) throw new Error("The deck needs at least four landscape cards for setup.");
    openingLandscapes.push(remaining.splice(landscapeIndex, 1)[0]);
  }

  return { home, openingLandscapes, dealtEggs, newCardsDeck: shuffle(remaining, random) };
}
