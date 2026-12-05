import { describe, expect, it } from "vitest";
import { BASE_GAME_CARD_COUNT, BASE_GAME_COMPONENT_COUNTS } from "../src/data/deckManifest";
import { prepareOpeningSetup } from "../src/engine/setup";
import type { SetupDeckCard } from "../src/engine/setup";

function sampleDeck(): SetupDeckCard[] {
  const cards: SetupDeckCard[] = [];
  for (let i=0;i<16;i++) cards.push({id:`egg-${i}`,kind:"owl-egg"});
  cards.push({id:"home",kind:"home"});
  for (let i=0;i<24;i++) cards.push({id:`land-${i}`,kind:"landscape"});
  for (let i=0;i<24;i++) cards.push({id:`enemy-${i}`,kind:"enemy"});
  for (let i=0;i<15;i++) cards.push({id:`helper-${i}`,kind:"helper"});
  return cards;
}

describe("base-game component manifest", () => {
  it("matches the 80-card component list in the rulebook", () => {
    expect(BASE_GAME_COMPONENT_COUNTS).toEqual({home:1,landscape:24,"owl-egg":16,enemy:24,helper:15});
    expect(BASE_GAME_CARD_COUNT).toBe(80);
  });
});

describe("physical setup sequence", () => {
  it("deals the correct eggs, selects Kodu and the first four landscapes, then shuffles the rest", () => {
    const setup=prepareOpeningSetup(sampleDeck(),["p1","p2"],()=>0);
    expect(setup.dealtEggs.p1).toHaveLength(5);
    expect(setup.dealtEggs.p2).toHaveLength(5);
    expect(setup.home.id).toBe("home");
    expect(setup.openingLandscapes.map(card=>card.id)).toEqual(["land-0","land-1","land-2","land-3"]);
    expect(setup.newCardsDeck).toHaveLength(80-10-1-4);
    expect(setup.newCardsDeck.some(card=>card.id==="home" || card.id.startsWith("land-0"))).toBe(false);
  });
  it("does not mutate the source deck", () => {
    const cards=sampleDeck();
    const before=cards.map(card=>card.id);
    prepareOpeningSetup(cards,["p1","p2","p3"],()=>0.5);
    expect(cards.map(card=>card.id)).toEqual(before);
  });
  it("rejects incomplete physical deck transcriptions", () => {
    expect(()=>prepareOpeningSetup([{id:"home",kind:"home"}],["p1","p2"])).toThrow();
  });
});
