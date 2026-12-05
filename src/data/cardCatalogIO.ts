import type { SetupDeckCard } from "../engine/setup";
import { validateCardCatalog, type CardDefinition } from "./cardCatalog";

export interface CardCatalogImportResult {
  cards: CardDefinition[] | null;
  errors: string[];
}

/** Produces a complete, ID-stable transcription template for the physical deck. */
export function createCardCatalogTemplate(deck: SetupDeckCard[]): CardDefinition[] {
  return deck.map(card => ({
    id: card.id,
    kind: card.kind,
    verified: false,
    placeholder: true
  } as CardDefinition));
}

export function serializeCardCatalog(cards: CardDefinition[]): string {
  return JSON.stringify(cards, null, 2);
}

/**
 * Parses a transcription and verifies that every physical card ID is present exactly once.
 * Unknown IDs, missing IDs and incomplete verified cards are reported instead of silently fixed.
 */
export function parseCardCatalogImport(
  source: string,
  expectedDeck: SetupDeckCard[]
): CardCatalogImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(source);
  } catch {
    return { cards: null, errors: ["JSON-i süntaks ei ole korrektne."] };
  }
  if (!Array.isArray(parsed)) {
    return { cards: null, errors: ["Kaardikataloog peab olema JSON-massiiv."] };
  }

  const errors: string[] = [];
  const expected = new Map(expectedDeck.map(card => [card.id, card.kind]));
  const seen = new Set<string>();
  const cards: CardDefinition[] = [];

  for (const [index, value] of parsed.entries()) {
    if (!value || typeof value !== "object" || Array.isArray(value)) {
      errors.push(`Kirje ${index + 1} peab olema objekt.`);
      continue;
    }
    const card = value as Record<string, unknown>;
    if (typeof card.id !== "string" || !card.id.trim()) {
      errors.push(`Kirjel ${index + 1} puudub korrektne ID.`);
      continue;
    }
    if (seen.has(card.id)) {
      errors.push(`Korduv füüsilise kaardi ID: ${card.id}.`);
      continue;
    }
    seen.add(card.id);
    if (!expected.has(card.id)) {
      errors.push(`Tundmatu füüsilise kaardi ID: ${card.id}.`);
      continue;
    }
    if (card.kind !== expected.get(card.id)) {
      errors.push(`Kaardi ${card.id} tüüp ei vasta pakiloendile.`);
      continue;
    }
    if (typeof card.verified !== "boolean") {
      errors.push(`Kaardil ${card.id} peab olema verified väärtus true või false.`);
      continue;
    }
    if (card.placeholder !== undefined && typeof card.placeholder !== "boolean") {
      errors.push(`Kaardi ${card.id} placeholder peab olema tõeväärtus.`);
      continue;
    }
    cards.push(card as unknown as CardDefinition);
  }

  for (const id of expected.keys()) {
    if (!seen.has(id)) errors.push(`Puuduv füüsilise kaardi ID: ${id}.`);
  }

  if (errors.length) return { cards: null, errors };
  const validation = validateCardCatalog(cards);
  if (!validation.valid) return { cards: null, errors: validation.errors };
  return { cards, errors: [] };
}
