"use client";
import { useEffect,useState } from "react";
import { api,Brand } from "./shared";
import { signInPath,signOutPath,signInLabel } from "../lib/auth-links";
export default function Invite({email}:{email:string|null}){
 const [token,setToken]=useState(""),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 useEffect(()=>{const fragment=location.hash.slice(1);if(fragment&&!/^[a-f0-9]{64}$/.test(fragment)){queueMicrotask(()=>setError("Davet bağlantısı geçersiz."));return;}if(fragment){sessionStorage.setItem("avlu.invite",fragment);history.replaceState(null,"",location.pathname);}const saved=sessionStorage.getItem("avlu.invite")||"";queueMicrotask(()=>{setToken(saved);if(!/^[a-f0-9]{64}$/.test(saved))setError("Davet bağlantısı geçersiz.");});},[]);
 async function accept(){setBusy(true);setError("");try{const result=await api<{branchId:string}>("/api/invitations",{method:"PATCH",headers:{"Content-Type":"application/json"},body:JSON.stringify({token})});sessionStorage.removeItem("avlu.invite");location.assign("/isletme?sube="+encodeURIComponent(result.branchId));}catch(e){setError(e instanceof Error?e.message:"Davet kabul edilemedi.");setBusy(false);}}
 return <main className="login-page"><section className="login-card"><Brand/><h1>Ekibe katılın.</h1>{email?<><p>{email}</p><button className="primary full" onClick={accept} disabled={!token||busy}>{busy?"Katılınıyor…":"Daveti kabul et"}</button><a className="text-link" href={signOutPath("/davet")} target="_top">Farklı hesap kullan</a></>:<a className="primary full" href={signInPath("/davet")} target="_top">{signInLabel}</a>}{error&&<p className="error" role="alert">{error}</p>}</section></main>;
}
