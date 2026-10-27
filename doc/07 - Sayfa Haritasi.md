---
type: moc
updated: 2026-10-26
tags: [avlu, sayfa, harita]
---
# Sayfa haritası

Üst: [[00 - Proje Beyni]]

Görsel karşılığı: [[Sayfa Akislari.canvas]]

Bu harita mevcut prototipin ekranlarını gösterir. Sekme/form olan parçalar ayrı URL gibi sunulmamıştır. Hedef bağımsız üründe adresler korunabilir; henüz yeniden tasarlanmış değildir.

| Sayfa | Adres / konum | Kullanıcı | Durum |
| --- | --- | --- | --- |
| **Ürün Tanıtım Vitrini** | `/` | Ziyaretçiler ve işletme adayları | Kodda mevcut (`app/ui/landing.tsx`) |
| [[S01 - Musteri Bildirimi]] | `/q/{kod}` ve eski `/?qr={kod}` (`/k/...` kapatıldı) | Masadaki müşteri | Kodda mevcut |
| [[S02 - Bildirim Takibi]] | `/takip#anahtar` | Bağlantıya sahip kişi | Kodda mevcut |
| [[S03 - Isletme Bildirimleri]] | `/isletme?sube={id}` | Yetkili ekip | Kodda mevcut |
| [[S04 - Masa QR Kodlari]] | İşletme panelinin QR sekmesi | Sahip / yönetici | Kodda mevcut |
| [[S05 - Ekip ve Ayarlar]] | İşletme panelinin ekip/ayar sekmesi | Sahip / yönetici | Kodda mevcut |
| [[S06 - Platform Yonetimi]] | `PLATFORM_PATH` (`app/lib/platform-path.ts`; rastgele, listelenmeyen adres; yönetici dışındaki herkese 404) | Platform yöneticisi | Kodda mevcut |
| [[S07 - Yeni Kafe Kurulumu]] | Platform panelinin yeni kafe formu | Platform yöneticisi | Kodda mevcut |
| [[S08 - Davet Kabul]] | `/davet#anahtar` | Davet edilen hesap | Kodda mevcut |
| [[S09 - Giris ve Erisim]] | Korumalı sayfalardaki giriş/erişim ekranları | İşletme / platform | Mevcut sağlayıcıya bağlı |

```mermaid
flowchart TD
  QR[Masadaki QR] --> C[Müşteri bildirimi]
  C --> T[Özel takip ekranı]
  LOGIN[İşletme girişi] --> INBOX[Bildirimler]
  INBOX --> QRADMIN[Masa QR kodları]
  INBOX --> TEAM[Ekip ve ayarlar]
  PLATFORM[Platform yönetimi] --> NEW[Yeni kafe]
  NEW --> INVITE[Davet kabulü]
  INVITE --> INBOX
  INBOX -->|Durum ve yanıt| T
```

Müşteri sayfasından işletme girişine bağlantı bulunmaz. Yönetim adresi ayrı paylaşılır.

Henüz kapsamda olmayan sayfalar: pazarlama sitesi, herkese açık işletme kaydı, ödeme/abonelik, gelişmiş raporlar. Varlarmış gibi tasarım veya satış vaadi oluşturma.
