"use client";
import { useEffect, useState } from "react";
import { ArrowRight, QrCode } from "lucide-react";
import { Brand } from "./shared";

export function Landing({ signedIn = false }: { signedIn?: boolean } = {}) {
  const [lastToken, setLastToken] = useState("");

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("avlu.last-token") || "";
      if (/^[a-f0-9]{64}$/.test(saved)) {
        queueMicrotask(() => setLastToken(saved));
      }
    } catch {}
  }, []);

  return (
    <div className="customer-surface">
      <div className="landing-layout">
        <header className="landing-header">
          <Brand />
        </header>
        <main className="landing-main">
          <div className="landing-copy">
            <h1>Masadan ekibe,<br />isimsiz ve anında.</h1>
            <p className="landing-lead">
              Müşteri kafede yüz yüze söyleyemediği aksaklığı masadaki QR kodla üyeliksiz yazar;
              ekibiniz ziyaret bitmeden görür ve çözer.
            </p>
            <div className="landing-actions">
              <a className="primary landing-cta" href={signedIn ? "/isletme" : "/giris"}>
                {signedIn ? "İşletme paneline geç" : "İşletme girişi"}
                <ArrowRight size={16} aria-hidden="true" />
              </a>
              {lastToken && (
                <a className="landing-track" href={`/takip#${lastToken}`}>
                  Son bildiriminizi takip edin
                  <ArrowRight size={14} aria-hidden="true" />
                </a>
              )}
            </div>
            <p className="landing-note">
              <QrCode size={16} aria-hidden="true" />
              <span>Kafede misiniz? Bildirim bırakmak için masanızdaki QR kodu okutun.</span>
            </p>
          </div>
          <ol className="landing-flow" aria-label="Örnek bildirim akışı">
            <li className="landing-flow-item">
              <span className="landing-flow-dot active" aria-hidden="true">1</span>
              <div className="landing-flow-body">
                <span className="landing-flow-meta">Masa 04 · QR okutuldu · İsimsiz</span>
                <p>“Müzik biraz yüksek, sohbet etmekte zorlanıyoruz.”</p>
              </div>
            </li>
            <li className="landing-flow-item">
              <span className="landing-flow-dot" aria-hidden="true">2</span>
              <div className="landing-flow-body">
                <span className="landing-flow-meta">İşletme ekranı · Anında düştü</span>
                <p className="landing-flow-status">Ekip bildirimi gördü, ilgileniliyor olarak işaretledi.</p>
              </div>
            </li>
            <li className="landing-flow-item">
              <span className="landing-flow-dot resolved" aria-hidden="true">✓</span>
              <div className="landing-flow-body">
                <span className="landing-flow-meta">Çözüm yanıtı · Ziyaret sürerken</span>
                <p>“Sesi biraz kıstık, haber verdiğiniz için teşekkürler.”</p>
              </div>
            </li>
          </ol>
        </main>
      </div>
    </div>
  );
}

export default Landing;
