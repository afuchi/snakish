/** Printed contents of the original base-game box, transcribed from the rule sheet. */
export const BASE_GAME_COMPONENT_COUNTS = {
  home: 1,
  landscape: 24,
  "owl-egg": 16,
  enemy: 24,
  helper: 15
} as const;

export const BASE_GAME_CARD_COUNT = Object.values(BASE_GAME_COMPONENT_COUNTS).reduce((sum, count) => sum + count, 0);
