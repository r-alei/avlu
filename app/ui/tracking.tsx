"use client";
import { useEffect, useState } from "react";
import { Check, Copy, MessageCircle, ArrowRight } from "lucide-react";
import { type Feedback,type CafeContext, STATUS } from "../lib/domain";
import { api, CustomerShell, time } from "./shared";
export default function Tracking(){
 const [cafe,setCafe]=useState<CafeContext>();
 const [item,setItem]=useState<Feedback|null>(null),[error,setError]=useState(""),[copied,setCopied]=useState(false);
 useEffect(()=>{let alive=true;let timer:ReturnType<typeof setTimeout>;const token=location.hash.slice(1)||sessionStorage.getItem("avlu.last-token")||"";
  async function load(){try{if(!/^[a-f0-9]{64}$/.test(token))throw new Error("Takip için, bildirim gönderdiğinizde açılan bağlantıyı kullanın.");const data=await api<{item:Feedback;cafe:CafeContext}>("/api/feedback",{headers:{"x-feedback-token":token}});if(alive){setItem(data.item);setCafe(data.cafe);setError("");}}catch(e){if(alive)setError(e instanceof Error?e.message:"Durum alınamadı.");}finally{if(alive)timer=setTimeout(()=>{if(document.visibilityState==="visible")void load();else timer=setTimeout(load,5000);},5000);}}
  void load();return()=>{alive=false;clearTimeout(timer);};
 },[]);
 async function copy(){try{const token=location.hash.slice(1)||sessionStorage.getItem("avlu.last-token");await navigator.clipboard.writeText(location.origin+"/takip#"+token);setCopied(true);}catch{setError("Bağlantıyı tarayıcınızın adres çubuğundan kopyalayabilirsiniz.");}}
 return <CustomerShell cafe={cafe}><section className="customer-card tracker"><h2>{item?["Mesajınız iletildi.","Ekip ilgileniyor.","Çözüldü."][item.status]:"Yükleniyor…"}</h2>{item&&<><div className="feedback-summary"><div><span className="tag">{item.category}</span><span className="muted small">{item.tableNumber?`Masa ${item.tableNumber}`:"Masa paylaşılmadı"}</span></div><p>{item.message}</p><span className="muted small">{time(item.createdAt)}</span></div><ol className="timeline">{STATUS.map((label,i)=><li className={i<=item.status?"done":""} key={label}><span className="step-circle">{i<=item.status?<Check size={13}/>:i+1}</span><div>{i===0?"İletildi":label}</div></li>)}</ol>{item.reply&&<div className="team-reply"><MessageCircle size={18}/><div><span>{cafe?.name||"İşletme"} ekibinin yanıtı</span><p>{item.reply}</p></div></div>}<button className="secondary full" onClick={copy}>{copied?<Check size={16}/>:<Copy size={16}/>} {copied?"Bağlantı kopyalandı":"Takip bağlantısını kopyala"}</button><p className="small muted">Bu sayfaya daha sonra dönmek için bağlantıyı saklayın. Bağlantıya sahip olan herkes bildiriminizi görebilir.</p><a className="text-link" href={cafe?.customerPath||"/"}>Yeni bildirim gönder <ArrowRight size={15}/></a></>}{error&&<p role="alert" className="error">{error}</p>}</section></CustomerShell>;
}
