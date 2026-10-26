"use client";
import { Coffee } from "lucide-react";
import { CAFE } from "../lib/domain";
export function Brand(){return <a className="brand" href="/" aria-label="Avlu ana sayfa"><span className="brand-icon"><Coffee size={22}/></span><span>avlu<span className="brand-dot">.</span></span></a>;}
export function CustomerShell({children}:{children:React.ReactNode}){return <div className="customer-surface"><div className="customer-layout"><header className="customer-header"><Brand/><span className="branch"><span className="live-dot"/>{CAFE.branch}</span></header><main className="customer-main"><aside className="intro"><h1>İyi ki<br/>söylediniz.</h1></aside>{children}</main></div></div>;}
export async function api<T>(url:string,options:RequestInit={}):Promise<T>{const response=await fetch(url,{...options,cache:"no-store"});const data=await response.json() as T & {error?:string};if(!response.ok)throw new Error(data.error||"İşlem tamamlanamadı.");return data;}
export function time(value:number){return new Intl.DateTimeFormat("tr-TR",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit",timeZone:"Europe/Istanbul"}).format(value);}
