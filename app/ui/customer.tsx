"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowRight, Check, LoaderCircle, LockKeyhole, MessageCircle, Wind, Coffee, Sparkles, HandHeart } from "lucide-react";
import { CATEGORIES } from "../lib/domain";
import { api, CustomerShell } from "./shared";
const icons=[MessageCircle,HandHeart,Coffee,Sparkles,Wind];
export default function Customer(){
 const [category,setCategory]=useState("Genel"),[message,setMessage]=useState(""),[share,setShare]=useState(false),[table,setTable]=useState<number|null>(null),[qr,setQR]=useState<string|null>(null),[ready,setReady]=useState(false),[invalid,setInvalid]=useState(false),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const lock=useRef(false);
 useEffect(()=>{let alive=true;const code=new URLSearchParams(location.search).get("qr");setQR(code);api<{tableNumber:number|null}>("/api/context"+(code?"?qr="+encodeURIComponent(code):"")).then(data=>{if(alive){setTable(data.tableNumber);setReady(true);}}).catch(e=>{if(alive){setError(e.message);setInvalid(true);}});return()=>{alive=false;};},[]);
 async function submit(e:React.FormEvent<HTMLFormElement>){
  e.preventDefault();if(lock.current||!ready||!message.trim())return;lock.current=true;setBusy(true);setError("");
  try{
   const fields=new FormData(e.currentTarget);let token=sessionStorage.getItem("avlu.pending-token");if(!token){token=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");sessionStorage.setItem("avlu.pending-token",token);}
   await api("/api/feedback",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({category,message,shareTable:share,qrCode:qr,token,website:fields.get("website")})});
   sessionStorage.removeItem("avlu.pending-token");sessionStorage.setItem("avlu.last-token",token);location.assign("/takip#"+token);
  }catch(e){setError(e instanceof Error?e.message:"Gönderilemedi. Tekrar deneyin.");setBusy(false);lock.current=false;}
 }
 return <CustomerShell><section className="customer-card"><h2>Sizi dinliyoruz.</h2><form onSubmit={submit}><fieldset disabled={busy||invalid}><legend>Konu <span>İsteğe bağlı</span></legend><div className="category-options">{CATEGORIES.map((name,i)=>{const Icon=icons[i];return <label className={category===name?"category selected":"category"} key={name}><input type="radio" name="category" value={name} checked={category===name} onChange={()=>setCategory(name)}/><Icon size={15}/>{name}{category===name&&<Check size={12}/>}</label>;})}</div><label className="sr-only" htmlFor="message">Mesajınız</label><textarea id="message" value={message} onChange={e=>setMessage(e.target.value)} maxLength={500} required rows={4} placeholder="Paylaşmak istediğinizi yazın…"/><div className="counter">{message.length} / 500</div><div className="honeypot" aria-hidden="true"><label>Web sitesi<input name="website" autoComplete="off" tabIndex={-1}/></label></div>{table!==null&&<div className="table-choice"><label><input type="checkbox" checked={share} onChange={e=>setShare(e.target.checked)}/><span>Masa {table} bilgisini paylaş</span></label></div>}<details className="privacy-details"><summary><LockKeyhole size={14}/>Yalnızca işletme ekibi görür.</summary><p>İsim ve iletişim bilgisi istemiyoruz. {table!==null?"Masa ve mesaj ayrıntıları":"Mesaj ayrıntıları"} kim olduğunuzu belli edebilir.</p></details><button className="primary full" disabled={busy||!ready||!message.trim()} type="submit">{busy?<><LoaderCircle className="spin" size={17}/>İletiliyor…</>:<>Ekibe ilet <ArrowRight size={17}/></>}</button></fieldset>{error&&<p className="error" role="alert">{error}</p>}</form></section></CustomerShell>;
}
