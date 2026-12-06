import { describe, expect, it } from "vitest";
import { validateCardCatalog, type CardDefinition } from "../src/data/cardCatalog";

describe("transcribed card catalogue", () => {
  it("does not treat incomplete placeholders as playable card data", () => {
    const cards: CardDefinition[] = [
      { id:"landscape-001", kind:"landscape", verified:false, placeholder:true },
      { id:"enemy-001", kind:"enemy", verified:false, placeholder:true }
    ];
    expect(validateCardCatalog(cards)).toEqual({ valid:true, errors:[], readyCardIds:[] });
  });

  it("accepts a fully transcribed verified landscape", () => {
    const result = validateCardCatalog([{
      id:"landscape-001", kind:"landscape", name:"Test landscape", verified:true,
      roads:{n:true,e:false,s:true,w:false}, requirement:{ussisona:1}, points:2, evilMark:false
    }]);
    expect(result.valid).toBe(true);
    expect(result.readyCardIds).toEqual(["landscape-001"]);
  });

  it("accepts a fully transcribed verified enemy with points", () => {
    const result = validateCardCatalog([{
      id:"enemy-001", kind:"enemy", name:"Test enemy", verified:true,
      fightRequirement:{ussisona:2}, escapeRequirement:{varesejalg:2}, points:3
    }]);
    expect(result.valid).toBe(true);
    expect(result.readyCardIds).toEqual(["enemy-001"]);
  });

  it("reports missing fields on verified card data", () => {
    const result = validateCardCatalog([{
      id:"enemy-001", kind:"enemy", name:"Test enemy", verified:true
    }]);
    expect(result.valid).toBe(false);
    expect(result.errors[0]).toContain("fightRequirement");
    expect(result.errors[0]).toContain("escapeRequirement");
  });

  it("rejects malformed printed fields instead of crashing or accepting them", () => {
    const result = validateCardCatalog([{
      id:"landscape-bad", kind:"landscape", name:42 as unknown as string, verified:true,
      roads:{n:true,e:false,s:true,w:false}, requirement:{unknownRune:1} as never,
      points:-1, evilMark:"yes" as unknown as boolean
    }]);
    expect(result.valid).toBe(false);
    expect(result.errors.some(error=>error.includes("invalid name text"))).toBe(true);
    expect(result.errors.some(error=>error.includes("invalid die requirements"))).toBe(true);
    expect(result.errors.some(error=>error.includes("invalid points"))).toBe(true);
    expect(result.errors.some(error=>error.includes("invalid evilMark"))).toBe(true);
  });

  it("requires a printed substitution rune on verified helper cards", () => {
    const valid = validateCardCatalog([{
      id:"helper-001", kind:"helper", name:"Test helper", verified:true,
      effectText:"Exact scanned effect", replacementFace:"varesejalg"
    }]);
    expect(valid.valid).toBe(true);
    expect(valid.readyCardIds).toEqual(["helper-001"]);

    const missingRune = validateCardCatalog([{
      id:"helper-002", kind:"helper", name:"Incomplete helper", verified:true,
      effectText:"Exact scanned effect"
    }]);
    expect(missingRune.valid).toBe(false);
    expect(missingRune.errors.join(" ")).toContain("replacementFace");
  });

  it("rejects duplicate physical card IDs", () => {
    const result = validateCardCatalog([
      { id:"helper-001", kind:"helper", name:"A", effectText:"Exact scanned effect", verified:true },
      { id:"helper-001", kind:"helper", name:"B", effectText:"Exact scanned effect", verified:true }
    ]);
    expect(result.valid).toBe(false);
    expect(result.errors.some(error=>error.includes("Duplicate card ID"))).toBe(true);
  });
});
