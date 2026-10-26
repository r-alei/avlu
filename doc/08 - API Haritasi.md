---
type: architecture
updated: 2026-10-26
tags: [avlu, mimari, api]
---
# API haritası

Üst: [[00 - Proje Beyni]] · İlgili: [[07 - Sayfa Haritasi]]

Buradaki “müşteri” erişimi uygulama düzeyini anlatır. Mevcut özel Sites yayınının dış erişim kapısı bundan ayrıdır.

| Uç | İşlem | Erişim / tüketen ekran |
| --- | --- | --- |
| `/api/context` | GET: QR veya şubeden marka/masa bağlamı | [[S01 - Musteri Bildirimi]] |
| `/api/feedback` | POST: mesaj gönder; GET: özel anahtarla takip | [[S01 - Musteri Bildirimi]], [[S02 - Bildirim Takibi]] |
| `/api/admin/feedback` | GET/PATCH: şube mesajları ve durum | [[S03 - Isletme Bildirimleri]]; üyelik gerekir |
| `/api/admin/qr` | GET/POST: şubenin QR'ları | [[S04 - Masa QR Kodlari]]; sahip/yönetici |
| `/api/platform/organizations` | GET/POST: liste ve kurulum; PATCH: marka/ad | [[S06 - Platform Yonetimi]], [[S07 - Yeni Kafe Kurulumu]]; PATCH ayrıca ilgili sahip |
| `/api/platform/branches` | POST: ek şube ve QR'lar | Platform veya ilgili işletme sahibi |
| `/api/invitations` | POST: davet oluştur; PATCH: kabul | [[S05 - Ekip ve Ayarlar]], [[S08 - Davet Kabul]] |
| `/api/team` | GET: ekip/davetler; DELETE: iptal/yetki kaldır | Yetkili işletme/şube kapsamı |
| `/api/logo/{organizationId}` | GET: logo; POST: ham görüntü | Görsel müşteri tarafında okunabilir; yükleme platform/sahip |

## Sözleşme notları

- Yönetim istekleri `branchId` üzerinden yetki kapsamı seçer; kimlik tek başına yetki değildir.
- Müşteri formundaki `qrCode` ve `branchId` uyuşmalıdır.
- Takip GET isteği `x-feedback-token` başlığını kullanır.
- Kategori: Genel, Hizmet, Sipariş, Temizlik, Ortam.
- Mesaj: 1–500 karakter; yanıt: 1–300 karakter.
- Durumlar yalnızca Yeni → İlgileniliyor → Çözüldü sırasıyla ilerler.
- Davet mevcut uygulamada yedi gün geçerlidir; otomatik e-posta yoktur.
- JSON gövdesi en fazla 8 KB; logo ayrı olarak en fazla 256 KB ve 2048×2048 PNG/JPEG/WebP kabul eder.

Kaynak: `app/api/`, `app/lib/domain.ts`, `app/lib/tenancy.ts`, `app/lib/invites.ts`.
