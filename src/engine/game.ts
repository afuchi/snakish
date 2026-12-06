import { rollDice, meetsRequirement } from "./dice";
import type { GameAction, GameState, Landscape, Player } from "./types";
import { resolveEnemyAttempt, startingEggCount } from "./rules";
import { canTravelBetween, orientRoadsToward, rotateRoadsClockwise } from "./board";
import { placeLandscape } from "./boardPlacement";
import type { SetupDeckCard } from "./setup";
import { createPlaceholderBaseDeck } from "./session";
import { createOpeningSession } from "./session";
import { useHelperForDie } from "./inventory";
import { claimBoardCardForPoints, claimRevealedCard, claimRevealedCardForPoints, discardPlayerCard, discardRevealedCard, drawToBoard, placeRevealedCardOnBoard, revealTopCard } from "./cardLedger";

const home: Landscape = {
  id: "home", name: "Kodu", kind: "home", position: { x: 0, y: 0 },
  roads: { n: true, e: true, s: true, w: true },
  requirement: {}, points: 0, evilMark: false, looted: true
};
const placeholderRoads = { n: true, e: true, s: true, w: true };
const starters: Landscape[] = [
  { id: "north", name: "Maastik (skannimata)", kind: "landscape", position: { x: 0, y: -1 }, roads: { ...placeholderRoads }, requirement: {}, points: 0, evilMark: false, looted: false, placeholder: true },
  { id: "east", name: "Maastik (skannimata)", kind: "landscape", position: { x: 1, y: 0 }, roads: { ...placeholderRoads }, requirement: {}, points: 0, evilMark: false, looted: false, placeholder: true },
  { id: "south", name: "Maastik (skannimata)", kind: "landscape", position: { x: 0, y: 1 }, roads: { ...placeholderRoads }, requirement: {}, points: 0, evilMark: false, looted: false, placeholder: true },
  { id: "west", name: "Maastik (skannimata)", kind: "landscape", position: { x: -1, y: 0 }, roads: { ...placeholderRoads }, requirement: {}, points: 0, evilMark: false, looted: false, placeholder: true }
];
const PLAYER_COLORS = ["#b64235", "#376caa", "#64834d", "#8b6394", "#c18a35"];

export function createPlayers(names: string[]): Player[] {
  const eggs = startingEggCount(names.length);
  return names.map((name, index) => ({
    id: `p${index + 1}`, name, color: PLAYER_COLORS[index],
    position: "home", eggs, points: 0, eliminated: false
  }));
}

