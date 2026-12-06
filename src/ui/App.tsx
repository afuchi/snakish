import { useEffect, useMemo, useReducer, useState } from "react";
import { initialState, reducer } from "../engine/game";
import { connectedLandscapeIds } from "../engine/board";
import { landscapePlacementOptions } from "../engine/boardPlacement";
import { DIE_FACES, type DieFace, type Landscape } from "../engine/types";
import { rollDice } from "../engine/dice";
import { countUssisona, resolveStartingPlayerRound } from "../engine/rules";
import { startingEggCount } from "../engine/rules";
import { playerInventory } from "../engine/inventory";
import { scoreTable } from "../engine/scoring";
import { parseGameSave } from "../engine/save";
import CardLibraryPanel from "./CardLibraryPanel";
import type { CardDefinition } from "../data/cardCatalog";
import { parseCardCatalogImport } from "../data/cardCatalogIO";
import { createPlaceholderBaseDeck } from "../engine/session";

const faceLabel: Record<DieFace, string> = { ussisona: "Ussisõna", vibu: "Vibu", nui: "Nui", kilp: "Kilp", varesejalg: "Varesejalg", "muhu-mand": "Muhu Mänd" };
const faceGlyph: Record<DieFace, string> = { ussisona: "ϟ", vibu: "➶", nui: "✣", kilp: "◉", varesejalg: "Y", "muhu-mand": "✳" };
export default function App() {
  const [savedGame] = useState(() => {
    try {
      const saved = localStorage.getItem("snakish-save-v1");
      return saved ? parseGameSave(saved) : null;
    } catch { return null; }
  });
  const [catalog, setCatalog] = useState<CardDefinition[] | null>(() => {
    try {
      const saved = localStorage.getItem("snakish-card-catalog-v1");
      if (!saved) return null;
      return parseCardCatalogImport(saved, createPlaceholderBaseDeck()).cards;
    } catch { return null; }
  });
  const saveCatalog = (cards: CardDefinition[]) => {
    setCatalog(cards);
    dispatch({ type: "APPLY_CARD_ART", deck: cards });
    try { localStorage.setItem("snakish-card-catalog-v1", JSON.stringify(cards)); }
    catch { /* Catalogue remains in memory if browser storage is unavailable. */ }
  };
  const [game, dispatch] = useReducer(reducer, savedGame ?? initialState);
  const [selected, setSelected] = useState<number[]>([]);
  useEffect(() => { if (game.dice.length === 0) setSelected([]); }, [game.dice.length]);
  const [started, setStarted] = useState(savedGame !== null);
  useEffect(() => {
    try {
      if (started) localStorage.setItem("snakish-save-v1", JSON.stringify(game));
      else localStorage.removeItem("snakish-save-v1");
    } catch { /* Storage can be disabled or full; gameplay remains available. */ }
  }, [game, started]);
  const [playerNames, setPlayerNames] = useState(["Mängija 1", "Mängija 2"]);
  const [startingPlayerIndex, setStartingPlayerIndex] = useState<number | null>(null);
  const [startingRolls, setStartingRolls] = useState<DieFace[][]>([]);
  const [startingRollOrder, setStartingRollOrder] = useState<number[]>([]);
  const [startingRollIndex, setStartingRollIndex] = useState(0);
  const [startingWinner, setStartingWinner] = useState<number | null>(null);
  const [showCardLibrary, setShowCardLibrary] = useState(false);
  const [readyPlayerId, setReadyPlayerId] = useState<string | null>(null);
  const player = game.players[game.turnIndex];
  useEffect(() => { setReadyPlayerId(null); }, [player.id]);
  const target = game.challengeTarget ? game.board[game.challengeTarget] : null;
  const pendingCard = game.pendingCardId ? game.cardLedger.cards[game.pendingCardId] : null;
  const pendingLandscape = useMemo<Landscape | null>(() => {
    if (!pendingCard || pendingCard.kind !== "landscape" || !pendingCard.verified || pendingCard.placeholder ||
        !pendingCard.name || !pendingCard.roads || !pendingCard.requirement ||
        pendingCard.points === undefined || pendingCard.evilMark === undefined) return null;
    return {
      id: pendingCard.id, cardId: pendingCard.id, name: pendingCard.name,
      kind: pendingCard.name.trim().toLocaleLowerCase() === "meeme" ? "meeme" : "landscape",
      roads: pendingCard.roads, requirement: pendingCard.requirement, points: pendingCard.points,
      evilMark: pendingCard.evilMark, looted: false, placeholder: false,
      printedText: pendingCard.printedText, artAsset: pendingCard.artAsset
    };
  }, [pendingCard]);
  const pendingPlacementOptions = useMemo(
    () => pendingLandscape ? landscapePlacementOptions(game.board, pendingLandscape) : [],
    [game.board, pendingLandscape]
  );
  const reachable = useMemo(() => connectedLandscapeIds(game.board, player.position).map(id => game.board[id]), [game.board, player.position]);
  const boardCards = useMemo(() => Object.values(game.board), [game.board]);
  const boardBounds = useMemo(() => {
    const xs = boardCards.map(card => card.position?.x ?? 0);
    const ys = boardCards.map(card => card.position?.y ?? 0);
    return {
      minX: Math.min(...xs), minY: Math.min(...ys),
      columns: Math.max(...xs) - Math.min(...xs) + 1,
      rows: Math.max(...ys) - Math.min(...ys) + 1
    };
  }, [boardCards]);
  const rollCounts = Object.fromEntries(DIE_FACES.map(face => [face, game.dice.filter(d => d === face).length]));
  const toggle = (i: number) => setSelected(s => s.includes(i) ? s.filter(x => x !== i) : [...s, i]);
  const startOrder = startingRollOrder.length ? startingRollOrder : playerNames.map((_,index)=>index);
  const activeStarter = startOrder[startingRollIndex];
  const rollForStarter = () => {
    if (activeStarter === undefined) return;
    const next = [...startingRolls];
    next[activeStarter] = rollDice();
    setStartingRolls(next);
    if (startingRollIndex + 1 < startOrder.length) { setStartingRollIndex(index=>index+1); return; }
    const candidates = startOrder;
    const result = resolveStartingPlayerRound(next, candidates);
    if (result.winner !== null) {
      setStartingWinner(result.winner);
      setStartingPlayerIndex(result.winner);
      setStartingRollOrder([]);
    } else {
      setStartingRollOrder(result.tiedIndexes);
      setStartingRollIndex(0);
    }
  };
  if (!started) return <main className="shell">
    <header className="topbar"><div className="brand-mark">Ϟ</div><div><div className="eyebrow">MUINAS-EESTI SEIKLUSMÄNG</div><h1>Mees, kes teadis <em>ussisõnu</em></h1></div><span className="build-tag">PROTOTÜÜP 0.2</span></header>
    <section className="setup-panel">
      <div><span className="eyebrow">UUS MÄNG</span><h2>Seadke mängijad</h2><p>Valige 2–5 mängijat. Igaüks veeretab viis täringut; kõige rohkem ussisõnu veeretanud mängija alustab. Viigi korral kordavad ainult viigis mängijad.</p></div>
      <div className="setup-players">{playerNames.map((name,index)=><label className="setup-player" key={index}><span>MÄNGIJA {index+1}</span><input value={name} maxLength={24} onChange={event=>setPlayerNames(names=>names.map((value,i)=>i===index?event.target.value:value))}/><select aria-label={`Mängija ${index+1} värv`} value={index} disabled><option>{index+1}</option></select></label>)}</div>
      <div className="setup-actions">
        <button onClick={()=>{setPlayerNames(names=>[...names,"Mängija "+(names.length+1)]);setStartingRolls([]);setStartingRollOrder([]);setStartingRollIndex(0);setStartingWinner(null);setStartingPlayerIndex(null)}} disabled={playerNames.length>=5}>+ Lisa mängija</button>
        <button onClick={()=>{setPlayerNames(names=>names.slice(0,-1));setStartingRolls([]);setStartingRollOrder([]);setStartingRollIndex(0);setStartingWinner(null);setStartingPlayerIndex(null)}} disabled={playerNames.length<=2}>− Eemalda viimane</button>
      </div>
      <section className="starter-roll">
        <div><span className="eyebrow">ALUSTAJA SELGITAMINE</span><p>Veeretage kordamööda viis täringut. Kõige rohkem ussisõnu veeretanud mängija alustab. Viigi korral veeretavad ainult viigis mängijad uuesti.</p></div>
        {startingWinner===null ? <>
          <div className="starter-roll-status">{startingRollOrder.length?"Viik! Uus vise: ":"Järgmisena veeretab: "}<strong>{playerNames[activeStarter]??"..."}</strong></div>
          <div className="starter-roll-results">{playerNames.map((name,index)=><div key={index}><span>{name}</span><b>{startingRolls[index]?countUssisona(startingRolls[index])+" ussisõna":"Ootab viset"}</b></div>)}</div>
          <button className="primary full" disabled={playerNames.some(name=>!name.trim())} onClick={rollForStarter}>Veereta {playerNames[activeStarter]??"täringuid"} täringuid</button>
        </> : <div className="starter-roll-winner"><strong>{playerNames[startingWinner]}</strong> alustab! ({countUssisona(startingRolls[startingWinner])} ussisõna)</div>}
      </section>
      <div className="setup-summary"><span>{playerNames.length} mängijat</span><span>{startingEggCount(playerNames.length)} öökullimuna mängija kohta</span><span>80 füüsilist kaarti</span>{catalog&&<span>{catalog.filter(card=>card.verified&&!card.placeholder).length} kontrollitud kaarti laetud</span>}</div>
      <button className="primary full start-game" disabled={startingWinner===null || playerNames.some(name=>!name.trim())} onClick={()=>{dispatch({type:"NEW_GAME",names:playerNames.map(name=>name.trim()),startingPlayerIndex:startingPlayerIndex??0,deck:catalog??undefined});setStarted(true)}}>Alusta uut mängu →</button>
    </section>
  </main>;
  return <main className="shell">
    <header className="topbar"><div className="brand-mark">Ϟ</div><div><div className="eyebrow">MUINAS-EESTI SEIKLUSMÄNG</div><h1>Mees, kes teadis <em>ussisõnu</em></h1></div><span className="build-tag">PROTOTÜÜP 0.2</span></header>
    <section className="status-row"><div><span className="eyebrow">KÄIK</span><strong>{game.round}</strong></div><div><span className="eyebrow">MÄNGIJA</span><strong style={{ color: player.color }}>{player.name}</strong></div><div><span className="eyebrow">FAAS</span><strong>{({travel:"Rändamine",challenge:"Ülesanne",enemy:"Vaenlane",snatch:"Rabamine",meeme:"Meeme","pending-card":"Kaardi kontroll",finished:"Lõppenud"})[game.phase]}</strong></div></section>
    <div className="layout">
      <section className="board-panel"><div className="section-heading"><div><span className="eyebrow">MAASTIK</span><h2>Rännutee</h2></div><span className="subtle">Ajutine kaart · kohandub skannitud kaartidega</span></div>
        <div className="board-viewport">
          <div className="board" style={{gridTemplateColumns:`repeat(${boardBounds.columns}, minmax(135px, 1fr))`,gridTemplateRows:`repeat(${boardBounds.rows}, minmax(115px, 1fr))`}}>
            {boardCards.map(card=><div key={card.id} className={card.id==="home"?"board-center":"board-path"} style={{gridColumn:(card.position?.x??0)-boardBounds.minX+1,gridRow:(card.position?.y??0)-boardBounds.minY+1}}>
              <LandscapeCard card={card} players={game.players}/>
            </div>)}
          </div>
        </div>
        {game.phase === "travel" && <div className="destination-row"><span className="eyebrow">VÕIMALIKUD SIHTKOHAD</span>{reachable.map(card => <button key={card.id} onClick={() => dispatch({type:"MOVE",destination:card.id})}>{card.name} ↗</button>)}</div>}
      </section>
      <aside className="side-panel">
        <section className="paper-card"><span className="eyebrow">MÄNGU LOGI</span><p className="message">{game.message}</p></section>
        {game.phase === "finished" && <section className="paper-card"><span className="eyebrow">MÄNG LÕPPENUD</span><h2>Lõpptulemused</h2><p className="message">Võitja selgub kõigi punktide järgi, ka nende mängijate punktid lähevad arvesse, kes varem välja langesid.</p>{scoreTable(game.players).map((entry,index)=><div className="score-row" key={entry.playerId}><span>{index+1}.</span><strong>{entry.name}</strong><b>{entry.points} ★</b><small>{entry.eliminated?"Väljas":entry.eggsRemaining+" muna"}</small></div>)}</section>}
        <section className="paper-card"><div className="section-heading"><div><span className="eyebrow">TÄRINGUD</span><h2>Viis ruuni</h2></div><span className="subtle">{game.rerollsLeft} kordusviset</span></div>
          <div className="dice-row">{game.dice.length ? game.dice.map((die,i) => <button className={selected.includes(i) ? "die selected" : "die"} key={i} onClick={() => toggle(i)} disabled={(game.phase !== "challenge" && game.phase !== "enemy") || !!target?.placeholder} title={faceLabel[die]} aria-label={`Täring ${i+1}: ${faceLabel[die]}`}><b>{faceGlyph[die]}</b></button>) : Array.from({length:5},(_,i)=><div className="die empty" key={i}>?</div>)}</div>
          {game.phase === "enemy" && pendingCard && <div className="requirement">
            <span className="eyebrow">VAENLASE KAART: {pendingCard.name}</span>
            {pendingCard.artAsset&&<img className="encounter-art" src={pendingCard.artAsset} alt="" loading="lazy"/>}
            {pendingCard.printedText&&<p className="message">{pendingCard.printedText}</p>}
            <div className="enemy-approach"><button className={game.enemyApproach==="fight"?"primary":""} onClick={()=>dispatch({type:"CHOOSE_ENEMY_APPROACH",approach:"fight"})}>Võitle</button><button className={game.enemyApproach==="escape"?"primary":""} onClick={()=>dispatch({type:"CHOOSE_ENEMY_APPROACH",approach:"escape"})}>Põgene</button></div>
            <span className="subtle">Võitluse nõue</span><div>{Object.entries(pendingCard.fightRequirement??{}).map(([face,count])=><span className="req" key={face}>{faceGlyph[face as DieFace]} × {count}</span>)}</div>
            <span className="subtle">Põgenemise nõue</span><div>{Object.entries(pendingCard.escapeRequirement??{}).map(([face,count])=><span className="req" key={face}>{faceGlyph[face as DieFace]} × {count}</span>)}</div>
            <span className="subtle">Punkte: {pendingCard.points??"?"} · Otsust võib veeretamise ajal muuta.</span>
          </div>}
          {(game.phase === "challenge" || game.phase === "enemy") && <>{game.phase === "challenge"&&target?.placeholder&&<p className="catalog-report">See maastikukaart on skannimata. Ülesande lahendamine avaneb pärast selle tegelike sümbolite, punktide ja märgi sisestamist.</p>}<div className="controls"><button className="primary" onClick={() => dispatch({type:"ROLL"})} disabled={!!target?.placeholder || game.dice.length>0 || (game.phase==="enemy"&&!game.enemyApproach)}>Veereta</button><button onClick={() => {dispatch({type:"REROLL",indexes:selected});setSelected([])}} disabled={!!target?.placeholder || !game.dice.length || !selected.length || game.rerollsLeft===0}>Kordusvise valitutele</button><button onClick={() => dispatch({type:game.phase==="enemy"?"RESOLVE_ENEMY":"RESOLVE_CHALLENGE"})} disabled={!!target?.placeholder || !game.dice.length || (game.phase==="enemy"&&!game.enemyApproach)}>{game.phase==="enemy"?"Lahenda vaenlane":"Kontrolli tulemust"}</button></div></>}
          {target && <div className="requirement"><span className="eyebrow">ÜLESANNE: {target.name}</span><div>{Object.entries(target.requirement).map(([face,count])=><span className="req" key={face}>{faceGlyph[face as DieFace]} × {count}</span>)}</div><span className="subtle">Praegune vise: {Object.entries(rollCounts).filter(([,n])=>Number(n)>0).map(([f,n])=>faceLabel[f as DieFace]+" "+n).join(" · ") || "veel veeretamata"}</span></div>}
        </section>
        {game.phase === "pending-card" && <section className="paper-card">
          <span className="eyebrow">RABAMISEL TÕMMATUD KAART</span>
          <h2>{pendingCard?.name || (pendingCard?.kind==="enemy"?"Vaenlane":pendingCard?.kind==="landscape"?"Maastik":pendingCard?.kind==="helper"?"Abiline":pendingCard?.kind==="owl-egg"?"Öökullimuna":"Tundmatu kaart")}</h2>
          {pendingCard?.artAsset&&<img className="encounter-art" src={pendingCard.artAsset} alt="" loading="lazy"/>}
          {pendingCard?.printedText&&<p className="message">{pendingCard.printedText}</p>}
          <p className="subtle">Kaardi ID: {game.pendingCardId}</p>
          {pendingLandscape ? <>
            <p className="message">Vali mänguväljakul tühi koht ja kaardi pöörang nii, et teed ühenduksid.</p>
            <div className="landscape-placement-options">{pendingPlacementOptions.map(option=><button key={`${option.position.x},${option.position.y},${option.quarterTurns}`} onClick={()=>dispatch({type:"PLACE_LANDSCAPE",x:option.position.x,y:option.position.y,quarterTurns:option.quarterTurns})}>
              Koht {option.position.x},{option.position.y} · pööre {option.quarterTurns*90}°
            </button>)}</div>
            {!pendingPlacementOptions.length&&<p className="subtle">Selle kaardi jaoks ei leidu praegu ühendatud vaba kohta.</p>}
          </> : <>
            <p className="message">{pendingCard?.placeholder||!pendingCard?.verified?"See kaart on skannimata või kontrollimata.":"Selle kaarditüübi mängulahendus pole veel põhikäiguga ühendatud."} Mäng peatub, kuni täpne efekt on saadaval.</p>
          </>}
        </section>}
        {game.phase === "meeme" && <section className="paper-card"><span className="eyebrow">MEEME</span><p>Meeme lubab tõsta nupu ükskõik millisele muule mänguvälja kaardile. Sihtkohta jõudes lahenda selle ülesanne, kui maastik pole rüüstatud.</p><div className="meeme-destinations">{Object.values(game.board).filter(card=>card.id!==player.position&&card.kind!=="meeme").map(card=><button key={card.id} onClick={()=>dispatch({type:"MEEME_MOVE",destination:card.id})}>{card.name} ↗</button>)}</div></section>}
        {game.phase === "snatch" && <section className="paper-card"><span className="eyebrow">RABAMINE</span>{player.eliminated?<p>Viimane öökullimuna on kaotatud. Mängija langeb mängust välja ja tema käik lõpeb.</p>:<><p>Võta Uute Kaartide paki pealmine kaart. Öökullimuna ja abiline lähevad sinu kätte; vaenlane või maastik vajab oma kaardi täpseid andmeid.</p></>}<button className="primary full" onClick={() => dispatch({type:"END_SNATCH"})}>{player.eliminated?"Lõpeta käik →":"Võta rabamise kaart →"}</button></section>}
        <section className="paper-card"><span className="eyebrow">MÄNGIJAD</span>{game.players.map(p=><div className={`player-row ${p.id===player.id?"is-active":""} ${p.eliminated?"is-eliminated":""}`} key={p.id}><i className="wood-pawn" style={{background:p.color}} aria-label={`${p.name} mängunupp`} title={p.name}><span/></i><strong>{p.name}</strong><span className="egg-count"><img className="owl-egg-token" src="https://cf.geekdo-images.com/vYrSaLjKmkewydVHSZ30tA__imagepage/img/PMCioiNrtSDubl003jAPp5MPrtw=/fit-in/900x600/filters:no_upscale():strip_icc()/pic851117.jpg" alt="Öökullimuna" title="Öökullimuna" loading="lazy"/> {p.eggs}</span><span>★ {p.points}</span><span title="Punktikaardid">▤ {game.cardLedger.pointsCards[p.id]?.length??0}</span>{p.eliminated && <small>Väljas</small>}</div>)}</section>
        <section className="paper-card"><span className="eyebrow">PUNKTITABEL</span>{scoreTable(game.players).map((entry,index)=><div className="score-row" key={entry.playerId}><span>{index+1}.</span><strong>{entry.name}</strong><b>{entry.points} ★</b><small>{entry.eliminated?"Väljas":entry.eggsRemaining+" muna"}</small></div>)}</section>
        <section className="paper-card"><span className="eyebrow">AKTIIVSE MÄNGIJA KAARDID</span><div className="inventory-list">{playerInventory(game.cardLedger,player.id).map(card=><div className="inventory-card" key={card.cardId}><strong>{card.kind==="owl-egg"?"Öökullimuna":card.kind==="helper"?"Abiline":card.kind==="enemy"?"Vaenlane":card.kind}</strong><small>{card.cardId}</small><span>{card.placeholder?"Skannimata":card.used?"Kasutatud":card.kind==="helper"&&card.replacementFace?faceLabel[card.replacementFace]:"Kasutamata"}</span>{card.kind==="helper"&&card.replacementFace&&<button className="helper-use" disabled={card.placeholder||!card.verified||card.used||game.dice.length!==5||(game.phase!=="challenge"&&game.phase!=="enemy")||selected.length!==1} onClick={()=>{dispatch({type:"USE_HELPER",helperCardId:card.cardId,dieIndex:selected[0]});setSelected([])}}>Asenda valitud täring</button>}</div>)}</div>{!playerInventory(game.cardLedger,player.id).length&&<p className="subtle">Sellel mängijal pole hetkel kaarte käes.</p>}</section>
        <section className="paper-card"><span className="eyebrow">KAARDIPAKID</span><div className="deck-counts"><div><strong>{game.cardLedger.newCards.length}</strong><span>Uued kaardid</span></div><div><strong>{game.cardLedger.usedCards.length}</strong><span>Kasutatud</span></div><div><strong>{Object.keys(game.cardLedger.boardCards).length}</strong><span>Laual</span></div></div><p className="subtle deck-note">Avakaardid ja mängijate munad on füüsiliste kaartidena eraldi jälgitud. Kaartide efektid on seni kontrollimata.</p><button className="full" onClick={()=>setShowCardLibrary(true)}>Ava kogu kaardikogu →</button></section>
      </aside>
    </div>
    {readyPlayerId !== player.id && <div className="turn-handoff" role="dialog" aria-modal="true" aria-label={`Mängija ${player.name} käigu algus`}><div className="turn-handoff-card"><span className="eyebrow">MÄNGIJA VAHETUS</span><i className="turn-handoff-pawn" style={{background:player.color}}/><h2>{player.name}</h2><p>Anna mängukoht järgmisele mängijale. Kui oled valmis, jätka oma käiguga.</p><button className="primary full" onClick={()=>setReadyPlayerId(player.id)}>Alusta {player.name} käiku →</button></div></div>}
    {showCardLibrary && <CardLibraryPanel ledger={game.cardLedger} onClose={()=>setShowCardLibrary(false)} onCatalogImported={saveCatalog}/>}
    <footer><span>Automaatne salvestus selles brauseris · Algne mängureegel on aluseks. Kaardid ja osa erireegleid on veel kontrollimata.</span><button onClick={() => {if(confirm("Alustada uut proovimängu?")) {dispatch({type:"RESET"});setStarted(false);setSelected([])}}}>Uus mäng</button></footer>
  </main>;
}
function LandscapeCard({card,players}:{card:any;players:any[]}) {
  const roads = (["n","e","s","w"] as const).filter(direction => card.roads?.[direction]);
  return <div className={`landscape ${card.kind} ${card.looted?"looted":""} ${card.evilMark?"evil-mark":""}`}>
    {card.artAsset&&<img className="landscape-art" src={card.artAsset} alt="" loading="lazy"/>}
    <div className="landscape-scene" aria-hidden="true">
      <span className="scene-sun"/>
      <span className="scene-hill scene-hill-back"/>
      <span className="scene-hill scene-hill-front"/>
      <span className="scene-tree scene-tree-one"/>
      <span className="scene-tree scene-tree-two"/>
    </div>
    <div className="road-map" aria-hidden="true">{roads.map(direction=><i key={direction} className={`road road-${direction}`}/>)}</div>
    <span className="land-kind">{card.kind==="home"?"KODU":card.kind==="meeme"?"MEEME":card.kind==="landscape"?"MAASTIK":card.kind.toUpperCase()}</span>
    <strong>{card.name}</strong>
    {card.printedText&&<small className="landscape-copy">{card.printedText}</small>}
    <div className="land-bottom"><span>{card.points ? "★".repeat(card.points) : "✧"}</span><span>{roads.map(direction=>({n:"N",e:"E",s:"S",w:"W"}[direction])).join(" · ")}</span></div>
    <div className="pawn-stack">{players.filter(p=>p.position===card.id).map(p=><i key={p.id} className="wood-pawn" style={{background:p.color}} title={p.name}/>)}</div>
    {card.cardId&&<small className="placeholder">{card.cardId}{card.underCardId?" · uus kaart all":""}</small>}
  </div>;
}