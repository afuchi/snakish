import { useMemo, useState } from "react";
import type { ChangeEvent } from "react";
import type { CardLedger, CardInstance } from "../engine/cardLedger";
import { createPlaceholderBaseDeck } from "../engine/session";
import { createCardCatalogTemplate, parseCardCatalogImport, serializeCardCatalog } from "../data/cardCatalogIO";
import type { CardDefinition } from "../data/cardCatalog";
import { SCANNED_CARD_IMAGES } from "../data/scanManifest";

const kindLabel: Record<string,string> = {
  home: "Kodu", landscape: "Maastik", "owl-egg": "Öökullimuna",
  enemy: "Vaenlane", helper: "Abiline"
};
const zoneLabel = (card:CardInstance) => {
  if(card.zone.kind==="new-cards") return "Uued kaardid";
  if(card.zone.kind==="used-cards") return "Kasutatud kaardid";
  if(card.zone.kind==="removed") return "Eemaldatud";
  if(card.zone.kind==="board") return "Laual";
  if(card.zone.kind==="points") return "Punktikaardid";
  if(card.zone.kind==="revealed") return "Avatud kaart";
  if(card.zone.kind==="player") return "Mängija käes";
  return "Tundmatu asukoht";
};

export default function CardLibraryPanel({ledger,onClose,onCatalogImported}:{ledger:CardLedger;onClose:()=>void;onCatalogImported:(cards:CardDefinition[])=>void}) {
  const [query,setQuery] = useState("");
  const [view,setView] = useState<"cards"|"scans">("cards");
  const [preview,setPreview] = useState<string|null>(null);
  const [selectedCardId,setSelectedCardId] = useState("");
  const [assignments,setAssignments] = useState<Record<string,string>>({});
  const [kind,setKind] = useState("all");
  const [zone,setZone] = useState("all");
  const [importReport,setImportReport] = useState<{valid:boolean;message:string;errors:string[]}|null>(null);
  const cards = useMemo(() => Object.values(ledger.cards)
    .filter(card => kind==="all" || card.kind===kind)
    .filter(card => zone==="all" || zoneLabel(card)===zone)
    .filter(card => (card.id+" "+kindLabel[card.kind]+" "+(card.name??"")+" "+(card.printedText??"")).toLowerCase().includes(query.toLowerCase()))
    .sort((a,b)=>a.id.localeCompare(b.id,undefined,{numeric:true})),[ledger,kind,zone,query]);
  const counts = Object.keys(kindLabel).map(key=>({key,count:Object.values(ledger.cards).filter(card=>card.kind===key).length}));
  const baseDeck = useMemo(()=>createPlaceholderBaseDeck(),[]);
  const assignedCount = Object.keys(assignments).length;

  const importCatalog = async (event:ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if(!file) return;
    try {
      const result = parseCardCatalogImport(await file.text(),baseDeck);
      if(result.cards) {
        const ready = result.cards.filter(card=>card.verified && !card.placeholder).length;
        onCatalogImported(result.cards);
        setImportReport({valid:true,message:`Salvestatud uute mängude jaoks: ${result.cards.length} kaarti, ${ready} kontrollitud.`,errors:[]});
      } else {
        setImportReport({valid:false,message:"Faili ei saa kasutada. Paranda allolevad vead ja impordi uuesti.",errors:result.errors});
      }
    } catch {
      setImportReport({valid:false,message:"Faili lugemine ebaõnnestus.",errors:["Vali korrektne JSON-fail."]});
    }
    event.target.value="";
  };

  const assignPreview = () => {
    if(!preview || !selectedCardId) return;
    setAssignments(current=>({...current,[selectedCardId]:preview}));
  };
  const exportMappedCatalog = () => {
    const catalog = createCardCatalogTemplate(baseDeck).map(card=>({
      ...card,
      ...(assignments[card.id]?{artAsset:`${import.meta.env.BASE_URL}cards/${assignments[card.id]}`}:{})
    }));
    const blob = new Blob([serializeCardCatalog(catalog)],{type:"application/json"});
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href=url;
    anchor.download="snakish-card-catalog-scans.json";
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return <div className="card-library-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget)onClose()}}>
    <section className="card-library" role="dialog" aria-modal="true" aria-label="Kaardikogu">
      <header className="card-library-header"><div><span className="eyebrow">MÄNGU KOMPONENDID</span><h2>Kaardikogu</h2><p>Füüsiliste kaartide register. Täidetud ja kontrollitud kataloog salvestatakse selles brauseris ning rakendub järgmisele uuele mängule.</p></div><button onClick={onClose} aria-label="Sulge kaardikogu">✕</button></header>
      <div className="catalog-tools"><a className="catalog-template-link" href={`${import.meta.env.BASE_URL}card-catalog-template.json`} download>Laadi alla 80 kaardi transkriptsiooni JSON-mall ↓</a><label className="catalog-import-button">Kontrolli täidetud JSON-malli<input type="file" accept=".json,application/json" onChange={importCatalog}/></label></div>
      {importReport&&<div className={importReport.valid?"catalog-report valid":"catalog-report invalid"}><strong>{importReport.message}</strong>{importReport.errors.length>0&&<ul>{importReport.errors.map((error,index)=><li key={index}>{error}</li>)}</ul>}<small>Kontroll ei muuda käimasoleva mängu kaarte. See kontrollib ainult failis olevat transkriptsiooni.</small></div>}
      <nav className="library-tabs" aria-label="Kaardikogu vaade"><button className={view==="cards"?"primary":""} onClick={()=>setView("cards")}>Kaardiregister ({Object.keys(ledger.cards).length})</button><button className={view==="scans"?"primary":""} onClick={()=>setView("scans")}>Skannitud fotod ({SCANNED_CARD_IMAGES.length})</button></nav>
      {view==="cards"&&<div className="card-library-stats"><div><b>{Object.keys(ledger.cards).length}</b><span>Kokku</span></div>{counts.map(item=><div key={item.key}><b>{item.count}</b><span>{kindLabel[item.key]}</span></div>)}</div>}
      {view==="cards"&&<div className="card-library-filters"><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Otsi ID, nime või teksti järgi…"/><select value={kind} onChange={event=>setKind(event.target.value)}><option value="all">Kõik tüübid</option>{Object.entries(kindLabel).map(([key,label])=><option key={key} value={key}>{label}</option>)}</select><select value={zone} onChange={event=>setZone(event.target.value)}><option value="all">Kõik asukohad</option>{["Uued kaardid","Kasutatud kaardid","Laual","Mängija käes","Punktikaardid","Avatud kaart","Eemaldatud"].map(label=><option key={label}>{label}</option>)}</select></div>}
      {view==="cards"&&<div className="card-library-grid">{cards.map(card=><article className="library-card" key={card.id}><div className="library-card-art">{card.artAsset?<img src={card.artAsset} alt="" loading="lazy"/>:<span>{card.kind==="owl-egg"?"🥚":card.kind==="enemy"?"⚔":card.kind==="helper"?"✧":card.kind==="home"?"⌂":"◇"}</span>}<small>{kindLabel[card.kind]??card.kind}</small></div><div className="library-card-info"><strong>{card.name||card.id}</strong><span>{zoneLabel(card)}</span>{card.printedText&&<small className="library-card-copy">{card.printedText}</small>}<small>{card.placeholder?"Skannimata · kohatäide":card.used?"Kasutatud":card.verified?"Kontrollitud": "Transkriptsioon"}</small></div></article>)}</div>}
      {view==="cards"&&!cards.length&&<p className="card-library-empty">Ühtegi vastet ei leitud.</p>}
      {view==="scans"&&<><div className="scan-tools"><div><strong>{assignedCount} / {SCANNED_CARD_IMAGES.length}</strong><span>fotot seotud kaardikirjetega</span><small>Seo fotod füüsilise kaardi ID-ga. Ühtegi kaardiefekti ega reeglit ei märgita selle põhjal kontrollituks.</small></div><button className="primary" onClick={exportMappedCatalog}>Laadi seotud kaartide JSON ↓</button></div><p className="scan-gallery-note">Ava foto, vali sellele vastav kaardikirje ja seo need. Fotod jäävad muutmata; sama kaardi jaoks saab seost hiljem asendada.</p><div className="scan-gallery">{SCANNED_CARD_IMAGES.map((name,index)=><button className={Object.values(assignments).includes(name)?"scan-thumb is-assigned":"scan-thumb"} key={name} onClick={()=>setPreview(name)}><img src={`${import.meta.env.BASE_URL}cards/${name}`} alt={`Skann ${index+1}`} loading="lazy"/><span>{String(index+1).padStart(2,"0")} · {name.replace(/^IMG_/,"").replace(/\.jpg$/i,"")}</span>{Object.entries(assignments).filter(([,image])=>image===name).map(([id])=><small key={id}>Seotud: {id}</small>)}</button>)}</div></>}
      {preview&&<div className="scan-preview" role="dialog" aria-modal="true" aria-label="Kaardi skanni eelvaade" onMouseDown={event=>{if(event.target===event.currentTarget)setPreview(null)}}><button className="scan-preview-close" onClick={()=>setPreview(null)}>Sulge ✕</button><img src={`${import.meta.env.BASE_URL}cards/${preview}`} alt={preview}/><strong>{preview}</strong><label className="scan-assign-label">Seo füüsilise kaardi kirjega<select value={selectedCardId} onChange={event=>setSelectedCardId(event.target.value)}><option value="">Vali kaardi ID…</option>{baseDeck.map(card=><option key={card.id} value={card.id}>{card.id} · {kindLabel[card.kind]}</option>)}</select></label><div className="scan-assign-actions"><button className="primary" disabled={!selectedCardId} onClick={assignPreview}>Seo valitud kaardiga</button><button onClick={()=>{setAssignments(current=>{const next={...current};if(selectedCardId)delete next[selectedCardId];return next})}} disabled={!selectedCardId||!assignments[selectedCardId]}>Eemalda seos</button></div><small>Seos salvestub allalaaditavasse JSON-malli, mitte automaatselt mängureeglitesse.</small></div>}
      <footer className="card-library-footer"><span>Kaardi efektid pole kohatäite põhjal aktiivsed.</span><button className="primary" onClick={onClose}>Tagasi mängu</button></footer>
    </section>
  </div>;
}
