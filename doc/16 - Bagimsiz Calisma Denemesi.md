---
type: experiment
status: partial
updated: 2026-10-27
tags: [avlu, mimari, bagimsiz-runtime]
---
# Bağımsız çalışma denemesi

Üst: [[00 - Proje Beyni]] · Plan: [[15 - Hedef Mimari ve Ilk Surum]]

## Sonuç

Mevcut müşteri akışı, Sites Vite eklentisi ve connector preview olmadan **derlenmiş yerel Worker** üzerinde çalıştırıldı. Kod yeniden yazılmadı. Bu sonuç bağımsız oturum sisteminin veya canlı yayının tamamlandığı anlamına gelmez.

Kaynak ve yeniden çalıştırma adımları: [spike README](../spikes/001-independent-runtime/README.md). Kod: `spikes/001-independent-runtime/`.

## Doğrulananlar

- Ayrı Vite/Workers yapılandırması, `.openai/hosting.json` import'u olmadan build aldı.
- Derlenmiş Worker ve client/SSR varlıkları ayrı `.runtime/dist` altında doğrulandı; connector servis bağı yok.
- Yalnızca ayrı yerel D1'de mevcut iki migration uygulandı ve test QR'ı oluşturuldu. Ana yerel DB veya canlı DB'ye migration uygulanmadı.
- HTTP üzerinden müşteri sayfaları, CSS/JS, QR bağlamı, mesaj kaydı, aynı gönderimin tekrarı ve özel takip geçti.
- Yönetim API'leri hem kimliksiz hem sahte Sites başlıkları ve eski giriş çereziyle 401 döndü; yerel sahte giriş yolu yok.
- `npm run check`: 15 birim testi, TypeScript ve normal build geçti. Spike klasöründe sıfır uyarı hedefli lint geçti.

## Bilerek eksik bırakılanlar

- Spike'ta oturum açmış kullanıcı yok; işletme/platform erişimi kapalı.
- Ekrandaki eski giriş metni henüz yeni sağlayıcıya dönüştürülmedi; eski giriş adresi bu Worker'da 404 döner.
- Gerçek işletme katılımı, davet kabulü, işletme yanıtı, R2 logo yükleme ve kullanıcı eşleme burada doğrulanmadı.
- Canlı yayın, e-posta teslimatı, gerçek mobil görünüm ve sıfırdan bağımlılık kurulumu denenmedi.

## Karar karşılığı

Bu deney, sırf Sites'ten çıkmak için müşteri arayüzünü ve iş kurallarını yeniden yazmayı desteklemiyor. Mevcut yığın aday olarak ilerletilebilir; kalıcı sağlayıcı seçimi hâlâ açık. Sıradaki teknik risk, gerçek oturum + doğrulanmış e-posta + davet üyeliğinin aynı bağımsız ortamda çalışmasıdır. Eski kimlikler ve veriler için taşıma kararı alınmadan hesaplar birleştirilmez veya silinmez.
