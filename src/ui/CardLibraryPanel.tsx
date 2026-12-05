import { useMemo, useState } from "react";
import type { CardLedger, CardInstance } from "../engine/cardLedger";

const kindLabel: Record<string,string> = {
  home: "Kodu", landscape: "Maastik", "owl-egg": "Öökullimuna",
  enemy: "Vaenlane", helper: "Abiline"
};
const zoneLabel = (card:CardInstance) => {
  if(card.zone.kind==="new-cards") return "Uued kaardid";
  if(card.zone.kind==="used-cards") return "Kasutatud kaardid";
  if(card.zone.kind==="removed") return "Eemaldatud";
  if(card.zone.kind==="board") return "Laual";
  return "Mängija käes";
};

export default function CardLibraryPanel({ledger,onClose}:{ledger:CardLedger;onClose:()=>void}) {
  const [query,setQuery] = useState("");
  const [kind,setKind] = useState("all");
  const [zone,setZone] = useState("all");
  const cards = useMemo(() => Object.values(ledger.cards)
    .filter(card => kind==="all" || card.kind===kind)
    .filter(card => zone==="all" || zoneLabel(card)===zone)
    .filter(card => (card.id+" "+kindLabel[card.kind]).toLowerCase().includes(query.toLowerCase()))
    .sort((a,b)=>a.id.localeCompare(b.id,undefined,{numeric:true})),[ledger,kind,zone,query]);
  const counts = Object.keys(kindLabel).map(key=>({key,count:Object.values(ledger.cards).filter(card=>card.kind===key).length}));
  return <div className="card-library-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)onClose()}}>
    <section className="card-library" role="dialog" aria-modal="true" aria-label="Kaardikogu">
      <header className="card-library-header"><div><span className="eyebrow">MÄNGU KOMPONENDID</span><h2>Kaardikogu</h2><p>Ajutised kaardikirjed. Skannitud pildid ja täpsed tekstid lisame hiljem.</p></div><button onClick={onClose} aria-label="Sulge kaardikogu">✕</button></header>
      <a className="catalog-template-link" href="/card-catalog-template.json" download>Laadi alla 80 kaardi transkriptsiooni JSON-mall ↓</a>
      <div className="card-library-stats"><div><b>{Object.keys(ledger.cards).length}</b><span>Kokku</span></div>{counts.map(item=><div key={item.key}><b>{item.count}</b><span>{kindLabel[item.key]}</span></div>)}</div>
      <div className="card-library-filters"><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Otsi kaardi ID või tüübi järgi…"/><select value={kind} onChange={event=>setKind(event.target.value)}><option value="all">Kõik tüübid</option>{Object.entries(kindLabel).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select><select value={zone} onChange={event=>setZone(event.target.value)}><option value="all">Kõik asukohad</option>{["Uued kaardid","Kasutatud kaardid","Laual","Mängija käes","Eemaldatud"].map(label=><option key={label}>{label}</option>)}</select></div>
      <div className="card-library-grid">{cards.map(card=><article className="library-card" key={card.id}><div className="library-card-art"><span>{card.kind==="owl-egg"?"🥚":card.kind==="enemy"?"⚔":card.kind==="helper"?"✧":card.kind==="home"?"⌂":"◇"}</span><small>{kindLabel[card.kind]??card.kind}</small></div><div className="library-card-info"><strong>{card.id}</strong><span>{zoneLabel(card)}</span><small>{card.placeholder?"Skannimata · kohatäide":card.used?"Kasutatud":"Transkribeeritud"}</small></div></article>)}</div>
      {!cards.length&&<p className="card-library-empty">Ühtegi vastet ei leitud.</p>}
      <footer className="card-library-footer"><span>Kaardi efektid pole kohatäite põhjal aktiivsed.</span><button className="primary" onClick={onClose}>Tagasi mängu</button></footer>
    </section>
  </div>;
}
