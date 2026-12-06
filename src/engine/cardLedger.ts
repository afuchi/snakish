import type { SetupDeckCard } from "./setup";

export type CardZone =
  | { kind: "new-cards" }
  | { kind: "used-cards" }
  | { kind: "board"; landscapeId: string }
  | { kind: "player"; playerId: string }
  | { kind: "points"; playerId: string }
  | { kind: "revealed" }
  | { kind: "removed" };

export interface CardInstance extends SetupDeckCard {
  zone: CardZone;
  used: boolean;
}

export interface CardLedger {
  cards: Record<string, CardInstance>;
  newCards: string[];
  usedCards: string[];
  boardCards: Record<string, string>;
  playerCards: Record<string, string[]>;
  pointsCards: Record<string, string[]>;
  revealedCards: string[];
  removedCards: string[];
}

export type LedgerResult =
  | { ok: true; ledger: CardLedger; card: CardInstance }
  | { ok: false; ledger: CardLedger; reason: string };

export function createCardLedger(
  deck: SetupDeckCard[],
  openingBoard: Record<string, string> = {},
  dealt: Record<string, string[]> = {},
  newCardsOrder?: string[]
): CardLedger {
  const boardIds = new Set(Object.values(openingBoard));
  const playerIds = new Set(Object.values(dealt).flat());
  const allIds = deck.map(card => card.id);
  for (const id of [...boardIds, ...playerIds]) {
    if (!allIds.includes(id)) throw new Error(`Card ${id} is not present in the supplied deck.`);
  }
  if (new Set(allIds).size !== allIds.length) throw new Error("Card instance IDs must be unique.");

  const cards: Record<string, CardInstance> = {};
  for (const definition of deck) {
    const boardEntry = Object.entries(openingBoard).find(([, id]) => id === definition.id);
    const playerEntry = Object.entries(dealt).find(([, ids]) => ids.includes(definition.id));
    if (boardEntry && playerEntry) throw new Error(`Card ${definition.id} cannot occupy two zones.`);
    const zone: CardZone = boardEntry
      ? { kind: "board", landscapeId: boardEntry[0] }
      : playerEntry
        ? { kind: "player", playerId: playerEntry[0] }
        : { kind: "new-cards" };
    cards[definition.id] = { ...definition, zone, used: false };
  }

  const expectedNewCards = deck.filter(card => cards[card.id].zone.kind === "new-cards").map(card => card.id);
  const orderedNewCards = newCardsOrder ? [...newCardsOrder] : expectedNewCards;
  if (orderedNewCards.length !== expectedNewCards.length ||
      new Set(orderedNewCards).size !== orderedNewCards.length ||
      orderedNewCards.some(id => !expectedNewCards.includes(id))) {
    throw new Error("New Cards order must contain every New Cards card exactly once.");
  }

  return {
    cards,
    newCards: orderedNewCards,
    usedCards: [],
    boardCards: { ...openingBoard },
    playerCards: Object.fromEntries(Object.entries(dealt).map(([id, ids]) => [id, [...ids]])),
    pointsCards: {},
    revealedCards: [],
    removedCards: []
  };
}

function withZone(ledger: CardLedger, cardId: string, zone: CardZone): CardLedger {
  const card = ledger.cards[cardId];
  return { ...ledger, cards: { ...ledger.cards, [cardId]: { ...card, zone } } };
}

/** Reveals the top New Cards card for the Rabamine phase. */
export function revealTopCard(ledger: CardLedger): LedgerResult {
  const [cardId, ...remaining] = ledger.newCards;
  if (!cardId) return { ok: false, ledger, reason: "The New Cards deck is empty." };
  const revealedCards = [...ledger.revealedCards, cardId];
  const next = withZone({ ...ledger, newCards: remaining, revealedCards }, cardId, { kind: "revealed" });
  return { ok: true, ledger: next, card: next.cards[cardId] };
}