export function createGameState(names: string[], startingPlayerIndex = 0, deck: SetupDeckCard[] = createPlaceholderBaseDeck()): GameState {
  const players = createPlayers(names);
  if (!Number.isInteger(startingPlayerIndex) || startingPlayerIndex < 0 || startingPlayerIndex >= players.length) {
    throw new RangeError("Starting player index is outside the player list.");
  }
  const session = createOpeningSession(players.map(player => player.id), Math.random, deck);
  const cardById = new Map(deck.map(card => [card.id, card]));
  const boardCards = [home, ...starters].map((fallback, index) => {
    const cardId = index === 0 ? session.homeCardId : session.openingLandscapeCardIds[index - 1];
    const definition = cardById.get(cardId);
    if (index === 0) {
      return { ...fallback, cardId, name: definition?.verified && !definition.placeholder && definition.name ? definition.name : fallback.name,
        printedText: definition?.printedText,
        artAsset: definition?.artAsset,
        roads: definition?.verified && !definition.placeholder && definition.roads ? { ...definition.roads } : { ...fallback.roads } };
    }
    if (definition?.verified && !definition.placeholder && definition.kind === "landscape" && definition.name && definition.roads &&
        definition.requirement && definition.points !== undefined && definition.evilMark !== undefined) {
      const inward = ({ north: "s", east: "w", south: "n", west: "e" } as const)[fallback.id as "north" | "east" | "south" | "west"];
      const oriented = orientRoadsToward(definition.roads, inward);
      const isMeeme = definition.name.trim().toLocaleLowerCase() === "meeme";
      return { ...fallback, cardId, name: definition.name, kind: isMeeme ? "meeme" as const : "landscape" as const,
        roads: oriented.roads, requirement: { ...definition.requirement }, points: definition.points,
        printedText: definition.printedText, artAsset: definition.artAsset,
        evilMark: definition.evilMark, placeholder: false };
    }
    return { ...fallback, cardId, name: definition?.name || fallback.name, printedText: definition?.printedText, artAsset: definition?.artAsset, placeholder: true };
  });
  return {
  players,
  cardLedger: session.ledger,
  homeCardId: session.homeCardId,
  openingLandscapeCardIds: session.openingLandscapeCardIds,
  board: Object.fromEntries(boardCards.map(card => [card.id, {
    ...card, roads: { ...card.roads }, requirement: { ...card.requirement },
    position: card.position ? { ...card.position } : undefined
  }])),
  turnIndex: startingPlayerIndex, phase: "travel", dice: [], rerollsLeft: 2, challengeTarget: null, pendingCardId: null, enemyApproach: null,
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
    case "ROLL": {
      const landscapeReady = state.phase === "challenge" && !!state.challengeTarget && !state.board[state.challengeTarget]?.placeholder;
      const enemy = state.pendingCardId ? state.cardLedger.cards[state.pendingCardId] : null;
      const enemyReady = state.phase === "enemy" && !!state.enemyApproach && !!enemy && enemy.kind === "enemy" &&
        !!enemy.verified && !enemy.placeholder && !!enemy.fightRequirement && !!enemy.escapeRequirement;
      if ((!landscapeReady && !enemyReady) || state.dice.length) return state;
      return { ...state, dice: rollDice(), message: "Täringud veeretatud. Soovi korral jäta sobivad sümbolid alles ja veereta teisi uuesti." };
    }
    case "REROLL": {
      const landscapeReady = state.phase === "challenge" && !!state.challengeTarget && !state.board[state.challengeTarget]?.placeholder;
      const enemy = state.pendingCardId ? state.cardLedger.cards[state.pendingCardId] : null;
      const enemyReady = state.phase === "enemy" && !!state.enemyApproach && !!enemy && enemy.kind === "enemy" &&
        !!enemy.verified && !enemy.placeholder && !!enemy.fightRequirement && !!enemy.escapeRequirement;
      if ((!landscapeReady && !enemyReady) || !state.dice.length || state.rerollsLeft <= 0) return state;
      const valid = [...new Set(action.indexes)].filter(i => Number.isInteger(i) && i >= 0 && i < state.dice.length);
      if (!valid.length) return state;
      const dice = [...state.dice];
      const fresh = rollDice(valid.length);
      valid.forEach((index, i) => { dice[index] = fresh[i]; });
      return { ...state, dice, rerollsLeft: state.rerollsLeft - 1, message: "Uus vise tehtud." };
    }
    case "USE_HELPER": {
      if ((state.phase !== "challenge" && state.phase !== "enemy") || state.dice.length !== 5) return state;
      if (state.phase === "challenge" && (!state.challengeTarget || state.board[state.challengeTarget]?.placeholder)) return state;
      if (state.phase === "enemy") {
        const enemy = state.pendingCardId ? state.cardLedger.cards[state.pendingCardId] : null;
        if (!enemy || enemy.kind !== "enemy" || !enemy.verified || enemy.placeholder) return state;
      }
      const used = useHelperForDie(state.cardLedger, action.helperCardId, player.id, state.dice, action.dieIndex);
      if (!used.ok) return state;
      return { ...state, cardLedger: used.ledger, dice: used.dice,
        message: `Abiline asendas ühe täringu ${used.replacementFace} märgiga.` };
    }
    case "CHOOSE_ENEMY_APPROACH": {
      if (state.phase !== "enemy" || !state.pendingCardId) return state;
      const enemy = state.cardLedger.cards[state.pendingCardId];
      if (!enemy || enemy.kind !== "enemy" || !enemy.verified || enemy.placeholder) return state;
      return { ...state, enemyApproach: action.approach,
        message: action.approach === "fight" ? "Valisid võitluse. Võid otsuse täringute veeretamise ajal muuta." : "Valisid põgenemise. Võid otsuse täringute veeretamise ajal muuta." };
    }
    case "RESOLVE_CHALLENGE": {
      if (state.phase !== "challenge" || !state.challengeTarget || state.board[state.challengeTarget]?.placeholder || state.dice.length !== 5) return state;
      const target = state.board[state.challengeTarget];
      const success = meetsRequirement(state.dice, target.requirement);
      if (success) {
        const claimed = claimBoardCardForPoints(state.cardLedger, target.id, player.id);
        if (!claimed.ok) return state;
        const replacement = drawToBoard(claimed.ledger, target.id);
        const board = { ...state.board, [target.id]: {
          ...target,
          looted: true,
          underCardId: replacement.ok ? replacement.card.id : undefined
        } };
        const players = state.players.map(p => p.id === player.id
          ? { ...p, points: p.points + (target.placeholder ? 0 : target.points) }
          : p);
        if (!replacement.ok || replacement.ledger.newCards.length === 0) {
          return { ...state, cardLedger: replacement.ok ? replacement.ledger : claimed.ledger, board, players, phase: "finished",
            message: "Uute Kaartide pakk sai tühjaks. Mäng lõppes; loendage kõigi mängijate punktid." };
        }
        return { ...state, cardLedger: replacement.ledger, board, players, phase: "snatch",
          message: target.placeholder
            ? "Ülesanne õnnestus! Maastik on punktikaardiks võetud. Selle punktiväärtus selgub pärast kaardi skannimist. Jätka rabamisega."
            : `Ülesanne õnnestus! Maastik annab ${target.points} punkti. Jätka rabamisega.` };
      }
      const eggsLost = target.evilMark ? 1 : 0;
      let cardLedger = state.cardLedger;
      if (eggsLost) {
        const eggId = (cardLedger.playerCards[player.id] ?? []).find(id => cardLedger.cards[id]?.kind === "owl-egg");
        if (eggId) {
          const discarded = discardPlayerCard(cardLedger, eggId, player.id);
          if (discarded.ok) cardLedger = discarded.ledger;
        }
      }
      const players = state.players.map(p => p.id === player.id
        ? { ...p, position: "home", eggs: Math.max(0, p.eggs - eggsLost), eliminated: p.eggs - eggsLost <= 0 }
        : p);
      return { ...state, cardLedger, players, phase: "snatch",
        message: `Ülesanne ebaõnnestus. Naased koju.${eggsLost ? " Kaotasid ühe öökullimuna." : ""} Jätka rabamisega.` };
    }
    case "RESOLVE_ENEMY": {
      if (state.phase !== "enemy" || !state.pendingCardId || !state.enemyApproach || state.dice.length !== 5) return state;
      const enemy = state.cardLedger.cards[state.pendingCardId];
      if (!enemy || enemy.kind !== "enemy" || !enemy.verified || enemy.placeholder ||
          !enemy.fightRequirement || !enemy.escapeRequirement || enemy.points === undefined) return state;
      const result = resolveEnemyAttempt(state.dice,
        { fightRequirement: enemy.fightRequirement, escapeRequirement: enemy.escapeRequirement },
        state.enemyApproach);
      let cardLedger = state.cardLedger;
      let players = state.players;
      let message = "";
      if (result === "victory") {
        const claimed = claimRevealedCardForPoints(cardLedger, enemy.id, player.id);
        if (!claimed.ok) return state;
        cardLedger = claimed.ledger;
        players = players.map(p => p.id === player.id ? { ...p, points: p.points + enemy.points! } : p);
        message = `${enemy.name ?? "Vaenlane"} alistati. Said ${enemy.points} punkti.`;
      } else if (result === "escaped") {
        const discarded = discardRevealedCard(cardLedger, enemy.id);
        if (!discarded.ok) return state;
        cardLedger = discarded.ledger;
        message = `${enemy.name ?? "Vaenlane"} eest õnnestus põgeneda.`;
      } else {
        const discardedEnemy = discardRevealedCard(cardLedger, enemy.id);
        if (!discardedEnemy.ok) return state;
        cardLedger = discardedEnemy.ledger;
        const eggId = (cardLedger.playerCards[player.id] ?? []).find(id => cardLedger.cards[id]?.kind === "owl-egg");
        if (eggId) {
          const discardedEgg = discardPlayerCard(cardLedger, eggId, player.id);
          if (discardedEgg.ok) cardLedger = discardedEgg.ledger;
        }
        players = players.map(p => p.id === player.id
          ? { ...p, eggs: Math.max(0, p.eggs - 1), eliminated: p.eggs - 1 <= 0 }
          : p);
        message = `Vaenlasega läks halvasti. Kaotasid ühe öökullimuna.`;
      }
      if (cardLedger.newCards.length === 0) {
        return { ...state, cardLedger, players, phase: "finished", pendingCardId: null, enemyApproach: null,
          message: `${message} Uute Kaartide pakk sai tühjaks. Mäng lõppes.` };
      }
      const next = players.findIndex((p, i) => i > state.turnIndex && !p.eliminated);
      const wrapped = next < 0 ? players.findIndex(p => !p.eliminated) : next;
      if (wrapped < 0) return { ...state, cardLedger, players, phase: "finished", pendingCardId: null, enemyApproach: null,
        message: `${message} Kõik mängijad on mängust väljas.` };
      return { ...state, cardLedger, players, turnIndex: wrapped, phase: "travel", dice: [], rerollsLeft: 2,
        challengeTarget: null, pendingCardId: null, enemyApproach: null,
        round: state.round + (wrapped <= state.turnIndex ? 1 : 0),
        message: `${message} ${players[wrapped].name}: sinu käik.` };
    }
    case "PLACE_LANDSCAPE": {
      if (state.phase !== "pending-card" || !state.pendingCardId) return state;
      const card = state.cardLedger.cards[state.pendingCardId];
      if (!card || card.kind !== "landscape" || !card.verified || card.placeholder ||
          !card.name || !card.roads || !card.requirement || card.points === undefined || card.evilMark === undefined ||
          !Number.isInteger(action.quarterTurns) || action.quarterTurns < 0 || action.quarterTurns > 3) return state;
      const isMeeme = card.name.trim().toLocaleLowerCase() === "meeme";
      const landscape: Landscape = {
        id: card.id, cardId: card.id, name: card.name,
        kind: isMeeme ? "meeme" : "landscape",
        position: { x: action.x, y: action.y },
        roads: rotateRoadsClockwise(card.roads, action.quarterTurns),
        requirement: { ...card.requirement }, points: card.points, evilMark: card.evilMark,
        looted: false, placeholder: false, printedText: card.printedText, artAsset: card.artAsset
      };
      const placement = placeLandscape(state.board, landscape, landscape.position!);
      if (!placement.ok) return state;
      const ledger = placeRevealedCardOnBoard(state.cardLedger, card.id, card.id);
      if (!ledger.ok) return state;
      const board = placement.board;
      if (ledger.ledger.newCards.length === 0) {
        return { ...state, board, cardLedger: ledger.ledger, pendingCardId: null, phase: "finished",
          message: "Uute Kaartide paki viimane kaart paigutati mänguväljakule. Mäng lõppes; loendage kõigi mängijate punktid." };
      }
      const next = state.players.findIndex((p, i) => i > state.turnIndex && !p.eliminated);
      const wrapped = next < 0 ? state.players.findIndex(p => !p.eliminated) : next;
      if (wrapped < 0) return { ...state, board, cardLedger: ledger.ledger, pendingCardId: null, phase: "finished", message: "Kõik mängijad on mängust väljas." };
      return { ...state, board, cardLedger: ledger.ledger, pendingCardId: null, enemyApproach: null, turnIndex: wrapped,
        phase: "travel", dice: [], rerollsLeft: 2, challengeTarget: null,
        round: state.round + (wrapped <= state.turnIndex ? 1 : 0),
        message: `${card.name} lisati mänguväljakule. ${state.players[wrapped].name}: sinu käik.` };
    }
    case "END_SNATCH": {
      if (state.phase !== "snatch") return state;
      const draw = revealTopCard(state.cardLedger);
      if (!draw.ok) return { ...state, phase: "finished", message: "Uute Kaartide pakk sai tühjaks. Mäng lõppes; loendage kõigi mängijate punktid." };
      if (draw.card.kind === "owl-egg" || draw.card.kind === "helper") {
        const claimed = claimRevealedCard(draw.ledger, draw.card.id, player.id);
        if (!claimed.ok) return state;
        const players = state.players.map(p => p.id === player.id && draw.card.kind === "owl-egg"
          ? { ...p, eggs: p.eggs + 1, eliminated: p.eliminated }
          : p);
        if (claimed.ledger.newCards.length === 0) {
          return { ...state, cardLedger: claimed.ledger, players, phase: "finished", pendingCardId: null,
            message: "Rabamisel võeti Uute Kaartide paki viimane kaart. Mäng lõppes; loendage kõigi mängijate punktid." };
        }
        const next = players.findIndex((p, i) => i > state.turnIndex && !p.eliminated);
        const wrapped = next < 0 ? players.findIndex(p => !p.eliminated) : next;
        if (wrapped < 0) return { ...state, cardLedger: claimed.ledger, players, phase: "finished", message: "Kõik mängijad on mängust väljas." };
        return { ...state, cardLedger: claimed.ledger, players, turnIndex: wrapped, phase: "travel", dice: [], rerollsLeft: 2,
          challengeTarget: null, pendingCardId: null, enemyApproach: null, round: state.round + (wrapped <= state.turnIndex ? 1 : 0),
          message: draw.card.kind === "owl-egg"
            ? `${player.name} sai rabamisel öökullimuna juurde. ${players[wrapped].name}: sinu käik.`
            : `${player.name} sai rabamisel abilise. ${players[wrapped].name}: sinu käik.` };
      }
      if (draw.card.kind === "enemy" && draw.card.verified && !draw.card.placeholder &&
          draw.card.fightRequirement && draw.card.escapeRequirement && draw.card.points !== undefined) {
        return { ...state, cardLedger: draw.ledger, pendingCardId: draw.card.id, phase: "enemy",
          dice: [], rerollsLeft: 2, enemyApproach: "fight",
          message: `${draw.card.name ?? "Vaenlane"} ilmus! Alusta võitlusest või vali põgenemine.` };
      }
      return { ...state, cardLedger: draw.ledger, pendingCardId: draw.card.id, phase: "pending-card", enemyApproach: null,
        message: draw.ledger.newCards.length === 0
          ? "See oli Uute Kaartide paki viimane kaart. Selle täpne lahendamine vajab kaardi skanni; seejärel lõpeb mäng."
          : draw.card.kind === "enemy"
          ? "Rabamisel tuli vaenlasekaart. Selle võitlus- ja põgenemisnõuded tuleb füüsiliselt kaardilt üle kanda."
          : draw.card.kind === "landscape"
            ? "Rabamisel tuli maastikukaart. Selle teed ja ülesanne tuleb füüsiliselt kaardilt üle kanda."
            : "Rabamisel tuli tundmatu kaart. Kontrolli selle füüsilist tüüpi enne jätkamist." };
    }
    case "RESET": return createGameState(state.players.map(p => p.name), 0,
      Object.values(state.cardLedger.cards).map(({ zone, used, ...card }) => card));
    case "APPLY_CARD_ART": {
      const artById = new Map(action.deck.filter(card => card.artAsset).map(card => [card.id, card.artAsset!]));
      const cards = Object.fromEntries(Object.entries(state.cardLedger.cards).map(([id, card]) => [id, artById.has(id) ? { ...card, artAsset: artById.get(id) } : card]));
      const board = Object.fromEntries(Object.entries(state.board).map(([id, card]) => [id, card.cardId && artById.has(card.cardId) ? { ...card, artAsset: artById.get(card.cardId) } : card]));
      return { ...state, cardLedger: { ...state.cardLedger, cards }, board };
    }
    case "NEW_GAME": return createGameState(action.names, action.startingPlayerIndex, action.deck);
    default: return state;
  }
}