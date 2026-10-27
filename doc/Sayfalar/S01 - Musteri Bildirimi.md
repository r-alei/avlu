---
type: page
status: prototype
tags: [avlu, sayfa, musteri]
---
# S01 — Müşteri bildirimi

Üst: [[07 - Sayfa Haritasi]] · Sonraki: [[S02 - Bildirim Takibi]]

**Amaç:** Müşterinin birkaç adımda söylemek istediğini iletmesi.

**Adresler:** `/q/{32-haneli-kod}` ve eski `/?qr={32-haneli-kod}`. Tahmin edilebilir `/k/{isletme}/{sube}` adresi güvenlik nedeniyle kapatılmıştır (`404`); `/` kök adresi ise Avlu ürün tanıtım vitrinini (`app/ui/landing.tsx`) açar.

## Ekran

Kafe logosu/adı ve şube, kısa başlık, isteğe bağlı kategori, mesaj alanı, QR ile geldiyse masa paylaşma seçimi, açılır gizlilik bilgisi ve “Ekibe ilet” butonu.

İsim/telefon isteme ve işletme girişi bağlantısı yok. Masa seçimi başlangıçta kapalı. Mesaj 1–500 karakter.

## Davranış

Şube ve masa QR'dan sunucuda çözülür. Gönderim anahtarı, tekrar denemede ikinci kaydı önler. Başarılı gönderim özel takip bağlantısına götürür. Boş mesajda gönderim açılmaz; geçersiz bağlam, limit veya ağ hatası kullanıcıya kısa biçimde bildirilir.

## Kaynak ve kontrol

`app/ui/customer.tsx`, `app/ui/shared.tsx`, `app/q/[code]/page.tsx` ve `app/page.tsx`. API: [[08 - API Haritasi]].

Kabul: doğru kafe/masa, açık rıza tercihi, tekrar gönderim koruması, dar ekranda erişilebilir form. Uygulama düzeyinde girişsiz tasarlanmıştır; eski özel yayın kapısı ayrıca oturum isteyebilir.
