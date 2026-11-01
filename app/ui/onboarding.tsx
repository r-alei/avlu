"use client";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { PLAN_LIMITS } from "../lib/domain";
import { signOutPath } from "../lib/auth-links";
import { api } from "./shared";

// Shown to a signed-in account with no business yet: open a free one, or follow an invitation instead.
export default function Onboarding({ platformPath, hasBranches = false }: { platformPath: string | null; hasBranches?: boolean }) {
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  async function create(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setBusy(true); setError("");
    try {
      const result = await api<{ branchId: string }>("/api/organizations", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name: data.get("name"), branchName: data.get("branchName"), tableCount: Number(data.get("tableCount")) }) });
      location.assign("/isletme?sube=" + encodeURIComponent(result.branchId));
    } catch (e) { setError(e instanceof Error ? e.message : "İşletme oluşturulamadı."); setBusy(false); }
  }
  if (hasBranches) return <main className="login-page"><div className="login-card"><h1>Bu şubeye erişiminiz yok.</h1><a className="primary full" href="/isletme">Şubelerime dön</a><a className="text-link" href={signOutPath("/isletme")}>Farklı hesap kullan</a></div></main>;
  return <main className="login-page"><div className="login-card onboarding-card">
    <span className="eyebrow">ÜCRETSİZ PLAN</span>
    <h1>İşletmeni oluştur.</h1>
    <form className="management-form" onSubmit={create}><fieldset disabled={busy}>
      <label>İşletme adı<input name="name" required maxLength={80} placeholder="Örn. Kahve Durağı" autoComplete="organization"/></label>
      <div className="two-fields">
        <label>Şube adı<input name="branchName" required maxLength={80} defaultValue="Merkez"/></label>
        <label>Masa sayısı<input name="tableCount" type="number" min={1} max={PLAN_LIMITS.free.tables} defaultValue={6} required/></label>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <button className="primary full" type="submit">{busy ? "Hazırlanıyor…" : "Ücretsiz başla"}{!busy && <ArrowUpRight size={16} aria-hidden="true"/>}</button>
    </fieldset></form>
    <p className="onboarding-note">Bir ekibe davet edildiysen davet bağlantına tıklaman yeterli.</p>
    {platformPath && <a className="text-link" href={platformPath}>Platform yönetimi</a>}
    <a className="text-link" href={signOutPath("/isletme")}>Farklı hesap kullan</a>
  </div></main>;
}
