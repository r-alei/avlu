"use client";
import { useState } from "react";
import { Brand } from "./shared";
import { authErrorMessage } from "../lib/auth-form";

export default function UsernameSetup({ destination }: { destination: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const username = String(new FormData(event.currentTarget).get("username") || "").trim();
    setBusy(true); setError("");
    try {
      const response = await fetch("/api/auth/set-username", { method: "POST", credentials: "same-origin", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username }) });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) { setError(authErrorMessage(payload, response.status)); return; }
      location.assign(destination);
    } catch { setError("Bağlantı kurulamadı. Tekrar dene."); }
    finally { setBusy(false); }
  }
  return <main className="login-page"><section className="login-card auth-card">
    <Brand/><h1>Kullanıcı adını seç</h1>
    <p className="auth-description">Artık e-postanın yanında kullanıcı adınla da giriş yapabilirsin. Mevcut hesabın ve erişimlerin korunur.</p>
    {error && <p className="error" role="alert">{error}</p>}
    <form className="auth-form" onSubmit={submit} aria-busy={busy}><fieldset disabled={busy}>
      <label htmlFor="setup-username">Kullanıcı adı<input id="setup-username" name="username" autoComplete="username" required minLength={3} maxLength={30} pattern="[a-zA-Z0-9_.]{3,30}" aria-describedby="setup-username-hint"/></label>
      <p className="auth-hint" id="setup-username-hint">3–30 karakter; harf (a–z), rakam, nokta veya alt çizgi. Büyük/küçük harf fark etmez. Kaydettikten sonra değiştirilemez.</p>
      <button type="submit" className="primary full">{busy ? "Kaydediliyor…" : "Kaydet ve devam et"}</button>
    </fieldset></form>
    <nav className="auth-links" aria-label="Hesap işlemleri"><a className="text-link" href={destination}>Şimdilik e-postayla devam et</a></nav>
  </section></main>;
}
