import { Check, Clock3, MessageSquare } from "lucide-react";
import { STATUS, type Feedback } from "../lib/domain";
import { time } from "./shared";

export default function FeedbackRow({ item, selected, unread, busy, onOpen }: {
  item: Feedback; selected: boolean; unread: boolean; busy: boolean; onOpen: () => void;
}) {
  return <article className="feedback-card" data-status={item.status} data-unread={unread || undefined}>
    <button type="button" id={"feedback-row-" + item.id} className="message-row" disabled={busy}
      onClick={onOpen} aria-expanded={selected} aria-controls="feedback-panel">
      <span className="feedback-identity" aria-hidden="true">{item.tableNumber ? String(item.tableNumber).padStart(2,"0") : <MessageSquare size={21}/>}</span>
      <span className="activity-mark" data-status={item.status} title={STATUS[item.status]}>
        <span className="sr-only">{STATUS[item.status]}{unread ? ", okunmadı" : ""}</span>
        {item.status === 1 ? <Clock3 size={15} aria-hidden="true"/> : item.status === 2 ? <Check size={16} aria-hidden="true"/> : <span className="new-signal" aria-hidden="true"/>}
      </span>
      <span className="message-row-copy"><span className="message-preview">{item.message}</span><span className="message-table">{item.tableNumber ? "Masa " + item.tableNumber : "Masa belirtilmedi"} · {item.category}</span></span>
      <time className="message-time" title={time(item.createdAt)} dateTime={new Date(item.createdAt).toISOString()}>
        {new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" }).format(item.createdAt)}
        {unread ? <span className="unread-dot" aria-hidden="true"/> : <small>{new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", timeZone: "Europe/Istanbul" }).format(item.createdAt)}</small>}
      </time>
    </button>
  </article>;
}
