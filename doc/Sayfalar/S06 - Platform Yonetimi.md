---
type: page
status: prototype
tags: [avlu, sayfa, platform]
---
# S06 — Platform yönetimi

Üst: [[07 - Sayfa Haritasi]] · **Adres:** `PLATFORM_PATH` (`app/lib/platform-path.ts`). Rastgele ve listelenmeyen adres; yönetici dışındaki herkese 404. Giriş: `/giris?return_to=<PLATFORM_PATH>`.

**Amaç:** Ürünü işleten kişinin kafeleri ve erişimleri kurması.

## Ekran

Kafe listesi, şubeler ve müşteri sayfası bağlantıları, yeni kafe butonu, işletme ayarları ve ekip yönetimi. [[S07 - Yeni Kafe Kurulumu]] formu bu panelde açılır.

Platform yöneticisi kafe ve erişim yönetebilir. Bu yetki, müşteri mesajlarını okumak için işletme üyeliğinin yerine geçmez.

## Davranış

Kimlik ve platform rolü sunucuda doğrulanır. Girişsiz ziyaretçi [[S09 - Giris ve Erisim]] ekranına yönelir; yetkisiz hesap yönetim verisi alamaz.

## Kaynak ve geçiş notu

`app/<PLATFORM_PATH>/page.tsx`, `app/ui/platform.tsx`, `/api/platform/organizations`.

Erişim her istekte `requirePlatformAdmin` (`platform_admins` tablosu) ile denetlenir; rastgele adres yalnızca tarayıcı botlarını uzak tutan ek katmandır. İşletme panelindeki "Platform yönetimi" bağlantısı (`platformPath` prop'u) yalnızca platform yöneticisine gönderilir, diğer kullanıcıların tarayıcı paketine girmez.
