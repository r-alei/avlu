"use client";
import { useEffect, useRef, useState } from "react";
import { ArrowUpRight, ArrowDown, QrCode, Check } from "lucide-react";
import { STATUS } from "../lib/domain";
import { Brand } from "./shared";

const EXAMPLES = [
  { table: "04", message: "Müzik biraz yüksek, sohbet etmekte zorlanıyoruz.", progress: "Ekibimiz ses seviyesini kontrol ediyor.", solution: "Sesi biraz kıstık. Haber verdiğiniz için teşekkürler." },
  { table: "07", message: "Kahvemiz henüz gelmedi, kontrol edebilir misiniz?", progress: "Siparişinizi kontrol ediyoruz, birazdan yanınızdayız.", solution: "Kahveniz masanıza ulaştı. Beklettiğimiz için üzgünüz." },
  { table: "11", message: "Masamız biraz sallanıyor, yardımcı olabilir misiniz?", progress: "Bir ekip arkadaşımız masanıza geliyor.", solution: "Masanızı düzelttik. Keyifli sohbetler." },
];
const STATEMENT = "Çoğu misafir şikâyet etmez, bir daha gelmez. Avlu söylemeyi bir QR kadar kolaylaştırır.";
const STEPS = ["Okut", "Yaz", "Takip et"];
const FEATURES = ["Tek gelen kutusu", "Okunmamış ve çözülmemiş filtreleri", "Masa başına QR kod", "Ekip ve şubeler"];
const STEP_MS = 2800;

