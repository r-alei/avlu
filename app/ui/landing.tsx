import { QrCode } from "lucide-react";
import { Brand } from "./shared";

export function Landing() {
  return (
    <div className="customer-surface">
      <div className="landing-layout">
        <header className="landing-header">
          <Brand />
          <a className="landing-login" href="/giris">İşletme girişi</a>
        </header>
        <main className="landing-hero">
          <p className="eyebrow">KAFELER İÇİN</p>
          <h1>Masadan ekibe,<br/>isimsiz ve anında.</h1>
          <p>Müşteri yüz yüze söyleyemediğini QR ile yazar; ekibiniz ziyaret bitmeden ilgilenir.</p>
          <p className="landing-note"><QrCode size={16} aria-hidden="true"/>Kafede misiniz? Masanızdaki QR kodu okutun.</p>
        </main>
      </div>
    </div>
  );
}

export default Landing;
