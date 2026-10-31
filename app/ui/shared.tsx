"use client";
import { DEFAULT_THEME, headerColors, type CafeContext } from "../lib/domain";
import NoteArt from "./note-art";

export function Brand({ cafe }: { cafe?: Pick<CafeContext, "name" | "logoUrl" | "customerPath"> }) {
  const name = cafe?.name && cafe.name !== "Avlu" ? cafe.name : "avlu";
  return <a className="brand" href={cafe?.customerPath || "/"} aria-label={`${cafe?.name || "Avlu"} ana sayfa`}>
    {cafe?.logoUrl && <img className="brand-logo" src={cafe.logoUrl} alt="" width={32} height={32} />}
    <span>{name}<span className="brand-dot">.</span></span>
  </a>;
}

export function CustomerShell({ children, cafe, variant = "tracking", tableNumber = null }: {
  children: React.ReactNode; cafe?: CafeContext; variant?: "feedback" | "tracking"; tableNumber?: number | null;
}) {
  const background = cafe?.backgroundColor || DEFAULT_THEME.backgroundColor;
  const primary = cafe?.primaryColor || DEFAULT_THEME.primaryColor;
  const colors = headerColors(background);
  const sky = background.toLowerCase() === DEFAULT_THEME.backgroundColor && primary.toLowerCase() === DEFAULT_THEME.primaryColor;
  const style = { "--brand": primary, "--customer-background": background, "--customer-foreground": colors.foreground, "--customer-heading": colors.heading } as React.CSSProperties;
  if (variant === "feedback") {
    const branch = (cafe?.branch || "").replace(/\s+şubesi$/i, "");
    return <div className="customer-surface feedback-page" data-avlu-theme={sky ? "sky" : "custom"} style={style}>
      <div className="feedback-frame">
        <header className="feedback-header"><Brand cafe={cafe} /><span className="feedback-location">{branch}{tableNumber !== null && <> / Masa {String(tableNumber).padStart(2, "0")}</>}</span></header>
        <main className="feedback-main">
          <div className="feedback-intro"><h1>Söylemek istediğiniz<br /><em>bir şey mi var?</em></h1><p>İsminizi vermeden yazın; mesajınız doğrudan işletme ekibine gider.</p><NoteArt/></div>
          {children}
        </main>
      </div>
    </div>;
  }
  return <div className="customer-surface" data-avlu-theme={sky ? "sky" : "custom"} style={style}>
    <div className="customer-layout"><header className="customer-header"><Brand cafe={cafe} /><span className="branch">{cafe?.branch || ""}</span></header>
      <main className="customer-main"><aside className="intro"><h1>İyi ki<br />söylediniz.</h1></aside>{children}</main>
    </div>
  </div>;
}

export class ApiError extends Error { constructor(message: string, public status: number) { super(message); } }
export async function api<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(url, { ...options, cache: "no-store" });
  let data: T & { error?: string };
  try { data = await response.json() as T & { error?: string }; } catch { throw new ApiError("Sunucuya ulaşılamadı. Tekrar deneyin.", response.status); }
  if (!response.ok) throw new ApiError(data.error || "İşlem tamamlanamadı.", response.status);
  return data;
}
export function time(value: number) { return new Intl.DateTimeFormat("tr-TR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" }).format(value); }
