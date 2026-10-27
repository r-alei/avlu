"use client";
import { useState } from "react";
import { Brand } from "./shared";
import { authErrorMessage } from "../lib/auth-form";
import { safeReturnPath, sessionAuthEnabled, signInPath, signInLabel } from "../lib/auth-links";

type Mode = "login" | "register" | "verify" | "logout";
export default function AuthScreen({ mode, returnTo = "/isletme", email = "", verified = false }: {
  mode: Mode; returnTo?: string; email?: string; verified?: boolean;
}) {
  const destination = safeReturnPath(returnTo);
  const [address, setAddress] = useState(email.slice(0, 254));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState(verified ? "E-posta adresin doğrulandı." : "");
  const [needsVerification, setNeedsVerification] = useState(false);
  const query = `return_to=${encodeURIComponent(destination)}&email=${encodeURIComponent(address)}`;
  const login = `/giris?${query}`;
  const verification = `/eposta-dogrulama?${query}`;
  const title = mode === "register" ? "Hesap oluştur" : mode === "verify" ? "E-postanı doğrula" : mode === "logout" ? "Çıkış yap" : "Giriş yap";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true); setError(""); setNotice(""); setNeedsVerification(false);
    const callbackURL = `${location.origin}/giris?${query}&verified=1`;
    const endpoint = mode === "register" ? "sign-up/email" : mode === "verify" ? "send-verification-email" : mode === "logout" ? "sign-out" : "sign-in/email";
    const body = mode === "logout" ? {} : mode === "verify" ? { email: address.trim(), callbackURL } : {
      email: address.trim(), password: String(form.get("password") || ""),
      ...(mode === "register" ? { name: String(form.get("name") || "").trim(), callbackURL } : {}),
    };
    try {
      const response = await fetch(`/api/auth/${endpoint}`, {
        method: "POST", credentials: "same-origin", cache: "no-store",
        headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
      });
      const payload: unknown = await response.json().catch(() => null);
      if (!response.ok) {
        setNeedsVerification(Boolean(payload && typeof payload === "object" && "code" in payload && payload.code === "EMAIL_NOT_VERIFIED"));
        setError(authErrorMessage(payload));
        return;
      }
      if (mode === "verify") setNotice("E-postanı kontrol et.");
      else location.assign(mode === "register" ? verification : destination);
    } catch {
      setError("Bağlantı kurulamadı. Tekrar dene.");
    } finally {
      setBusy(false);
    }
  }

  if (!sessionAuthEnabled) return <main className="login-page"><section className="login-card auth-card">
    <Brand/><h1>E-posta girişi bu ortamda etkin değil.</h1>
    <a className="primary full" href={signInPath(destination)} target="_top">{signInLabel}</a>
  </section></main>;

  return <main className="login-page"><section className="login-card auth-card">
    <Brand/><h1>{title}</h1>
    {mode === "verify" && <p className="auth-description">E-postandaki bağlantıyı aç, ardından giriş yap.</p>}
    {mode === "logout" && <p className="auth-description">Oturumunu kapatmak istiyor musun?</p>}
    {notice && <p className="auth-notice" role="status">{notice}</p>}
    {error && <p className="error" role="alert">{error}</p>}
    <form className="auth-form" onSubmit={submit} aria-busy={busy}>
      <fieldset disabled={busy}>
        {mode === "register" && <label htmlFor="auth-name">Ad<input id="auth-name" name="name" autoComplete="name" required maxLength={80}/></label>}
        {mode !== "logout" && <label htmlFor="auth-email">E-posta<input id="auth-email" name="email" type="email" autoComplete="email" inputMode="email" required maxLength={254} value={address} onChange={event => setAddress(event.target.value)}/></label>}
        {(mode === "login" || mode === "register") && <label htmlFor="auth-password">Parola<input id="auth-password" name="password" type="password" autoComplete={mode === "register" ? "new-password" : "current-password"} required minLength={mode === "register" ? 12 : undefined} maxLength={128} aria-describedby={mode === "register" ? "auth-password-hint" : undefined}/></label>}
        {mode === "register" && <p className="auth-hint" id="auth-password-hint">En az 12 karakter.</p>}
        <button type="submit" className="primary full">{busy ? "Gönderiliyor…" : mode === "verify" ? "Bağlantıyı yeniden gönder" : title}</button>
      </fieldset>
    </form>
    {needsVerification && <a className="text-link" href={verification}>E-postanı doğrula</a>}
    <nav className="auth-links" aria-label="Hesap işlemleri">
      {mode === "login" && <a className="text-link" href={`/kayit?${query}`}>Hesap oluştur</a>}
      {(mode === "register" || mode === "verify") && <a className="text-link" href={login}>Girişe dön</a>}
      {mode === "logout" && <a className="text-link" href={destination}>Vazgeç</a>}
    </nav>
  </section></main>;
}