export function Landing({ signedIn = false }: { signedIn?: boolean } = {}) {
  const [lastToken, setLastToken] = useState("");
  const [clock, setClock] = useState("");
  const progressRef = useRef<HTMLSpanElement>(null);
  // One clock drives the hero: every tick advances the team's answer, and after "Çözüldü" the next table writes in.
  const [tick, setTick] = useState(1);
  const example = Math.floor(tick / STATUS.length) % EXAMPLES.length;
  const stage = tick % STATUS.length;
  const current = EXAMPLES[example];
  const response = stage === 0 ? "Notunuz işletme ekibine ulaştı." : stage === 1 ? current.progress : current.solution;
  const destination = signedIn ? "/isletme" : "/giris";
  const statementWords = STATEMENT.split(" ");
  useEffect(() => {
    try {
      const token = sessionStorage.getItem("avlu.last-token") || "";
      if (/^[a-f0-9]{64}$/.test(token)) queueMicrotask(() => setLastToken(token));
    } catch {}
  }, []);
  useEffect(() => {
    const format = () => setClock(new Intl.DateTimeFormat("tr-TR", { hour: "2-digit", minute: "2-digit", timeZone: "Europe/Istanbul" }).format(Date.now()));
    format();
    const timer = setInterval(format, 15000);
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return () => clearInterval(timer);
    const story = setInterval(() => { if (document.visibilityState === "visible") setTick(value => value + 1); }, STEP_MS);
    return () => { clearInterval(timer); clearInterval(story); };
  }, []);
  // Scroll-linked sections read a single --p (0..1) custom property; cards fade in once when they enter the view.
  useEffect(() => {
    const root = document.documentElement;
    const tracked = [...document.querySelectorAll<HTMLElement>("[data-scroll]")];
    let frame = 0;
    function update() {
      frame = 0;
      const height = innerHeight;
      for (const node of tracked) {
        const box = node.getBoundingClientRect();
        const progress = node.dataset.scroll === "pin" ? -box.top / Math.max(1, box.height - height) : (height * .9 - box.top) / (box.height * .8 + height * .3);
        node.style.setProperty("--p", Math.min(1, Math.max(0, progress)).toFixed(3));
      }
      const total = Math.max(1, root.scrollHeight - height);
      if (progressRef.current) progressRef.current.textContent = String(Math.round(scrollY / total * 100)).padStart(3, "0");
      root.classList.toggle("avlu-scrolled", scrollY > 40);
    }
    function schedule() { if (!frame) frame = requestAnimationFrame(update); }
    update();
    addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", schedule);
    const observer = new IntersectionObserver(entries => entries.forEach(entry => { if (entry.isIntersecting) { entry.target.setAttribute("data-in", ""); observer.unobserve(entry.target); } }), { rootMargin: "0px 0px -12% 0px" });
    document.querySelectorAll("[data-reveal]").forEach(node => observer.observe(node));
    return () => { removeEventListener("scroll", schedule); removeEventListener("resize", schedule); cancelAnimationFrame(frame); observer.disconnect(); root.classList.remove("avlu-scrolled"); };
  }, []);

  return <div className="avlu-home">
    <header className="avlu-home-header">
      <Brand />
      <nav aria-label="Ana sayfa">
        <a className="avlu-nav-text" href="#nasil">Misafirler için</a>
        <a className="avlu-nav-text" href="#isletmeler">İşletmeler için</a>
        {lastToken && <a className="avlu-track-link" href={`/takip#${lastToken}`}>Notumun durumu</a>}
        <a className="avlu-login-link" href={destination}>{signedIn ? "Panelime git" : "Panele giriş"} <ArrowUpRight size={15} aria-hidden="true" /></a>
      </nav>
    </header>

    <section className="avlu-hero">
      <div className="avlu-scene" onPointerMove={event => {
        const bounds = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty("--scene-x", String((event.clientX - bounds.left) / bounds.width - .5));
        event.currentTarget.style.setProperty("--scene-y", String((event.clientY - bounds.top) / bounds.height - .5));
      }} onPointerLeave={event => { event.currentTarget.style.setProperty("--scene-x", "0"); event.currentTarget.style.setProperty("--scene-y", "0"); }}>
        <div className="avlu-sculpture" aria-hidden="true"><span className="avlu-word-depth">avlu.</span><span className="avlu-word-face">avlu.</span></div>
        <figure className="avlu-note avlu-note-customer" key={"customer-" + example} aria-label="Örnek müşteri notu">
          <span className="avlu-note-meta">MASA {current.table} · İSİMSİZ</span>
          <p>“{current.message}”</p>
        </figure>
        <figure className="avlu-note avlu-note-team" aria-label="Örnek ekip yanıtı">
          <span className="avlu-note-meta">İŞLETME EKİBİ / {STATUS[stage]}</span>
          <p key={tick}>{response}</p>
          <span className="avlu-note-progress" aria-hidden="true">{STATUS.map((label, index) => <i key={label} data-on={index <= stage || undefined}/>)}</span>
        </figure>
        <span className="avlu-qr-sticker" aria-hidden="true"><QrCode size={30} strokeWidth={1.8}/></span>
      </div>
      <div className="avlu-hero-bottom">
        <h1>Küçük bir not.<br /><em>Hızlı bir çözüm.</em></h1>
        <a className="avlu-scroll-cue" href="#hikaye" aria-label="Aşağı kaydır"><ArrowDown size={20} aria-hidden="true"/></a>
      </div>
    </section>

    <section id="hikaye" className="avlu-statement" data-scroll style={{ "--n": statementWords.length } as React.CSSProperties}>
      <span className="avlu-overline">01 — NEDEN</span>
      <p>{statementWords.map((word, index) => <span key={index} style={{ "--i": index } as React.CSSProperties}>{word} </span>)}</p>
    </section>

    <section id="nasil" className="avlu-steps-section">
      <header className="avlu-section-head" data-reveal><span className="avlu-overline">02 — MİSAFİRLER İÇİN</span><h2>Üç adım.<br /><em>Otuz saniye.</em></h2></header>
      <ol className="avlu-steps">
        {STEPS.map((step, index) => <li key={step} data-reveal style={{ "--d": index } as React.CSSProperties}>
          <div className={"avlu-step-art avlu-step-art-" + (index + 1)} aria-hidden="true">
            {index === 0 ? <><span className="avlu-tent"><QrCode size={46} strokeWidth={1.6}/><b>MASA 04</b></span></>
              : index === 1 ? <span className="avlu-phone"><i>Ortam</i><span>Klima tam masamızın üstüne üflüyor…</span><b>Ekibe ilet <ArrowUpRight size={12}/></b></span>
              : <span className="avlu-track">{["İletildi", "İlgileniliyor", "Çözüldü"].map((label, step) => <span key={label} data-on={step <= stage || undefined}><Check size={11}/>{label}</span>)}</span>}
          </div>
          <span className="avlu-step-index">0{index + 1}</span>
          <h3>{step}</h3>
        </li>)}
      </ol>
    </section>


    <section id="isletmeler" className="avlu-business">
      <header className="avlu-section-head" data-reveal><span className="avlu-overline">03 — İŞLETMELER İÇİN</span><h2>Ekibiniz için<br /><em>tek bir ekran.</em></h2></header>
      <div className="avlu-business-grid">
        <div className="avlu-panel-mock" data-reveal aria-hidden="true">
          <div className="avlu-mock-bar"><b>Kahve Durağı</b><span><i data-on/><i/><i/></span></div>
          <div className="avlu-mock-body">
            <ul>{[["04", "Tuvalette sabun bitmiş.", true], ["07", "Siparişimiz gecikti.", true], ["02", "Müzik biraz yüksek.", false], ["11", "Kahvem soğuk geldi.", false]].map(([table, text, unread]) => <li key={String(table)} data-unread={unread || undefined}><span>{table}</span>{text}</li>)}</ul>
            <div className="avlu-mock-thread"><p>Tuvalette sabun bitmiş.</p><p className="out">Hemen ilgileniyoruz.</p></div>
          </div>
        </div>
        <ul className="avlu-features">{FEATURES.map((feature, index) => <li key={feature} data-reveal style={{ "--d": index } as React.CSSProperties}><span>0{index + 1}</span><h3>{feature}</h3></li>)}</ul>
      </div>
    </section>

    <section className="avlu-cta" data-reveal>
      <h2>Masalarınız<br /><em>konuşmaya hazır.</em></h2>
      <a href={destination}>{signedIn ? "İşletme paneline geç" : "İşletme girişi"} <ArrowUpRight size={20} aria-hidden="true" /></a>
    </section>

    <footer className="avlu-home-footer">
      <Brand />
      <p>Masada bir QR kod. Öbür ucunda dinleyen bir ekip.</p>
      <span>© 2026 Avlu</span>
    </footer>

    <div className="avlu-hud" aria-hidden="true"><span>İSTANBUL {clock}</span><span><span ref={progressRef}>000</span> / 100</span><span>SADECE SÖYLE.</span></div>
  </div>;
}
export default Landing;
