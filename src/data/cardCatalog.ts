import type { DieFace } from "../engine/types";

export interface CardDefinitionBase {
  id: string;
  kind: "landscape" | "enemy" | "helper" | "owl-egg" | "home";
  name?: string;
  printedText?: string;
  artAsset?: string;
  verified: boolean;
  placeholder?: boolean;
}

export interface LandscapeCardDefinition extends CardDefinitionBase {
  kind: "landscape";
  roads?: { n: boolean; e: boolean; s: boolean; w: boolean };
  requirement?: Partial<Record<DieFace, number>>;
  points?: number;
  evilMark?: boolean;
}

export interface EnemyCardDefinition extends CardDefinitionBase {
  kind: "enemy";
  fightRequirement?: Partial<Record<DieFace, number>>;
  escapeRequirement?: Partial<Record<DieFace, number>>;
}

export interface HelperCardDefinition extends CardDefinitionBase {
  kind: "helper";
  effectText?: string;
}

export interface OwlEggCardDefinition extends CardDefinitionBase {
  kind: "owl-egg";
}

export interface HomeCardDefinition extends CardDefinitionBase {
  kind: "home";
  roads?: { n: boolean; e: boolean; s: boolean; w: boolean };
}

export type CardDefinition =
  | LandscapeCardDefinition
  | EnemyCardDefinition
  | HelperCardDefinition
  | OwlEggCardDefinition
  | HomeCardDefinition;

export interface CatalogValidation {
  valid: boolean;
  errors: string[];
  readyCardIds: string[];
}

/** Validates transcribed data without filling missing values or inventing card effects. */
export function validateCardCatalog(cards: CardDefinition[]): CatalogValidation {
  const errors: string[] = [];
  const seen = new Set<string>();
  const readyCardIds: string[] = [];

  for (const card of cards) {
    if (!card.id.trim()) errors.push("A card has an empty ID.");
    if (seen.has(card.id)) errors.push(`Duplicate card ID: ${card.id}.`);
    seen.add(card.id);

    const missing: string[] = [];
    if (!card.name?.trim()) missing.push("name");
    if (card.kind === "landscape") {
      if (!card.roads) missing.push("roads");
      if (!card.requirement) missing.push("requirement");
      if (card.points === undefined) missing.push("points");
      if (card.evilMark === undefined) missing.push("evilMark");
    }
    if (card.kind === "enemy") {
      if (!card.fightRequirement) missing.push("fightRequirement");
      if (!card.escapeRequirement) missing.push("escapeRequirement");
    }
    if (card.kind === "helper" && !card.effectText?.trim()) missing.push("effectText");

    if (card.verified && missing.length) {
      errors.push(`Verified card ${card.id} is missing: ${missing.join(", ")}.`);
    }
    if (card.verified && !card.placeholder && missing.length === 0) readyCardIds.push(card.id);
  }

  return { valid: errors.length === 0, errors, readyCardIds };
}
