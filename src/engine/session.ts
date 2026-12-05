import { BASE_GAME_COMPONENT_COUNTS } from "../data/deckManifest";
import { createCardLedger, type CardLedger } from "./cardLedger";
import { prepareOpeningSetup, type SetupDeckCard } from "./setup";

export interface OpeningSession {
  playerIds: string[];
  ledger: CardLedger;
  homeCardId: string;
  openingLandscapeCardIds: string[];
}

/** Creates identity-only placeholders for all physical cards until scans are transcribed. */
export function createPlaceholderBaseDeck(): SetupDeckCard[] {
  const cards: SetupDeckCard[] = [];
  const kinds = Object.entries(BASE_GAME_COMPONENT_COUNTS) as Array<[SetupDeckCard["kind"], number]>;
  for (const [kind, count] of kinds) {
    for (let index = 1; index <= count; index++) {
      cards.push({ id: `placeholder-${kind}-${String(index).padStart(2, "0")}`, kind, placeholder: true });
    }
  }
  return cards;
}

/** Combines physical setup dealing and the card-zone ledger into one reproducible new-game operation. */
export function createOpeningSession(
  playerIds: string[],
  random: () => number = Math.random,
  deck: SetupDeckCard[] = createPlaceholderBaseDeck()
): OpeningSession {
  if (new Set(playerIds).size !== playerIds.length || playerIds.some(id => !id.trim())) {
    throw new Error("Player IDs must be non-empty and unique.");
  }
  const setup = prepareOpeningSetup(deck, playerIds, random);
  const openingBoard: Record<string, string> = { home: setup.home.id };
  const openingSlots = ["north", "east", "south", "west"];
  setup.openingLandscapes.forEach((card, index) => {
    openingBoard[openingSlots[index]] = card.id;
  });
  const dealt = createCardLedger(deck, openingBoard, setup.dealtEggs, setup.newCardsDeck.map(card => card.id));
  return {
    playerIds: [...playerIds],
    ledger: dealt,
    homeCardId: setup.home.id,
    openingLandscapeCardIds: setup.openingLandscapes.map(card => card.id)
  };
}
