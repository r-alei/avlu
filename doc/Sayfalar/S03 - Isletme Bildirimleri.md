---
type: page
status: prototype
tags: [avlu, sayfa, isletme]
---
# S03 — İşletme bildirimleri

Üst: [[07 - Sayfa Haritasi]] · Giriş: [[S09 - Giris ve Erisim]]

**Adres:** `/isletme?sube={id}`.

**Amaç:** Yetkili ekip mesajı görsün, yanıtlasın ve durumunu ilerletsin.

## Ekran

Yetkili şube seçimi, durum sayıları ve filtreleri, bildirim listesi, seçili mesaj, yanıt alanı ve uygun sonraki durum butonu. Yetkiye göre [[S04 - Masa QR Kodlari]] ve [[S05 - Ekip ve Ayarlar]] açılır.

## Davranış ve yetki

Sahip tüm işletmesinin, yönetici/personel atanmış şubenin mesajlarına ulaşır. Platform rolü tek başına yetmez. Başka şube parametresi veya mesaj kimliğiyle kapsam aşılamaz.

Panel son 500 mesajı gösterir ve yaklaşık beş saniyede bir yenilenir. Aynı durum iki oturumdan değiştirilirse eski istek reddedilir. Boş liste, kayıt seçilmemesi ve ağ hatası durumları bulunur.

## Kaynak ve kontrol

`app/isletme/page.tsx`, `app/ui/admin.tsx`, `app/lib/tenancy.ts`.

Kabul: farklı üyelikler arasında doğru şube seçimi; işletmeler arası veri sızıntısı olmaması; müdahalenin [[S02 - Bildirim Takibi]] ekranına yansıması.
