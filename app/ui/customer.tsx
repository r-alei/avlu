"use client";
import { useRef, useState } from "react";
import { ArrowUpRight, LockKeyhole } from "lucide-react";
import { CATEGORIES, type CafeContext } from "../lib/domain";
import { api, ApiError, CustomerShell } from "./shared";

const MAIN_CATEGORIES = ["Genel", "Hizmet", "Ortam"];
const OTHER_CATEGORIES = CATEGORIES.filter(name => !MAIN_CATEGORIES.includes(name));

export default function Customer({ initialCafe, initialQr = null, initialTable = null }: {
  initialCafe: CafeContext; initialQr?: string | null; initialTable?: number | null;
}) {
  const [category, setCategory] = useState("Genel");
  const [message, setMessage] = useState("");
  const [share, setShare] = useState(false);
  const [error, setError] = useState("");
  const [conflictToken, setConflictToken] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const pendingKey = "avlu.pending." + initialCafe.id;

  function startNew() {
    if (conflictToken) sessionStorage.setItem("avlu.last-token", conflictToken);
    sessionStorage.setItem(pendingKey, Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, "0")).join(""));
    setConflictToken("");
    setError("");
  }

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (lock.current) return;
    if (!message.trim()) { setError("Lütfen mesajınızı yazın."); return; }
    lock.current = true;
    setBusy(true);
    setError("");
    setConflictToken("");
    const fields = new FormData(event.currentTarget);
    let token = sessionStorage.getItem(pendingKey);
    if (!token) {
      token = Array.from(crypto.getRandomValues(new Uint8Array(32)), b => b.toString(16).padStart(2, "0")).join("");
      sessionStorage.setItem(pendingKey, token);
    }
    try {
      await api("/api/feedback", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category, message, shareTable: share, qrCode: initialQr, branchId: initialCafe.id, token, website: fields.get("website") }),
      });
      sessionStorage.removeItem(pendingKey);
      sessionStorage.setItem("avlu.last-token", token);
      location.assign("/takip#" + token);
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) setConflictToken(token);
      setError(error instanceof Error ? error.message : "Gönderilemedi. Tekrar deneyin.");
      setBusy(false);
      lock.current = false;
    }
  }

  return <CustomerShell cafe={initialCafe} variant="feedback" tableNumber={initialTable}>
    <form className="feedback-form" onSubmit={submit}>
      <fieldset disabled={busy}>
        <legend>Ne hakkında?</legend>
        <div className="feedback-topics">
          {MAIN_CATEGORIES.map(name => <label className="feedback-topic" key={name}>
            <input type="radio" name="category" value={name} checked={category === name} onChange={() => setCategory(name)} />
            <span>{name}</span>
          </label>)}
          <select aria-label="Diğer konular" className="feedback-other" value={MAIN_CATEGORIES.includes(category) ? "" : category} onChange={event => setCategory(event.target.value)} data-selected={!MAIN_CATEGORIES.includes(category)}>
            <option value="" disabled>Diğer</option>
            {OTHER_CATEGORIES.map(name => <option value={name} key={name}>{name}</option>)}
          </select>
        </div>
        <label className="sr-only" htmlFor="message">Mesajınız</label>
        <textarea id="message" className="feedback-message" value={message} onChange={event => setMessage(event.target.value)} maxLength={500} required rows={3} placeholder="Örn. Müzik çok yüksek, siparişimiz gecikti…" />
        <div className="honeypot" aria-hidden="true"><label>Web sitesi<input name="website" autoComplete="off" tabIndex={-1} /></label></div>
        {(initialTable !== null || message.length >= 450) && <div className="feedback-options">
          {initialTable !== null && <label className="feedback-table"><input type="checkbox" checked={share} onChange={event => setShare(event.target.checked)} /><span>Masa numaramı paylaş (Masa {initialTable})</span></label>}
          {message.length >= 450 && <span className="feedback-count">{message.length} / 500</span>}
        </div>}
        <button className="feedback-send" disabled={busy} type="submit"><span>{busy ? "İletiliyor…" : "Ekibe ilet"}</span>{!busy && <ArrowUpRight size={16} aria-hidden="true" />}</button>
        <details className="feedback-privacy">
          <summary><LockKeyhole size={12} aria-hidden="true" /><span>İsminiz sorulmaz. Mesajı yalnızca işletme ekibi görür.</span></summary>
          <p>Mesajdaki ayrıntılar ya da masa numarası kim olduğunuzu tahmin ettirebilir. Masa numarasını paylaşmak isteğe bağlıdır; paylaşırsanız ekip doğrudan masanıza gelebilir.</p>
        </details>
      </fieldset>
      {error && <p className="error" role="alert">{error}</p>}
      {conflictToken && <div className="conflict-actions">
        <a className="secondary" href={"/takip#" + conflictToken} onClick={() => { sessionStorage.removeItem(pendingKey); sessionStorage.setItem("avlu.last-token", conflictToken); }}>Mevcut bildirimi takip et</a>
        <button type="button" className="secondary" onClick={startNew}>Yeni bildirim başlat</button>
      </div>}
    </form>
  </CustomerShell>;
}
