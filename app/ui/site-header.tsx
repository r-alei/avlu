"use client";
import { useEffect, useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { Brand } from "./shared";

// The same component renders in the Vite app, so links stay plain anchors rather than next/link.
const landing = (section: string) => "/#" + section;
// Fixed public header shared by the landing and pricing pages; it frosts once the page scrolls.
export default function SiteHeader({ signedIn, current }: { signedIn: boolean; current?: "pricing" }) {
  const [lastToken, setLastToken] = useState("");
  useEffect(() => {
    try {
      const token = sessionStorage.getItem("avlu.last-token") || "";
      if (/^[a-f0-9]{64}$/.test(token)) queueMicrotask(() => setLastToken(token));
    } catch {}
    const root = document.documentElement;
    const update = () => root.classList.toggle("avlu-scrolled", scrollY > 40);
    update();
    addEventListener("scroll", update, { passive: true });
    return () => { removeEventListener("scroll", update); root.classList.remove("avlu-scrolled"); };
  }, []);
  return <header className="avlu-home-header">
    <Brand />
    <nav aria-label="Ana sayfa">
      <a className="avlu-nav-text" href={landing("nasil")}>Misafirler için</a>
      <a className="avlu-nav-text" href={landing("isletmeler")}>İşletmeler için</a>
      <a className="avlu-nav-text" href="/fiyatlar" aria-current={current === "pricing" ? "page" : undefined}>Fiyatlar</a>
      {lastToken && <a className="avlu-track-link" href={`/takip#${lastToken}`}>Notumun durumu</a>}
      <a className="avlu-login-link" href={signedIn ? "/isletme" : "/giris"}>{signedIn ? "Panelime git" : "Panele giriş"} <ArrowUpRight size={15} aria-hidden="true" /></a>
    </nav>
  </header>;
}
