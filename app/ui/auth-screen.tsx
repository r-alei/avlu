"use client";
import { useEffect, useState } from "react";
import { Brand } from "./shared";
import { authErrorMessage, waitText } from "../lib/auth-form";
import { safeReturnPath } from "../lib/auth-links";

type Mode = "login" | "register" | "verify" | "logout" | "reset";
// Seconds between two verification / reset emails; the server enforces the same limit.
const RESEND_SECONDS = 60;

export default function AuthScreen({ mode, returnTo = "/isletme", email = "", verified = false, reset = false, resetToken, resetError = false, sent = false }: {
  mode: Mode; returnTo?: string; email?: string; verified?: boolean; reset?: boolean; resetToken?: string; resetError?: boolean; sent?: boolean;
}) {
  const destination = safeReturnPath(returnTo);
  const [address, setAddress] = useState(email.slice(0, 254));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(resetError ? "Sıfırlama bağlantısı geçersiz veya süresi dolmuş." : "");
  const [notice, setNotice] = useState(verified ? "E-posta adresin doğrulandı." : reset ? "Parolan güncellendi. Giriş yapabilirsin." : "");
  const [needsVerification, setNeedsVerification] = useState(false);
  // Just signed up: the verification email was sent a moment ago.
  const [cooldown, setCooldown] = useState(mode === "verify" && sent ? RESEND_SECONDS : 0);
  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown(value => value - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);
  const query = `return_to=${encodeURIComponent(destination)}&email=${encodeURIComponent(address)}`;
  const login = `/giris?${query}`;
  const verification = `/eposta-dogrulama?${query}`;
  const hasResetToken = mode === "reset" && Boolean(resetToken);
  const sendsEmail = mode === "verify" || (mode === "reset" && !hasResetToken);
  const waiting = sendsEmail && cooldown > 0;
  const title = mode === "register" ? "Hesap oluştur" : mode === "verify" ? "E-postanı doğrula" : mode === "logout" ? "Çıkış yap" : mode === "reset" ? (hasResetToken ? "Yeni parola belirle" : "Parola sıfırla") : "Giriş yap";

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy || waiting) return;
    const form = new FormData(event.currentTarget);
    setBusy(true); setError(""); setNotice(""); setNeedsVerification(false);
    const callbackURL = `${location.origin}/giris?${query}&verified=1`;
    const endpoint = mode === "register" ? "sign-up/email" : mode === "verify" ? "send-verification-email" : mode === "logout" ? "sign-out" : mode === "reset" && !hasResetToken ? "request-password-reset" : hasResetToken ? "reset-password" : "sign-in/email";
    const body = mode === "logout" ? {} : mode === "verify" ? { email: address.trim(), callbackURL } : mode === "reset" && !hasResetToken ? { email: address.trim(), redirectTo: `${location.origin}/parola-sifirla?${query}` } : hasResetToken ? { token: resetToken, newPassword: String(form.get("password") || "") } : {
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
        setError(authErrorMessage(payload, response.status));
        const retryAfter = payload && typeof payload === "object" && "retryAfter" in payload && typeof payload.retryAfter === "number" ? payload.retryAfter : 0;
        if (response.status === 429 && sendsEmail) setCooldown(Math.max(retryAfter, 1));
        return;
      }
      if (sendsEmail) setCooldown(RESEND_SECONDS);
      if (mode === "verify") setNotice("E-postanı kontrol et.");
      else if (mode === "reset" && !hasResetToken) setNotice("Sıfırlama bağlantısı için e-postanı kontrol et.");
      else if (hasResetToken) location.assign(`${login}&reset=1`);
      else location.assign(mode === "register" ? `${verification}&sent=1` : destination);
    } catch {
      setError("Bağlantı kurulamadı. Tekrar dene.");
    } finally {
      setBusy(false);
    }
  }


  return <main className="login-page"><section className="login-card auth-card">
    <Brand/><h1>{title}</h1>
    {mode === "verify" && <p className="auth-description">E-postandaki bağlantıyı aç, ardından giriş yap.</p>}
    {mode === "logout" && <p className="auth-description">Oturumunu kapatmak istiyor musun?</p>}
    {notice && <p className="auth-notice" role="status">{notice}</p>}
    {error && <p className="error" role="alert">{error}</p>}
    <form className="auth-form" onSubmit={submit} aria-busy={busy}>
      <fieldset disabled={busy}>
        {mode === "register" && <label htmlFor="auth-name">Ad<input id="auth-name" name="name" autoComplete="name" required maxLength={80}/></label>}
        {mode !== "logout" && !hasResetToken && <label htmlFor="auth-email">E-posta<input id="auth-email" name="email" type="email" autoComplete="email" inputMode="email" required maxLength={254} value={address} onChange={event => setAddress(event.target.value)}/></label>}
        {(mode === "login" || mode === "register" || hasResetToken) && <label htmlFor="auth-password">Parola<input id="auth-password" name="password" type="password" autoComplete={mode === "register" || hasResetToken ? "new-password" : "current-password"} required minLength={mode === "register" || hasResetToken ? 12 : undefined} maxLength={128} aria-describedby={mode === "register" || hasResetToken ? "auth-password-hint" : undefined}/></label>}
        {(mode === "register" || hasResetToken) && <p className="auth-hint" id="auth-password-hint">En az 12 karakter.</p>}
        <button type="submit" className="primary full" disabled={waiting}>{busy ? "Gönderiliyor…" : waiting ? `Tekrar göndermek için ${waitText(cooldown)}` : mode === "verify" ? "Bağlantıyı yeniden gönder" : mode === "reset" && !hasResetToken ? "Sıfırlama bağlantısı gönder" : hasResetToken ? "Parolayı güncelle" : title}</button>
      </fieldset>
    </form>
    {needsVerification && <a className="text-link" href={verification}>E-postanı doğrula</a>}
    <nav className="auth-links" aria-label="Hesap işlemleri">
      {mode === "login" && <><a className="text-link" href={`/kayit?${query}`}>Hesap oluştur</a><a className="text-link" href={`/parola-sifirla?${query}`}>Parolamı unuttum</a></>}
      {(mode === "register" || mode === "verify" || mode === "reset") && <a className="text-link" href={login}>Girişe dön</a>}
      {mode === "logout" && <a className="text-link" href={destination}>Vazgeç</a>}
    </nav>
  </section></main>;
}
