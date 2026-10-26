---
type: page
status: prototype
tags: [avlu, sayfa, platform]
---
# S06 — Platform yönetimi

Üst: [[07 - Sayfa Haritasi]] · **Adres:** `/yonetim`.

**Amaç:** Ürünü işleten kişinin kafeleri ve erişimleri kurması.

## Ekran

Kafe listesi, şubeler ve müşteri sayfası bağlantıları, yeni kafe butonu, işletme ayarları ve ekip yönetimi. [[S07 - Yeni Kafe Kurulumu]] formu bu panelde açılır.

Platform yöneticisi kafe ve erişim yönetebilir. Bu yetki, müşteri mesajlarını okumak için işletme üyeliğinin yerine geçmez.

## Davranış

Kimlik ve platform rolü sunucuda doğrulanır. Girişsiz ziyaretçi [[S09 - Giris ve Erisim]] ekranına yönelir; yetkisiz hesap yönetim verisi alamaz.

## Kaynak ve geçiş notu

`app/yonetim/page.tsx`, `app/ui/platform.tsx`, `/api/platform/organizations`.

Bu panelin mevcut sürümü Sites kimliğine bağlıdır. Kullanıcıya ait nihai hesap/giriş yapısı [[11 - Urun Sahipligi ve Gecis]] kapsamında netleştirilecek.
