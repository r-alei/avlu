---
type: page
status: prototype
tags: [avlu, sayfa, erisim]
---
# S08 — Davet kabulü

Üst: [[07 - Sayfa Haritasi]] · **Adres:** `/davet#anahtar`.

Giriş: [[S07 - Yeni Kafe Kurulumu]] veya [[S05 - Ekip ve Ayarlar]] tarafından üretilen bağlantı.

## Akış

Davet anahtarı aynı sekmede geçici saklanır. Kullanıcı gerekli hesapla giriş yapar. “Daveti kabul et” işlemiyle üyelik oluşur; ilgili şubenin [[S03 - Isletme Bildirimleri]] ekranı açılır.

## Koşullar ve hatalar

- Doğrulanmış hesap e-postası davet edilen adresle eşleşmeli.
- Davet yedi gün içinde, iptal edilmeden ve yalnızca bir kez kullanılmalı.
- İki eşzamanlı kabulden sadece biri başarılı olmalı.
- Yanlış hesapta farklı hesapla giriş seçeneği sunulmalı.

Özel Sites yayınında uygulama daveti, dıştaki Site erişim kapısını açmaz. Bu kısıt bağımsız ürün geçişinde ele alınmalı; kullanıcıya ait ürünün kalıcı davranışı olarak kabul edilmez.

Kaynak: `app/davet/page.tsx`, `app/ui/invite.tsx`, `app/lib/invites.ts`.
