"use client";
import { useEffect, useState } from "react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { STATUS } from "../lib/domain";
import { Brand } from "./shared";

const EXAMPLES = [
  { label: "Müzik", message: "Müzik biraz yüksek, sohbet etmekte zorlanıyoruz.", progress: "Ekibimiz ses seviyesini kontrol ediyor.", solution: "Sesi biraz kıstık. Haber verdiğiniz için teşekkürler." },
  { label: "Sipariş", message: "Kahvemiz henüz gelmedi, kontrol edebilir misiniz?", progress: "Siparişinizi kontrol ediyoruz, birazdan yanınızdayız.", solution: "Kahveniz masanıza ulaştı. Beklettiğimiz için üzgünüz." },
  { label: "Masa", message: "Masamız biraz sallanıyor, yardımcı olabilir misiniz?", progress: "Bir ekip arkadaşımız masanıza geliyor.", solution: "Masanızı düzelttik. Keyifli sohbetler." },
];

export function Landing({ signedIn = false }: { signedIn?: boolean } = {}) {
  const [lastToken, setLastToken] = useState("");
  const [example, setExample] = useState(0);
  const [stage, setStage] = useState(1);
  const current = EXAMPLES[example];
  const destination = signedIn ? "/isletme" : "/giris";
  const response = stage === 0 ? "Notunuz işletme ekibine ulaştı." : stage === 1 ? current.progress : current.solution;
  useEffect(() => {
    try {
      const token = sessionStorage.getItem("avlu.last-token") || "";
      if (/^[a-f0-9]{64}$/.test(token)) queueMicrotask(() => setLastToken(token));
    } catch {}
  }, []);

  return <div className="avlu-home">
    <section className="avlu-hero">
      <header className="avlu-home-header">
        <Brand />
        <span className="avlu-home-signature">MÜŞTERİNİN SESİ</span>
        <nav aria-label="Ana sayfa"><a href="#akis">Nasıl çalışır <ArrowDown size={13} aria-hidden="true" /></a><a href={destination}>{signedIn ? "İşletme paneli" : "İşletme girişi"} <ArrowUpRight size={14} aria-hidden="true" /></a></nav>
      </header>
      <div className="avlu-scene" onPointerMove={event => {
        const bounds = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty("--scene-x", String((event.clientX - bounds.left) / bounds.width - .5));
        event.currentTarget.style.setProperty("--scene-y", String((event.clientY - bounds.top) / bounds.height - .5));
      }} onPointerLeave={event => { event.currentTarget.style.setProperty("--scene-x", "0"); event.currentTarget.style.setProperty("--scene-y", "0"); }}>
        <span className="avlu-scene-index">MASA 04<br />ÖRNEK AKIŞ</span>
        <span className="avlu-scene-caption">İSİMSİZ BİR NOT,<br />YERİNDE BİR ÇÖZÜM.</span>
        <div className="avlu-sculpture" aria-hidden="true"><span className="avlu-word-depth">söyle.</span><span className="avlu-word-face">söyle.</span></div>
        <div className="avlu-note avlu-note-customer"><span className="avlu-note-meta">MÜŞTERİ · MASA 04</span><p>“{current.message}”</p><span className="avlu-note-foot">İsim yok. Doğrudan işletme ekibine.</span></div>
        <div className="avlu-note avlu-note-team" data-status={stage}><span className="avlu-note-meta">İŞLETME EKİBİ / {STATUS[stage]}</span><p>{response}</p></div>
        <a className="avlu-scene-link" href="#akis" aria-label="Örnek bildirim akışını dene"><ArrowDown size={30} aria-hidden="true" /></a>
      </div>
      <div className="avlu-hero-bottom">
        <h1>Küçük bir not.<br /><em>Hızlı bir çözüm.</em></h1>
        <div className="avlu-hero-about"><p>Yüz yüze söylemeye çekindiğiniz şeyi<br />masadan kalkmadan iletin.</p><span>QR kodu okutun. İsim vermeden yazın. Yanıtı takip edin.</span>{lastToken && <a href={`/takip#${lastToken}`}>Son bildiriminizi takip edin <ArrowUpRight size={13} aria-hidden="true" /></a>}</div>
      </div>
    </section>

    <section id="akis" className="avlu-story">
      <header className="avlu-story-header"><span className="avlu-overline">01 — NASIL ÇALIŞIR</span><h2>Masadan<br /><em>ekibe.</em></h2><p>Misafiriniz masadan kalkmadan<br />{" "}sorunu duyun, ilgilenin ve çözün.</p></header>
      <div className="avlu-demo" aria-label="Örnek bildirim akışı">
        <div className="avlu-demo-topics"><span className="avlu-overline">ÖRNEK BİR NOT SEÇİN</span>{EXAMPLES.map((item, index) => <button type="button" key={item.label} className="avlu-demo-topic" aria-pressed={example === index} onClick={() => { setExample(index); setStage(0); }}><span>0{index + 1}</span>{item.label}<ArrowUpRight size={17} aria-hidden="true" /></button>)}</div>
        <div className="avlu-demo-message"><blockquote>“{current.message}”</blockquote><div className="avlu-demo-statuses" aria-label="Örnek durumu seç">{STATUS.map((label, status) => <button key={label} type="button" data-status={status} aria-pressed={stage === status} onClick={() => setStage(status)}>{label}</button>)}</div><div className="avlu-demo-response" data-status={stage}><span>{stage === 0 ? "MÜŞTERİNİN GÖRDÜĞÜ" : "EKİBİN YANITI"}</span><p>{response}</p></div><p className="avlu-demo-disclaimer">Bu yalnızca bir örnek; gerçek bildirim gönderilmez.</p></div>
      </div>
      <div className="avlu-story-footer"><span>Uygulama indirmeden.</span><span>Hesap açmadan.</span><span>İsim paylaşmadan.</span></div>
    </section>
    <footer className="avlu-home-footer"><Brand /><p>Masada bir QR kod.<br />Öbür ucunda dinleyen bir ekip.</p><a href={destination}>{signedIn ? "İşletme paneline geç" : "İşletme girişi"} <ArrowUpRight size={20} aria-hidden="true" /></a></footer>
  </div>;
}
export default Landing;
