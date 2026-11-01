"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { Inbox, QrCode, ArrowUpRight, Check, Users, LogOut, Printer, Download, Copy, X, ChevronDown, ShieldCheck } from "lucide-react";
import QRCode from "qrcode";
import QRArtwork from "./qr-artwork";
import { emptyInboxArt } from "../lib/brand-assets";
import FeedbackPanel from "./feedback-detail";
import FeedbackRow from "./feedback-row";
import SuccessSheet from "./success-sheet";
import { PLAN_LIMITS, type Feedback, type QRLink,type BranchAccess } from "../lib/domain";
import { TeamSettings } from "./management";
import { api } from "./shared";
import { signOutPath } from "../lib/auth-links";
type Filter="all"|"unread"|"open"|"done";
const FILTERS:[Filter,string][]=[["all","Tümü"],["unread","Okunmamış"],["open","Çözülmemiş"],["done","Çözülen"]];
// Read state is remembered per browser: "unread" means no one here has opened a message that is still new.
function readStore(key:string){try{return new Set<string>(typeof localStorage==="undefined"?[]:JSON.parse(localStorage.getItem(key)||"[]"));}catch{return new Set<string>();}}
// platformPath is passed only to platform admins so the unlisted panel address never ships in other users' bundles.
export default function Admin({displayName,cafe,branches,platformPath}:{displayName:string;cafe:BranchAccess;branches:BranchAccess[];platformPath:string|null}){
 const query="?branchId="+encodeURIComponent(cafe.id);
 const [view,setView]=useState("inbox"),[items,setItems]=useState<Feedback[]>([]),[selected,setSelected]=useState<string|null>(null),[error,setError]=useState(""),[loading,setLoading]=useState(true),[busy,setBusy]=useState(false),[reply,setReply]=useState(""),[links,setLinks]=useState<QRLink[]>([]),[images,setImages]=useState<Record<string,string>>({}),[notice,setNotice]=useState("");
 const active=useRef(true),fetching=useRef(false);
 const inboxRef=useRef<HTMLDivElement>(null);
 const [tableCount,setTableCount]=useState(cafe.tableCount);
 const [filter,setFilter]=useState<Filter>("all");
 const readKey="avlu.read."+cafe.id;
 const [readIds,setReadIds]=useState(()=>readStore(readKey));
 function markRead(id:string){setReadIds(current=>{if(current.has(id))return current;const next=new Set(current).add(id);try{localStorage.setItem(readKey,JSON.stringify([...next].slice(-1000)));}catch{}return next;});}
 const isUnread=(item:Feedback)=>item.status===0&&!readIds.has(item.id);
 function chooseFilter(next:Filter){setFilter(next);inboxRef.current?.scrollTo({top:0});}
 const [resolving,setResolving]=useState<string|null>(null),[completed,setCompleted]=useState(false);
 const closeSuccess=useCallback(()=>setCompleted(false),[]);
 function chooseFeedback(id:string){if(busy)return;setResolving(null);setError("");markRead(id);setSelected(current=>current===id?null:id);}
 function closeFeedback(){if(busy)return;const id=selected;setSelected(null);setResolving(null);setError("");if(id)requestAnimationFrame(()=>document.getElementById("feedback-row-"+id)?.focus({preventScroll:true}));}
 useEffect(()=>{if(!notice)return;const timer=setTimeout(()=>setNotice(""),5000);return()=>clearTimeout(timer);},[notice]);
 const load=useCallback(async()=>{if(fetching.current)return;fetching.current=true;try{const data=await api<{items:Feedback[]}>("/api/admin/feedback"+query);if(active.current){setItems(data.items);setError("");}}catch(e){if(active.current)setError(e instanceof Error?e.message:"Bildirimler alınamadı.");}finally{fetching.current=false;if(active.current)setLoading(false);}},[query]);
 useEffect(()=>{active.current=true;queueMicrotask(()=>void load());const timer=setInterval(()=>{if(document.visibilityState==="visible")void load();},5000);return()=>{active.current=false;clearInterval(timer);};},[load]);
 const chosen=items.find(i=>i.id===selected);
 const loadQR=useCallback(async()=>{try{const data=await api<{items:QRLink[];tableCount?:number}>("/api/admin/qr"+query);setLinks(data.items);if(data.tableCount)setTableCount(data.tableCount);const pairs=await Promise.all(data.items.map(async item=>[item.code,await QRCode.toDataURL(location.origin+"/q/"+item.code,{width:360,margin:3,errorCorrectionLevel:"M",color:{dark:cafe.primaryColor,light:"#ffffff"}})]));setImages(Object.fromEntries(pairs));}catch(e){setError(e instanceof Error?e.message:"QR kodları alınamadı.");}},[query,cafe.primaryColor]);
 useEffect(()=>{if(view==="qr")queueMicrotask(()=>void loadQR());},[view,loadQR]);
 async function generateQR(count=tableCount){setBusy(true);try{await api("/api/admin/qr"+query,{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({tableCount:count})});await loadQR();setNotice("Masa QR kodları hazır.");}catch(e){setError(e instanceof Error?e.message:"QR oluşturulamadı.");}finally{setBusy(false);}}
 async function update(target:number){if(!chosen||busy||target!==chosen.status+1)return;setBusy(true);setError("");const message=target===1?"Ekibimiz konuyla ilgileniyor.":reply.trim()||"Sorun giderildi. Bildirdiğiniz için teşekkürler.";try{await api("/api/admin/feedback"+query,{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:chosen.id,status:target,reply:message})});if(target===2){setResolving(null);setSelected(null);setNotice("");setCompleted(true);}else setNotice("İlgileniliyor olarak işaretlendi.");await load();if(target===2)requestAnimationFrame(()=>document.getElementById("feedback-row-"+chosen.id)?.focus({preventScroll:true}));}catch(e){setError(e instanceof Error?e.message:"Durum güncellenemedi.");await load();}finally{setBusy(false);}}
 async function copyLink(code:string){try{await navigator.clipboard.writeText(location.origin+"/q/"+code);setNotice("Masa bağlantısı kopyalandı.");}catch{setError("Bağlantı kopyalanamadı. Müşteri ekranını açıp adresini kopyalayın.");}}
 function openView(next:string){setView(next);if(next!=="inbox"){setSelected(null);setResolving(null);}}
 const matches:Record<Filter,(item:Feedback)=>boolean>={all:()=>true,unread:isUnread,open:item=>item.status<2,done:item=>item.status===2};
 const sorted=[...items].sort((a,b)=>a.status-b.status||b.createdAt-a.createdAt||a.id.localeCompare(b.id));
 // The open message stays in place even after it stops matching, so reading it does not yank it out of the list.
 const filtered=sorted.filter(item=>matches[filter](item)||item.id===selected);
 const unreadCount=items.filter(isUnread).length;
 const title=view==="inbox"?"Bildirimler":view==="team"?"Ekip ve ayarlar":"Masa QR kodları";
 const navButton=(id:string,label:string,icon:React.ReactNode,badge?:number)=><button type="button" className="console-nav-item" aria-label={label} data-tip={label} aria-current={view===id?"page":undefined} onClick={()=>openView(id)}>{icon}{!!badge&&<span className="console-badge" aria-hidden="true">{badge>99?"99+":badge}</span>}</button>;
 return <div className="console" style={{"--brand":cafe.primaryColor} as React.CSSProperties}>
  <header className="console-bar">
   <div className="console-brand">
    <span className="workspace-avatar" aria-hidden="true">{cafe.logoUrl?<img src={cafe.logoUrl} alt="" width={36} height={36}/>:cafe.name.slice(0,1)}</span>
    <div className="console-brand-copy"><strong>{cafe.name}</strong>{branches.length>1?<label className="console-branch"><span className="sr-only">Şube</span><select value={cafe.id} onChange={e=>location.assign("/isletme?sube="+encodeURIComponent(e.target.value))}>{branches.map(b=><option key={b.id} value={b.id}>{b.name} · {b.branch}</option>)}</select><ChevronDown size={13} aria-hidden="true"/></label>:<span className="console-branch">{cafe.branch}</span>}</div>
   </div>
   <nav className="console-nav" aria-label="Çalışma alanı">
    {navButton("inbox","Bildirimler",<Inbox size={20}/>,unreadCount)}
    {cafe.role!=="staff"&&navButton("qr","Masa QR kodları",<QrCode size={20}/>)}
    {cafe.role!=="staff"&&navButton("team","Ekip ve ayarlar",<Users size={20}/>)}
    <a className="console-nav-item" href={cafe.customerPath} target="_blank" rel="noreferrer" aria-label="Müşteri ekranı" data-tip="Müşteri ekranı"><ArrowUpRight size={20}/></a>
    {platformPath&&<a className="console-nav-item" href={platformPath} aria-label="Platform yönetimi" data-tip="Platform yönetimi"><ShieldCheck size={20}/></a>}
   </nav>
   <div className="console-account">
    <a className="plan-chip" data-plan={cafe.plan} href="/fiyatlar" target="_blank" rel="noreferrer" title={cafe.plan==="premium"?"Premium plan":"Ücretsiz plan · Premium'a geçmek için fiyatlara bakın"}>{cafe.plan==="premium"?"Premium":"Ücretsiz"}</a>
    <span className="account-avatar" title={displayName+" · "+(cafe.role==="owner"?"İşletme sahibi":cafe.role==="manager"?"Şube yöneticisi":"Personel")}>{displayName.charAt(0).toLocaleUpperCase("tr")}</span>
    <a className="topbar-signout" href={signOutPath("/isletme")} target="_top" aria-label="Çıkış yap" data-tip="Çıkış yap"><LogOut size={17}/></a>
   </div>
  </header>
  <main className={"console-main console-"+view}>
   <h1 className="sr-only">{cafe.name} / {title}</h1>
   {notice&&<div className="admin-toast" role="status" aria-live="polite"><Check size={16}/>{notice}<button onClick={()=>setNotice("")} aria-label="Mesajı kapat"><X size={15}/></button></div>}
   {view==="inbox"?<div className={chosen?"inbox-split has-selection":"inbox-split"}>
    <section className="inbox-pane" aria-label="Bildirimler">
     <div className="inbox-filters" role="group" aria-label="Bildirim filtresi">{FILTERS.map(([id,label])=>{const count=id==="all"?items.length:items.filter(matches[id]).length;return <button key={id} type="button" aria-pressed={filter===id} onClick={()=>chooseFilter(id)}>{label}{count>0&&<span>{count}</span>}</button>;})}</div>
     {error&&!chosen&&<div className="error" role="alert">{error}</div>}
     <div className="inbox-grid" ref={inboxRef}><section className="message-list" aria-label="Bildirim listesi">{loading?<div className="empty">Bildirimler yükleniyor…</div>:!filtered.length?<div className="empty"><img className="inbox-empty-art" src={emptyInboxArt} alt="" width={2400} height={1792}/><h3>{items.length?"Bu filtrede bildirim yok.":"Henüz bir bildirim yok."}</h3>{!items.length&&cafe.role!=="staff"&&<button className="secondary" onClick={()=>openView("qr")}>QR kodlarını hazırla</button>}</div>:filtered.map(item=><FeedbackRow key={item.id} item={item} selected={selected===item.id} unread={isUnread(item)} busy={busy} onOpen={()=>chooseFeedback(item.id)}/>)}{items.length>=500&&<p className="small muted list-limit">Son 500 bildirim</p>}{cafe.plan!=="premium"&&!loading&&<p className="small muted list-limit">Ücretsiz plan: son {PLAN_LIMITS.free.historyDays} günün bildirimleri</p>}</section></div>
    </section>
    {chosen?<FeedbackPanel key={chosen.id} item={chosen} busy={busy} resolving={resolving===chosen.id} reply={reply} error={error} onReply={setReply} onStatus={status=>{if(status===2&&resolving!==chosen.id){setReply("Sorun giderildi. Bildirdiğiniz için teşekkürler.");setError("");setResolving(chosen.id);}else void update(status);}} onCancelResolution={()=>setResolving(null)} onClose={closeFeedback}/>
     :<div className="inbox-placeholder" aria-hidden="true"><img src={emptyInboxArt} alt="" width={2400} height={1792}/><p>Okumak için bir bildirim seçin.</p></div>}
   </div>:<div className="admin-content">{error&&<div className="error" role="alert">{error}</div>}{view==="team"?<TeamSettings cafe={cafe} branches={branches}/>:<><div className="page-heading"><div><h2>Masa QR kodları</h2></div>{links.length>0&&<button className="secondary" disabled={links.some(link=>!images[link.code])} onClick={()=>window.print()}><Printer size={16}/>Yazdır</button>}</div><form className="qr-setup" onSubmit={event=>{event.preventDefault();void generateQR(Number(new FormData(event.currentTarget).get("tableCount")));}}><label>Toplam masa sayısı<input name="tableCount" type="number" min={tableCount} max={PLAN_LIMITS[cafe.plan].tables} defaultValue={tableCount} required disabled={busy}/></label><button className="primary" type="submit" disabled={busy}>{busy?"Hazırlanıyor…":"QR kodlarını güncelle"}</button><p>{cafe.plan==="premium"?"En fazla 200 masa.":`Ücretsiz planda en fazla ${PLAN_LIMITS.free.tables} masa; daha fazlası için Premium.`} Mevcut masa kodları değişmez.</p></form>{!links.length?<div className="qr-empty"><QrCode size={42}/><h2>Her masaya bir QR.</h2><button className="primary" onClick={()=>void generateQR()} disabled={busy}>{busy?"Oluşturuluyor…":`${tableCount} masa için QR oluştur`}</button></div>:<div className="qr-grid">{links.map(link=><article className="qr-card" key={link.code}><span className="eyebrow">{cafe.name} · {cafe.branch}</span><h2 className="sr-only">Masa {link.tableNumber}</h2><QRArtwork tableNumber={link.tableNumber} codeImage={images[link.code]}/><div className="qr-actions"><a className="secondary" href={images[link.code]} download={`${cafe.organizationSlug}-${cafe.branchSlug}-masa-${link.tableNumber}.png`} aria-label={`Masa ${link.tableNumber} QR indir`}><Download size={15}/>İndir</a><button className="secondary" onClick={()=>void copyLink(link.code)} aria-label={`Masa ${link.tableNumber} bağlantısını kopyala`}><Copy size={15}/></button><a className="secondary" href={"/q/"+link.code} target="_blank" rel="noreferrer" aria-label={`Masa ${link.tableNumber} müşteri ekranını aç`}><ArrowUpRight size={15}/></a></div></article>)}</div>}</>}</div>}
  </main>
  {completed&&<SuccessSheet onClose={closeSuccess}/>}
 </div>;
}
