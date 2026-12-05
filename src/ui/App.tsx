import { useMemo, useReducer, useState } from "react";
import { initialState, reducer } from "../engine/game";
import { DIE_FACES, type DieFace } from "../engine/types";

const faceLabel: Record<DieFace, string> = { ussisona: "Ussisõna", vibu: "Vibu", nui: "Nui", kilp: "Kilp", varesejalg: "Varesejalg", "muhu-mand": "Muhu Mänd" };
const faceGlyph: Record<DieFace, string> = { ussisona: "ϟ", vibu: "➶", nui: "✣", kilp: "◉", varesejalg: "Y", "muhu-mand": "✳" };
export default function App() {
  const [game, dispatch] = useReducer(reducer, initialState);
  const [selected, setSelected] = useState<number[]>([]);
  const player = game.players[game.turnIndex];
  const target = game.challengeTarget ? game.board[game.challengeTarget] : null;
  const reachable = useMemo(() => Object.values(game.board).filter(card => {
    const from = game.board[player.position];
    if (!from) return false;
    const positions: Record<string, [number, number]> = { home:[0,0], north:[0,-1], east:[1,0], south:[0,1], west:[-1,0] };
    const roads: Record<string, [keyof typeof from.roads, keyof typeof from.roads]> = {
      "0,-1":["n","s"], "1,0":["e","w"], "0,1":["s","n"], "-1,0":["w","e"]
    };
    const a=positions[player.position], b=positions[card.id];
    if (!a || !b) return false;
    const pair=roads[`${b[0]-a[0]},${b[1]-a[1]}`];
    return !!pair && from.roads[pair[0]] && card.roads[pair[1]];
  }), [game.board, player.position]);
  const rollCounts = Object.fromEntries(DIE_FACES.map(face => [face, game.dice.filter(d => d === face).length]));
  const toggle = (i: number) => setSelected(s => s.includes(i) ? s.filter(x => x !== i) : [...s, i]);
  return <main className="shell">
    <header className="topbar"><div className="brand-mark">Ϟ</div><div><div className="eyebrow">MUINAS-EESTI SEIKLUSMÄNG</div><h1>Mees, kes teadis <em>ussisonaisõnu</em></h1></div><span className="build-tag">PROTOTÜÜP 0.1</span></header>
    <section className="status-row"><div><span className="eyebrow">KÄIK</span><strong>{game.round}</strong></div><div><span className="eyebrow">MÄNGIJA</span><strong style={{ color: player.color }}>{player.name}</strong></div><div><span className="eyebrow">FAAS</span><strong>{({travel:"Rändamine",challenge:"Ülesanne",snatch:"Rabamine",finished:"Lõppenud"})[game.phase]}</strong></div></section>
    <div className="layout">
      <section className="board-panel"><div className="section-heading"><div><span className="eyebrow">MAASTIK</span><h2>Rännutee</h2></div><span className="subtle">Ajutine kaart · kohandub skannitud kaartidega</span></div>
        <div className="board">
          <div className="board-path north"><LandscapeCard card={game.board.north} players={game.players}/></div>
          <div className="board-path west"><LandscapeCard card={game.board.west} players={game.players}/></div>
          <div className="board-center"><LandscapeCard card={game.board.home} players={game.players}/></div>
          <div className="board-path east"><LandscapeCard card={game.board.east} players={game.players}/></div>
          <div className="board-path south"><LandscapeCard card={game.board.south} players={game.players}/></div>
        </div>
        {game.phase === "travel" && <div className="destination-row"><span className="eyebrow">VÕIMALIKUD SIHTKOHAD</span>{reachable.map(card => <button key={card.id} onClick={() => dispatch({type:"MOVE",destination:card.id})}>{card.name} ↗</button>)}</div>}
      </section>
      <aside className="side-panel">
        <section className="paper-card"><span className="eyebrow">MÄNGU LOGI</span><p className="message">{game.message}</p></section>
        <section className="paper-card"><div className="section-heading"><div><span className="eyebrow">TÄRINGUD</span><h2>Viis ruuni</h2></div><span className="subtle">{game.rerollsLeft} kordusviset</span></div>
          <div className="dice-row">{game.dice.length ? game.dice.map((die,i) => <button className={selected.includes(i) ? "die selected" : "die"} key={i} onClick={() => toggle(i)} disabled={game.phase !== "challenge"} title={faceLabel[die]}><b>{faceGlyph[die]}</b><small>{faceLabel[die]}</small></button>) : Array.from({length:5},(_,i)=><div className="die empty" key={i}>?</div>)}</div>
          {game.phase === "challenge" && <div className="controls"><button className="primary" onClick={() => dispatch({type:"ROLL"})} disabled={game.dice.length>0}>Veereta</button><button onClick={() => {dispatch({type:"REROLL",indexes:selected});setSelected([])}} disabled={!game.dice.length || !selected.length || game.rerollsLeft===0}>Kordusvise valitutele</button><button onClick={() => dispatch({type:"RESOLVE_CHALLENGE"})} disabled={!game.dice.length}>Kontrolli tulemust</button></div>}
          {target && <div className="requirement"><span className="eyebrow">ÜLESANNE: {target.name}</span><div>{Object.entries(target.requirement).map(([face,count])=><span className="req" key={face}>{faceGlyph[face as DieFace]} × {count}</span>)}</div><span className="subtle">Praegune vise: {Object.entries(rollCounts).filter(([,n])=>Number(n)>0).map(([f,n])=>faceLabel[f as DieFace]+" "+n).join(" · ") || "veel veeretamata"}</span></div>}
        </section>
        {game.phase === "snatch" && <section className="paper-card"><span className="eyebrow">RABAMINE</span><p>Kaardipaki ja kaartide täpsed efektid lisatakse pärast füüsilise paki transkribeerimist.</p><button className="primary full" onClick={() => dispatch({type:"END_SNATCH"})}>Lõpeta käik →</button></section>}
        <section className="paper-card"><span className="eyebrow">MÄNGIJAD</span>{game.players.map(p=><div className="player-row" key={p.id}><i style={{background:p.color}}/><strong>{p.name}</strong><span>🥚 {p.eggs}</span><span>★ {p.points}</span>{p.eliminated && <small>Väljas</small>}</div>)}</section>
      </aside>
    </div>
    <footer><span>Algne mängureegel on aluseks. Kaardid ja osa erireegleid on veel kontrollimata.</span><button onClick={() => {if(confirm("Alustada uut proovimängu?")) dispatch({type:"RESET"})}}>Alusta uuesti</button></footer>
  </main>;
}
function LandscapeCard({card,players}:{card:any;players:any[]}) {
  return <div className={`landscape ${card.kind} ${card.looted?"looted":""}`}><span className="land-kind">{card.kind==="home"?"KODU":card.kind==="meeme"?"MEEME":card.kind.toUpperCase()}</span><strong>{card.name}</strong><div className="land-bottom"><span>{card.points ? "★".repeat(card.points) : "✧"}</span><span>{Object.keys(card.roads).filter(k=>card.roads[k as keyof typeof card.roads]).join(" · ")}</span></div><div className="pawn-stack">{players.filter(p=>p.position===card.id).map(p=><i key={p.id} style={{background:p.color}} title={p.name}/>)}</div>{card.placeholder&&<small className="placeholder">PLACEHOLDER</small>}</div>;
}