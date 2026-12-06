import { DIE_FACES, type DieFace } from "./types";

export function rollDice(count = 5): DieFace[] {
  return Array.from({ length: count }, () => DIE_FACES[Math.floor(Math.random() * DIE_FACES.length)]);
}

export function meetsRequirement(roll: DieFace[], requirement: Partial<Record<DieFace, number>>): boolean {
  if (roll.length !== 5 || !Object.keys(requirement).length ||
      Object.entries(requirement).some(([face, needed]) =>
        !(DIE_FACES as readonly string[]).includes(face) ||
        !Number.isInteger(needed) || Number(needed) < 1
      )) return false;
  const counts = Object.fromEntries(DIE_FACES.map(face => [face, roll.filter(die => die === face).length])) as Record<DieFace, number>;
  let missing = 0;
  for (const [face, needed] of Object.entries(requirement) as [DieFace, number][]) {
    if (face === "muhu-mand") continue;
    missing += Math.max(0, needed - counts[face]);
  }
  const mänd = counts["muhu-mand"];
  return missing <= Math.floor(mänd / 2);
}