import { describe, expect, it } from "vitest";
import { createPlaceholderBaseDeck } from "../src/engine/session";
import { createCardCatalogTemplate, parseCardCatalogImport, serializeCardCatalog } from "../src/data/cardCatalogIO";

describe("card catalogue import/export", () => {
  const deck = createPlaceholderBaseDeck();

  it("creates a complete identity-stable template for every physical card", () => {
    const template = createCardCatalogTemplate(deck);
    expect(template).toHaveLength(deck.length);
    expect(template.map(card => card.id)).toEqual(deck.map(card => card.id));
    expect(template.every(card => !card.verified && card.placeholder)).toBe(true);
  });

  it("round-trips the full placeholder template without inventing card data", () => {
    const template = createCardCatalogTemplate(deck);
    const result = parseCardCatalogImport(serializeCardCatalog(template), deck);
    expect(result.errors).toEqual([]);
    expect(result.cards).toEqual(template);
  });

  it("rejects a missing physical card instead of silently restoring it", () => {
    const template = createCardCatalogTemplate(deck).slice(1);
    const result = parseCardCatalogImport(serializeCardCatalog(template), deck);
    expect(result.cards).toBeNull();
    expect(result.errors.some(error => error.includes("Puuduv füüsilise kaardi ID"))).toBe(true);
  });

  it("rejects unknown IDs and card type substitutions", () => {
    const template = createCardCatalogTemplate(deck);
    template[0] = { ...template[0], id: "not-a-physical-card" };
    const result = parseCardCatalogImport(serializeCardCatalog(template), deck);
    expect(result.cards).toBeNull();
    expect(result.errors.some(error => error.includes("Tundmatu füüsilise kaardi ID"))).toBe(true);

    const changedKind = createCardCatalogTemplate(deck);
    changedKind[0] = { ...changedKind[0], kind: "enemy" } as typeof changedKind[number];
    const kindResult = parseCardCatalogImport(serializeCardCatalog(changedKind), deck);
    expect(kindResult.errors.some(error => error.includes("tüüp ei vasta pakiloendile"))).toBe(true);
  });

  it("rejects malformed JSON and incomplete verified card definitions", () => {
    expect(parseCardCatalogImport("{", deck).errors[0]).toContain("JSON-i süntaks");
    const template = createCardCatalogTemplate(deck);
    const landscape = template.findIndex(card => card.kind === "landscape");
    template[landscape] = { id: template[landscape].id, kind: "landscape", verified: true };
    const result = parseCardCatalogImport(serializeCardCatalog(template), deck);
    expect(result.cards).toBeNull();
    expect(result.errors.some(error => error.includes("Verified card"))).toBe(true);
  });
});