/** Takes a revealed egg or helper into a player's hand. */
export function claimRevealedCard(ledger: CardLedger, cardId: string, playerId: string): LedgerResult {
  const card = ledger.cards[cardId];
  if (!card || card.zone.kind !== "revealed" || !ledger.revealedCards.includes(cardId)) {
    return { ok: false, ledger, reason: "That card is not in the revealed-card area." };
  }
  const revealedCards = ledger.revealedCards.filter(id => id !== cardId);
  const playerCards = { ...ledger.playerCards, [playerId]: [...(ledger.playerCards[playerId] ?? []), cardId] };
  const next = withZone({ ...ledger, revealedCards, playerCards }, cardId, { kind: "player", playerId });
  return { ok: true, ledger: next, card: next.cards[cardId] };
}

/** Moves a defeated revealed enemy into a player's scoring pile. */
export function claimRevealedCardForPoints(ledger: CardLedger, cardId: string, playerId: string): LedgerResult {
  const card = ledger.cards[cardId];
  if (!card || card.zone.kind !== "revealed" || !ledger.revealedCards.includes(cardId)) {
    return { ok: false, ledger, reason: "That card is not in the revealed-card area." };
  }
  const revealedCards = ledger.revealedCards.filter(id => id !== cardId);
  const pointsCards = { ...ledger.pointsCards, [playerId]: [...(ledger.pointsCards[playerId] ?? []), cardId] };
  const next = withZone({ ...ledger, revealedCards, pointsCards }, cardId, { kind: "points", playerId });
  return { ok: true, ledger: next, card: next.cards[cardId] };
}

/** Discards a revealed card whose effect has been resolved. */
export function discardRevealedCard(ledger: CardLedger, cardId: string): LedgerResult {
  const card = ledger.cards[cardId];
  if (!card || card.zone.kind !== "revealed" || !ledger.revealedCards.includes(cardId)) {
    return { ok: false, ledger, reason: "That card is not in the revealed-card area." };
  }
  const revealedCards = ledger.revealedCards.filter(id => id !== cardId);
  const usedCards = [...ledger.usedCards, cardId];
  const next = withZone({ ...ledger, revealedCards, usedCards }, cardId, { kind: "used-cards" });
  return { ok: true, ledger: next, card: next.cards[cardId] };
}

/** Places a revealed landscape card into a newly chosen board slot. */
export function placeRevealedCardOnBoard(ledger: CardLedger, cardId: string, landscapeId: string): LedgerResult {
  const card = ledger.cards[cardId];
  if (!card || card.kind !== "landscape" || card.zone.kind !== "revealed" || !ledger.revealedCards.includes(cardId)) {
    return { ok: false, ledger, reason: "Only a revealed landscape card can be placed on the board." };
  }
  if (ledger.boardCards[landscapeId]) return { ok: false, ledger, reason: "That board slot is already occupied." };
  const revealedCards = ledger.revealedCards.filter(id => id !== cardId);
  const boardCards = { ...ledger.boardCards, [landscapeId]: cardId };
  const next = withZone({ ...ledger, revealedCards, boardCards }, cardId, { kind: "board", landscapeId });
  return { ok: true, ledger: next, card: next.cards[cardId] };
}

/** Draws the top New Cards card into a specified board slot. No card effects are inferred. */
export function drawToBoard(ledger: CardLedger, landscapeId: string): LedgerResult {
  if (ledger.boardCards[landscapeId]) return { ok: false, ledger, reason: "That board slot is already occupied." };
  const [cardId, ...remaining] = ledger.newCards;
  if (!cardId) return { ok: false, ledger, reason: "The New Cards deck is empty." };
  const next = withZone({ ...ledger, newCards: remaining, boardCards: { ...ledger.boardCards, [landscapeId]: cardId } }, cardId, { kind: "board", landscapeId });
  return { ok: true, ledger: next, card: next.cards[cardId] };
}

/** Transfers a card from the board to a player's inventory. */
export function claimBoardCard(ledger: CardLedger, landscapeId: string, playerId: string): LedgerResult {
  const cardId = ledger.boardCards[landscapeId];
  if (!cardId) return { ok: false, ledger, reason: "There is no card in that board slot." };
  const boardCards = { ...ledger.boardCards };
  delete boardCards[landscapeId];
  const playerCards = { ...ledger.playerCards, [playerId]: [...(ledger.playerCards[playerId] ?? []), cardId] };
  const next = withZone({ ...ledger, boardCards, playerCards }, cardId, { kind: "player", playerId });
  return { ok: true, ledger: next, card: next.cards[cardId] };
}

