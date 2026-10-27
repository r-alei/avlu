import { QrCode } from "lucide-react";
import { Brand } from "./shared";

export function Landing() {
  return (
    <div className="customer-surface">
      <div className="landing-layout">
        <header className="landing-header">
          <Brand />
          <nav className="landing-actions" aria-label="Hesap işlemleri">
            <a className="secondary" href="/giris">İşletme girişi</a>
            <a className="primary" href="/kayit">Hesap oluştur</a>
          </nav>
        </header>
        <main>
          <section className="landing-hero">
            <div>
              <p className="eyebrow">AVLU · SESSİZ MÜŞTERİ SESİ</p>
              <h1>Masadan ekibe,<br/>doğrudan ve isimsiz.</h1>
              <p>Kafelerde yüz yüze söylenemeyen aksaklıkları müşteriden üye olmadan alın, ekibinizle anında çözün ve özel takip bağlantısıyla yanıtlayın.</p>
              <div className="landing-actions">
                <a className="primary" href="/giris">İşletme paneline giriş yap</a>
                <a className="secondary" href="/yonetim">Platform yönetimi</a>
              </div>
            </div>
            <aside className="landing-callout">
              <span className="tiny-icon" aria-hidden="true"><QrCode size={16} /></span>
              <strong>Müşteri geri bildirimi</strong>
              <p>Bir kafede misiniz? Bildirim iletmek için yalnızca masanızdaki özel QR kodu kameranızla okutun.</p>
            </aside>
          </section>
          <section className="landing-steps" aria-label="Nasıl çalışır">
            <article>
              <h2>1. Masaya özel QR</h2>
              <p>Her masaya tahmin edilemez benzersiz bağlantı üretilir; dışarıdan rastgele mağaza seçilerek mesaj gönderilemez.</p>
            </article>
            <article>
              <h2>2. Üyeliksiz bildirim</h2>
              <p>Müşteri isim veya telefon vermeden mesajını yazar; masa numarasını paylaşmak tamamen kendi tercihidir.</p>
            </article>
            <article>
              <h2>3. Anında müdahale ve takip</h2>
              <p>İşletme ekibi durumu günceller ve yanıt yazar; müşteri özel takip ekranından çözümü canlı izler.</p>
            </article>
          </section>
        </main>
      </div>
    </div>
  );
}

export default Landing;
