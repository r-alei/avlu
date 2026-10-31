"use client";
import { useEffect, useRef } from "react";
import { ArrowLeft, MessageSquare, X } from "lucide-react";
import { STATUS, type Feedback } from "../lib/domain";
import { time } from "./shared";

// The reading pane of the split inbox: beside the list on wide screens, a full-screen conversation on phones.
export default function FeedbackPanel({ item, busy, resolving, reply, error, onReply, onStatus, onClose, onCancelResolution }: {
  item: Feedback; busy: boolean; resolving: boolean; reply: string; error: string;
  onReply: (reply: string) => void; onStatus: (status: number) => void;
  onClose: () => void; onCancelResolution: () => void;
}) {
  const panel = useRef<HTMLElement>(null);
  const dismissRef = useRef<() => void>(() => {});
  function dismiss() { if (!busy) { if (resolving) onCancelResolution(); else onClose(); } }
  useEffect(() => { dismissRef.current = dismiss; });
  useEffect(() => { panel.current?.focus({ preventScroll: true }); }, [item.id]);
  useEffect(() => {
    function onKey(event: KeyboardEvent) { if (event.key === "Escape" && !document.querySelector("dialog[open]")) { event.preventDefault(); dismissRef.current(); } }
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);
  const title = resolving ? "Sorun çözüldü mü?" : "Bildirim";
  return <section id="feedback-panel" ref={panel} tabIndex={-1} className="inbox-detail feedback-panel" aria-label={title}>
    <header className="detail-bar">
      <button type="button" className="detail-close" onClick={dismiss} disabled={busy} aria-label={resolving ? "Vazgeç" : "Bildirimi kapat"}>
        <ArrowLeft className="detail-close-back" size={20}/><X className="detail-close-x" size={18}/>
      </button>
      <span className="feedback-identity" aria-hidden="true">{item.tableNumber ? String(item.tableNumber).padStart(2, "0") : <MessageSquare size={19}/>}</span>
      <div className="detail-who"><strong>{item.tableNumber ? "Masa " + item.tableNumber : "Masa belirtilmedi"}</strong><span>{item.category} · {time(item.createdAt)}</span></div>
      <span className="detail-status" data-status={item.status}>{STATUS[item.status]}</span>
    </header>
    <form className="detail-form" onSubmit={event => { event.preventDefault(); if (resolving) onStatus(2); }}>
      <div className="detail-thread">
        <p className="bubble bubble-in review-message">{item.message}</p>
        {!resolving && item.reply && <p className="bubble bubble-out review-reply"><span>Müşteriye iletilen mesaj</span>{item.reply}</p>}
      </div>
      <footer className="detail-footer">
        {resolving && <>
          <h2 className="detail-question">{title}</h2>
          <label htmlFor="resolution-reply" className="field-label">Çözüm mesajı</label>
          <textarea id="resolution-reply" value={reply} onChange={event => onReply(event.target.value)} maxLength={300} rows={3} disabled={busy} required autoFocus/>
          <p className="sheet-help">Bu mesaj müşterinin takip ekranında görünecek.</p>
        </>}
        {error && <p className="error" role="alert">{error}</p>}
        <div className="sheet-actions">
          {resolving ? <><button type="button" className="secondary" onClick={dismiss} disabled={busy}>Vazgeç</button><button type="submit" className="resolve-confirm" disabled={busy || !reply.trim()}>{busy ? "İletiliyor…" : "Çözüldü olarak bildir"}</button></>
            : item.status === 0 ? <button type="button" className="resolve-confirm" disabled={busy} onClick={() => onStatus(1)}>{busy ? "Kaydediliyor…" : "İlgileniyorum"}</button>
            : item.status === 1 ? <button type="button" className="resolve-confirm" disabled={busy} onClick={() => onStatus(2)}>Çözüm bildir</button>
            : <p className="detail-done">Bu bildirim çözüldü.</p>}
        </div>
      </footer>
    </form>
  </section>;
}
