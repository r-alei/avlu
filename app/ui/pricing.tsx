"use client";
import { ArrowUpRight, Check, Minus } from "lucide-react";
import { PLAN_LIMITS, PREMIUM_PRICE, PREMIUM_CONTACT } from "../lib/domain";
import { Brand } from "./shared";
import SiteHeader from "./site-header";

const free = PLAN_LIMITS.free, premium = PLAN_LIMITS.premium;
type Value = string | boolean;
// One row per feature: the comparison table shows `free`/`premium`; plan cards use `card` text where a limit needs words.
const ROWS: { label: string; free: Value; premium: Value; card?: [string, string] }[] = [
  { label: "Şube", free: `${free.branches}`, premium: "Sınırsız", card: [`${free.branches} şube`, "Sınırsız şube"] },
  { label: "Masa başına QR kod", free: `${free.tables} masa`, premium: `${premium.tables} masa`, card: [`${free.tables} masaya kadar QR kod`, `${premium.tables} masaya kadar QR kod`] },
  { label: "Ekip üyesi", free: `${free.members} kişi`, premium: "Sınırsız", card: [`${free.members} kişilik ekip`, "Sınırsız ekip"] },
  { label: "Bildirim geçmişi", free: `Son ${free.historyDays} gün`, premium: "Tamamı", card: [`Son ${free.historyDays} günün bildirimleri`, "Tüm bildirim geçmişi"] },
  { label: "Okunmamış ve çözülmemiş filtreleri", free: true, premium: true },
  { label: "Müşteriye canlı durum ve yanıt", free: true, premium: true },
  { label: "Yeni notta e-posta", free: false, premium: true },
  { label: "Kendi logonuz ve renkleriniz", free: false, premium: true },
];
const FAQ = [
  ["Ücretsiz plan gerçekten ücretsiz mi?", "Evet. Kart bilgisi istemiyoruz ve süre sınırı yok. Tek şubeli küçük bir işletme Avlu'yu sürekli ücretsiz kullanabilir."],
  ["Premium'a nasıl geçerim?", "Bize yazın; ödemeniz alındıktan sonra planınızı biz açıyoruz. Panelinizdeki tüm sınırlar o anda kalkar."],
  ["Premium süresi bitince ne olur?", "İşletmeniz Ücretsiz plana döner. Hiçbir bildirim veya QR kod silinmez; eski bildirimler yalnızca gizlenir ve yeniden yükselttiğinizde geri gelir."],
  ["Misafirlerim için bir ücret var mı?", "Hayır. Misafirler uygulama indirmeden, hesap açmadan ve isim vermeden yazar."],
];

export default function Pricing({ signedIn = false }: { signedIn?: boolean }) {
  const start = signedIn ? "/isletme" : "/kayit?return_to=%2Fisletme";
  const premiumHref = PREMIUM_CONTACT || start;
  const cell = (value: Value) => typeof value === "string" ? value : value ? <Check size={16} aria-label="Var"/> : <Minus size={16} aria-label="Yok"/>;
  const feature = (row: (typeof ROWS)[number], plan: 0 | 1) => { const value = plan ? row.premium : row.free; return <li key={row.label} data-off={value === false || undefined}>{value === false ? <Minus size={14} aria-hidden="true"/> : <Check size={14} aria-hidden="true"/>}<span>{row.card ? row.card[plan] : row.label}</span></li>; };
  return <div className="avlu-home avlu-pricing-page">
    <SiteHeader signedIn={signedIn} current="pricing" />
    <main>
      <header className="avlu-pricing-hero">
        <span className="avlu-overline">FİYATLAR</span>
        <h1>Ücretsiz başlayın.<br /><em>Büyüyünce yükseltin.</em></h1>
      </header>
      <div className="avlu-plan-cards">
        <article className="avlu-plan-card" data-plan="free">
          <span className="avlu-plan-tag">Başlangıç</span>
          <h2>Ücretsiz</h2>
          <p className="avlu-plan-lead">Tek şubeli küçük işletmeler için.</p>
          <p className="avlu-plan-price"><b>0 ₺</b><span>süresiz</span></p>
          <a className="avlu-plan-cta" href={start}>{signedIn ? "Panelime git" : "Ücretsiz başla"} <ArrowUpRight size={16} aria-hidden="true"/></a>
          <ul>{ROWS.map(row => feature(row, 0))}</ul>
        </article>
        <article className="avlu-plan-card" data-plan="premium">
          <span className="avlu-plan-tag">Önerilen</span>
          <h2>Premium</h2>
          <p className="avlu-plan-lead">Büyüyen ve markasını önemseyen işletmeler için.</p>
          <p className="avlu-plan-price"><b>{PREMIUM_PRICE}</b><span>aylık</span></p>
          <a className="avlu-plan-cta" href={premiumHref}>{PREMIUM_CONTACT ? "Premium'a geç" : "Ücretsiz başla, sonra yükselt"} <ArrowUpRight size={16} aria-hidden="true"/></a>
          <ul>{ROWS.map(row => feature(row, 1))}</ul>
        </article>
      </div>
      <section className="avlu-compare" aria-labelledby="karsilastirma">
        <h2 id="karsilastirma">Karşılaştırma</h2>
        <table>
          <thead><tr><th scope="col"><span className="sr-only">Özellik</span></th><th scope="col">Ücretsiz</th><th scope="col">Premium</th></tr></thead>
          <tbody>{ROWS.map(row => <tr key={row.label}><th scope="row">{row.label}</th><td data-off={row.free === false || undefined}>{cell(row.free)}</td><td>{cell(row.premium)}</td></tr>)}</tbody>
        </table>
      </section>
      <section className="avlu-faq" aria-labelledby="sorular">
        <h2 id="sorular">Sık sorulanlar</h2>
        {FAQ.map(([question, answer]) => <details key={question}><summary>{question}</summary><p>{answer}</p></details>)}
      </section>
    </main>
    <footer className="avlu-home-footer">
      <Brand />
      <p>Masada bir QR kod. Öbür ucunda dinleyen bir ekip.</p>
      <span>© 2026 Avlu</span>
    </footer>
  </div>;
}
