"use client";
import { useRef, useState } from "react";
import { ArrowRight, Check, LoaderCircle, LockKeyhole, MessageCircle, Wind, Coffee, Sparkles, HandHeart } from "lucide-react";
import { CATEGORIES,type CafeContext } from "../lib/domain";
import { api, ApiError, CustomerShell } from "./shared";
const icons=[MessageCircle,HandHeart,Coffee,Sparkles,Wind];
export default function Customer({initialCafe,initialQr=null,initialTable=null}:{initialCafe:CafeContext;initialQr?:string|null;initialTable?:number|null}){
 const [category,setCategory]=useState("Genel"),[message,setMessage]=useState(""),[share,setShare]=useState(false),[table]=useState<number|null>(initialTable),[qr]=useState<string|null>(initialQr),[ready]=useState(true),[invalid]=useState(false),[error,setError]=useState(""),[conflictToken,setConflictToken]=useState(""),[busy,setBusy]=useState(false);
 const lock=useRef(false),pendingKey="avlu.pending."+initialCafe.id;

 function startNew(){
  if(conflictToken)sessionStorage.setItem("avlu.last-token",conflictToken);
  sessionStorage.setItem(pendingKey,Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join(""));
  setConflictToken("");setError("");
 }

 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(lock.current||!ready||!message.trim())return;lock.current=true;setBusy(true);setError("");setConflictToken("");
  const fields=new FormData(e.currentTarget);let token=sessionStorage.getItem(pendingKey);if(!token){token=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");sessionStorage.setItem(pendingKey,token);}
  try{
   await api("/api/feedback",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({category,message,shareTable:share,qrCode:qr,branchId:initialCafe.id,token,website:fields.get("website")})});
   sessionStorage.removeItem(pendingKey);sessionStorage.setItem("avlu.last-token",token);location.assign("/takip#"+token);
  }catch(e){if(e instanceof ApiError&&e.status===409)setConflictToken(token);setError(e instanceof Error?e.message:"Gönderilemedi. Tekrar deneyin.");setBusy(false);lock.current=false;}
 }
 return <CustomerShell cafe={initialCafe}><section className="customer-card"><h2>Sizi dinliyoruz.</h2><form onSubmit={submit}><fieldset disabled={busy||invalid}><legend>Konu <span>İsteğe bağlı</span></legend><div className="category-options">{CATEGORIES.map((name,i)=>{const Icon=icons[i];return <label className={category===name?"category selected":"category"} key={name}><input type="radio" name="category" value={name} checked={category===name} onChange={()=>setCategory(name)}/><Icon size={15}/>{name}{category===name&&<Check size={12}/>}</label>;})}</div><label className="sr-only" htmlFor="message">Mesajınız</label><textarea id="message" value={message} onChange={e=>setMessage(e.target.value)} maxLength={500} required rows={4} placeholder="Paylaşmak istediğinizi yazın…"/><div className="counter">{message.length} / 500</div><div className="honeypot" aria-hidden="true"><label>Web sitesi<input name="website" autoComplete="off" tabIndex={-1}/></label></div>{table!==null&&<div className="table-choice"><label><input type="checkbox" checked={share} onChange={e=>setShare(e.target.checked)}/><span>Masa {table} bilgisini paylaş</span></label></div>}<details className="privacy-details"><summary><LockKeyhole size={14}/>Yalnızca işletme ekibi görür.</summary><p>İsim ve iletişim bilgisi istemiyoruz. {table!==null?"Masa ve mesaj ayrıntıları":"Mesaj ayrıntıları"} kim olduğunuzu belli edebilir.</p></details><button className="primary full" disabled={busy||!ready||!message.trim()} type="submit">{busy?<><LoaderCircle className="spin" size={17}/>İletiliyor…</>:<>Ekibe ilet <ArrowRight size={17}/></>}</button></fieldset>{error&&<p className="error" role="alert">{error}</p>}{conflictToken&&<div className="conflict-actions"><a className="secondary" href={"/takip#"+conflictToken} onClick={()=>{sessionStorage.removeItem(pendingKey);sessionStorage.setItem("avlu.last-token",conflictToken);}}>Mevcut bildirimi takip et</a><button type="button" className="secondary" onClick={startNew}>Yeni bildirim başlat</button></div>}</form></section></CustomerShell>;
}
