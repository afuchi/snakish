import { rollDice, meetsRequirement } from "./dice";
import type { GameAction, GameState, Landscape, Player } from "./types";
import { startingEggCount } from "./rules";
import { canTravelBetween } from "./board";
import { createOpeningSession } from "./session";

const home: Landscape = {
  id: "home", name: "Kodu", kind: "home", position: { x: 0, y: 0 },
  roads: { n: true, e: true, s: true, w: true },
  requirement: {}, points: 0, evilMark: false, looted: true
};
const starters: Landscape[] = [
  { id: "north", name: "Põhja mets", kind: "forest", position: { x: 0, y: -1 }, roads: { n: false, e: true, s: true, w: false }, requirement: { ussisona: 1, varesejalg: 1 }, points: 1, evilMark: false, looted: false, placeholder: true },
  { id: "east", name: "Küla", kind: "village", position: { x: 1, y: 0 }, roads: { n: false, e: false, s: true, w: true }, requirement: { vibu: 1, kilp: 1 }, points: 2, evilMark: true, looted: false, placeholder: true },
  { id: "south", name: "Soo", kind: "swamp", position: { x: 0, y: 1 }, roads: { n: true, e: false, s: false, w: true }, requirement: { nui: 1, varesejalg: 1 }, points: 1, evilMark: false, looted: false, placeholder: true },
  { id: "west", name: "Meeme", kind: "meeme", position: { x: -1, y: 0 }, roads: { n: true, e: true, s: false, w: false }, requirement: {}, points: 0, evilMark: false, looted: true, placeholder: true }
];
const PLAYER_COLORS = ["#b64235", "#376caa", "#64834d", "#8b6394", "#c18a35"];

export function createPlayers(names: string[]): Player[] {
  const eggs = startingEggCount(names.length);
  return names.map((name, index) => ({
    id: `p${index + 1}`, name, color: PLAYER_COLORS[index],
    position: "home", eggs, points: 0, eliminated: false
  }));
}

export function createGameState(names: string[], startingPlayerIndex = 0): GameState {
  const players = createPlayers(names);
  if (!Number.isInteger(startingPlayerIndex) || startingPlayerIndex < 0 || startingPlayerIndex >= players.length) {
    throw new RangeError("Starting player index is outside the player list.");
  }
  const session = createOpeningSession(players.map(player => player.id));
  return {
  players,
  cardLedger: session.ledger,
  homeCardId: session.homeCardId,
  openingLandscapeCardIds: session.openingLandscapeCardIds,
  board: Object.fromEntries([home, ...starters].map(card => [card.id, { ...card, roads: { ...card.roads }, requirement: { ...card.requirement }, position: card.position ? { ...card.position } : undefined }])),
  turnIndex: startingPlayerIndex, phase: "travel", dice: [], rerollsLeft: 2, challengeTarget: null,
  message: `${players[startingPlayerIndex].name}: sinu käik. Vali ühendatud maastik.`, round: 1
  };
}

export const initialState: GameState = createGameState(["Mängija 1", "Mängija 2"]);
const current = (s: GameState) => s.players[s.turnIndex];
const adjacent = (s: GameState, from: string, to: string) => canTravelBetween(s.board, from, to);
export function reducer(state: GameState, action: GameAction): GameState {
  const player = current(state);
  switch (action.type) {
    case "MOVE": {
      if (state.phase !== "travel" || !adjacent(state, player.position, action.destination)) return state;
      const target = state.board[action.destination];
      const players = state.players.map(p => p.id === player.id ? { ...p, position: target.id } : p);
      if (target.kind === "meeme") return { ...state, players, phase: "meeme", challengeTarget: null, dice: [], message: "Meeme! Tõsta oma nupp ükskõik millisele muule mänguvälja kaardile." };
      if (target.looted) return { ...state, players, phase: "snatch", message: "See maastik on juba rüüstatud. Siin pole ülesannet." };
      return { ...state, players, phase: "challenge", challengeTarget: target.id, dice: [], rerollsLeft: 2, message: `Maastiku ülesanne: ${target.name}. Veereta viit täringut.` };
    }
    case "MEEME_MOVE": {
      if (state.phase !== "meeme" || !state.board[action.destination] ||
          action.destination === player.position || state.board[action.destination].kind === "meeme") return state;
      const destination = state.board[action.destination];
      const players = state.players.map(p => p.id === player.id ? { ...p, position: destination.id } : p);
      if (destination.looted) return { ...state, players, phase: "snatch", message: `Liikusid Meeme abil asukohta: ${destination.name}. Rüüstatud maastikul pole ülesannet.` };
      return { ...state, players, phase: "challenge", challengeTarget: destination.id, dice: [], rerollsLeft: 2, message: `Liikusid Meeme abil asukohta: ${destination.name}. Täida selle ülesanne!` };
    }
    case "ROLL":
      if (state.phase !== "challenge" || state.dice.length) return state;
      return { ...state, dice: rollDice(), message: "Täringud veeretatud. Soovi korral jäta sobivad sümbolid alles ja veereta teisi uuesti." };
    case "REROLL": {
      if (state.phase !== "challenge" || !state.dice.length || state.rerollsLeft <= 0) return state;
      const valid = [...new Set(action.indexes)].filter(i => Number.isInteger(i) && i >= 0 && i < state.dice.length);
      if (!valid.length) return state;
      const dice = [...state.dice];
      const fresh = rollDice(valid.length);
      valid.forEach((index, i) => { dice[index] = fresh[i]; });
      return { ...state, dice, rerollsLeft: state.rerollsLeft - 1, message: "Uus vise tehtud." };
    }
    case "RESOLVE_CHALLENGE": {
      if (state.phase !== "challenge" || !state.challengeTarget || !state.dice.length) return state;
      const target = state.board[state.challengeTarget];
      const success = meetsRequirement(state.dice, target.requirement);
      if (success) {
        const board = { ...state.board, [target.id]: { ...target, looted: true } };
        const players = state.players.map(p => p.id === player.id ? { ...p, points: p.points + target.points } : p);
        return { ...state, board, players, phase: "snatch", message: `Ülesanne õnnestus! Maastik annab ${target.points} punkti. Võta uus kaart.` };
      }
      const eggsLost = target.evilMark ? 1 : 0;
      const players = state.players.map(p => p.id === player.id ? { ...p, position: "home", eggs: Math.max(0, p.eggs - eggsLost), eliminated: p.eggs - eggsLost <= 0 } : p);
      return { ...state, players, phase: "snatch", message: `Ülesanne ebaõnnestus. Naased koju.${eggsLost ? " Kaotasid ühe öökullimuna." : ""} Võta siiski uus kaart.` };
    }
    case "END_SNATCH": {
      if (state.phase !== "snatch") return state;
      const next = state.players.findIndex((p, i) => i > state.turnIndex && !p.eliminated);
      const wrapped = next < 0 ? state.players.findIndex(p => !p.eliminated) : next;
      if (wrapped < 0) return { ...state, phase: "finished", message: "Kõik mängijad on mängust väljas." };
      return { ...state, turnIndex: wrapped, phase: "travel", dice: [], rerollsLeft: 2, challengeTarget: null, round: state.round + (wrapped <= state.turnIndex ? 1 : 0), message: `${state.players[wrapped].name}: sinu käik.` };
    }
    case "RESET": return createGameState(state.players.map(p => p.name));
    case "NEW_GAME": return createGameState(action.names, action.startingPlayerIndex);
    default: return state;
  }
}