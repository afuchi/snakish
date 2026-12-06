import { DIE_FACES, type DieFace } from "../engine/types";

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
  points?: number;
}

export interface HelperCardDefinition extends CardDefinitionBase {
  kind: "helper";
  effectText?: string;
  replacementFace?: DieFace;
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

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);

function validRequirement(value: unknown): value is Partial<Record<DieFace, number>> {
  if (!isRecord(value)) return false;
  return Object.entries(value).every(([face, count]) =>
    (DIE_FACES as readonly string[]).includes(face) &&
    Number.isInteger(count) && Number(count) > 0
  );
}

function validRoads(value: unknown): value is { n: boolean; e: boolean; s: boolean; w: boolean } {
  if (!isRecord(value)) return false;
  return ["n", "e", "s", "w"].every(direction => typeof value[direction] === "boolean");
}

/** Validates transcribed data without filling missing values or inventing card effects. */
export function validateCardCatalog(cards: CardDefinition[]): CatalogValidation {
  const errors: string[] = [];
  const seen = new Set<string>();
  const readyCardIds: string[] = [];

  for (const candidate of cards as unknown[]) {
    if (!isRecord(candidate)) {
      errors.push("A card entry must be an object.");
      continue;
    }
    const card = candidate as unknown as CardDefinition;
    if (typeof card.id !== "string" || !card.id.trim()) {
      errors.push("A card has an empty or invalid ID.");
      continue;
    }
    if (seen.has(card.id)) errors.push(`Duplicate card ID: ${card.id}.`);
    seen.add(card.id);

    const missing: string[] = [];
    if (!["landscape", "enemy", "helper", "owl-egg", "home"].includes(card.kind)) {
      errors.push(`Card ${card.id} has an unknown card kind.`);
      continue;
    }
    if (card.verified !== true && card.verified !== false) errors.push(`Card ${card.id} must set verified to true or false.`);
    for (const field of ["name", "printedText", "artAsset"] as const) {
      const value = candidate[field];
      if (value !== undefined && typeof value !== "string") errors.push(`Card ${card.id} has invalid ${field} text.`);
    }
    if (candidate.placeholder !== undefined && typeof candidate.placeholder !== "boolean") {
      errors.push(`Card ${card.id} has an invalid placeholder flag.`);
    }
    if (typeof candidate.name !== "string" || !candidate.name.trim()) missing.push("name");

    if (card.kind === "landscape") {
      if (candidate.roads !== undefined && !validRoads(candidate.roads)) errors.push(`Card ${card.id} has invalid road data.`);
      if (candidate.requirement !== undefined && !validRequirement(candidate.requirement)) errors.push(`Card ${card.id} has invalid die requirements.`);
      if (candidate.points !== undefined && (!Number.isInteger(candidate.points) || Number(candidate.points) < 0)) errors.push(`Card ${card.id} has invalid points.`);
      if (candidate.evilMark !== undefined && typeof candidate.evilMark !== "boolean") errors.push(`Card ${card.id} has an invalid evilMark value.`);
      if (!candidate.roads) missing.push("roads");
      if (!candidate.requirement) missing.push("requirement");
      if (candidate.points === undefined) missing.push("points");
      if (candidate.evilMark === undefined) missing.push("evilMark");
    }
    if (card.kind === "home" && candidate.roads !== undefined && !validRoads(candidate.roads)) {
      errors.push(`Card ${card.id} has invalid road data.`);
    }
    if (card.kind === "enemy") {
      if (candidate.fightRequirement !== undefined && !validRequirement(candidate.fightRequirement)) errors.push(`Card ${card.id} has invalid fight requirements.`);
      if (candidate.escapeRequirement !== undefined && !validRequirement(candidate.escapeRequirement)) errors.push(`Card ${card.id} has invalid escape requirements.`);
      if (candidate.points !== undefined && (!Number.isInteger(candidate.points) || Number(candidate.points) < 1 || Number(candidate.points) > 3)) errors.push(`Card ${card.id} has invalid points.`);
      if (!candidate.fightRequirement) missing.push("fightRequirement");
      if (!candidate.escapeRequirement) missing.push("escapeRequirement");
      if (candidate.points === undefined) missing.push("points");
    }
    if (card.kind === "helper") {
      if (candidate.effectText !== undefined && typeof candidate.effectText !== "string") errors.push(`Card ${card.id} has invalid effectText.`);
      if (candidate.replacementFace !== undefined && !(DIE_FACES as readonly string[]).includes(String(candidate.replacementFace))) errors.push(`Card ${card.id} has invalid replacementFace.`);
      if (typeof candidate.effectText !== "string" || !candidate.effectText.trim()) missing.push("effectText");
      if (!candidate.replacementFace) missing.push("replacementFace");
    }

    if (card.verified && missing.length) errors.push(`Verified card ${card.id} is missing: ${missing.join(", ")}.`);
    if (card.verified && !card.placeholder && missing.length === 0) readyCardIds.push(card.id);
  }

  return { valid: errors.length === 0, errors, readyCardIds };
}
