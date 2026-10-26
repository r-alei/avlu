---
type: page
status: prototype
tags: [avlu, sayfa, musteri]
---
# S02 — Bildirim takibi

Üst: [[07 - Sayfa Haritasi]] · Önceki: [[S01 - Musteri Bildirimi]]

**Adres:** `/takip#anahtar`.

**Amaç:** Müşteri hesap açmadan kendi mesajının durumunu ve işletmenin yanıtını görsün.

## Ekran

Kafeye ait marka görünümü, mesaj özeti, kategori/masa tercihi, tarih, Yeni → İlgileniliyor → Çözüldü adımları, işletme yanıtı, bağlantı kopyalama ve aynı kafeye yeni bildirim bağlantısı.

## Davranış

Yaklaşık beş saniyede bir güncellenir. Anahtar API'ye `x-feedback-token` başlığında gider. Geçersiz/bulunamayan kayıt ve bağlantı hatası ele alınır.

Bağlantıyı elinde tutan kişi mesajı görebilir. İşletmenin “çözüldü” bildirimi müşterinin onayı değildir.

## Kaynak ve kontrol

`app/takip/page.tsx`, `app/ui/tracking.tsx`. Durum verisi [[S03 - Isletme Bildirimleri]] üzerinden değişir.

Kabul: yalnızca doğru kayıt, doğru kafe markası, yanıtın görünmesi, eski takip anahtarlarıyla uyumluluk.