/** Moves a conquered landscape or enemy into its owner's scoring pile. */
export function claimBoardCardForPoints(ledger: CardLedger, landscapeId: string, playerId: string): LedgerResult {
  const cardId = ledger.boardCards[landscapeId];
  if (!cardId) return { ok: false, ledger, reason: "There is no card in that board slot." };
  const boardCards = { ...ledger.boardCards };
  delete boardCards[landscapeId];
  const pointsCards = { ...ledger.pointsCards, [playerId]: [...(ledger.pointsCards[playerId] ?? []), cardId] };
  const next = withZone({ ...ledger, boardCards, pointsCards }, cardId, { kind: "points", playerId });
  return { ok: true, ledger: next, card: next.cards[cardId] };
}

/** Marks a player-owned card used. It stays in the inventory until explicitly discarded. */
export function markPlayerCardUsed(ledger: CardLedger, cardId: string, playerId: string): LedgerResult {
  const card = ledger.cards[cardId];
  if (!card || card.zone.kind !== "player" || card.zone.playerId !== playerId) {
    return { ok: false, ledger, reason: "That card is not in this player's inventory." };
  }
  if (card.used) return { ok: false, ledger, reason: "That card has already been used." };
  const next = { ...ledger, cards: { ...ledger.cards, [cardId]: { ...card, used: true } } };
  return { ok: true, ledger: next, card: next.cards[cardId] };
}

/** Moves a player-owned card to Used Cards. */
export function discardPlayerCard(ledger: CardLedger, cardId: string, playerId: string): LedgerResult {
  const card = ledger.cards[cardId];
  if (!card || card.zone.kind !== "player" || card.zone.playerId !== playerId) {
    return { ok: false, ledger, reason: "That card is not in this player's inventory." };
  }
  const playerCards = { ...ledger.playerCards, [playerId]: ledger.playerCards[playerId].filter(id => id !== cardId) };
  const usedCards = [...ledger.usedCards, cardId];
  const next = withZone({ ...ledger, playerCards, usedCards }, cardId, { kind: "used-cards" });
  return { ok: true, ledger: next, card: next.cards[cardId] };
}

/** Moves a board card to Used Cards, preserving its physical card identity. */
export function discardBoardCard(ledger: CardLedger, landscapeId: string): LedgerResult {
  const cardId = ledger.boardCards[landscapeId];
  if (!cardId) return { ok: false, ledger, reason: "There is no card in that board slot." };
  const boardCards = { ...ledger.boardCards };
  delete boardCards[landscapeId];
  const usedCards = [...ledger.usedCards, cardId];
  const next = withZone({ ...ledger, boardCards, usedCards }, cardId, { kind: "used-cards" });
  return { ok: true, ledger: next, card: next.cards[cardId] };
}

export function assertLedgerIntegrity(ledger: CardLedger): true {
  const zones: string[] = [
    ...ledger.newCards,
    ...ledger.usedCards,
    ...Object.values(ledger.boardCards),
    ...Object.values(ledger.playerCards).flat(),
    ...Object.values(ledger.pointsCards).flat(),
    ...ledger.revealedCards,
    ...ledger.removedCards
  ];
  const cardIds = Object.keys(ledger.cards);
  if (zones.length !== cardIds.length || new Set(zones).size !== zones.length ||
      cardIds.some(id => !zones.includes(id))) {
    throw new Error("Card ledger integrity violation: every card must occupy exactly one zone.");
  }
  for (const [id, card] of Object.entries(ledger.cards)) {
    const valid =
      (card.zone.kind === "new-cards" && ledger.newCards.includes(id)) ||
      (card.zone.kind === "used-cards" && ledger.usedCards.includes(id)) ||
      (card.zone.kind === "removed" && ledger.removedCards.includes(id)) ||
      (card.zone.kind === "board" && ledger.boardCards[card.zone.landscapeId] === id) ||
      (card.zone.kind === "player" && (ledger.playerCards[card.zone.playerId] ?? []).includes(id)) ||
      (card.zone.kind === "points" && (ledger.pointsCards[card.zone.playerId] ?? []).includes(id)) ||
      (card.zone.kind === "revealed" && ledger.revealedCards.includes(id));
    if (!valid) throw new Error(`Card ledger zone mismatch for ${id}.`);
  }
  return true;
}
