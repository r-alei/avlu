---
type: moc
status: current
updated: 2026-10-27
tags: [avlu, merkez]
---
# Avlu — Proje Beyni

> [!important] Projenin güncel yönü
> Kullanıcı hazır bir site teslimi istemiyor. Kendi ürününü geliştirip kendi hesapları, kod deposu, alan adı ve altyapısıyla siteleştirmek istiyor. Mevcut uygulama, bu ürün için değerlendirilecek çalışan prototiptir.

**Amaç:** Kafede dile getirilemeyen sorunları müşteriden isimsiz alıp işletmenin çözümüne ulaştırmak.

**Akış:** QR → mesaj → müdahale → takip.

**Başlangıç:** [[12 - Devir Metni]] · [[03 - Mevcut Durum]] · [[10 - Yol Haritasi]]

> [!note] Duraklama ve devir — 2026-10-27
> Son ürün adımı: standart Next.js 16 (`node:sqlite` + yerel dosya depolama adaptörü `app/lib/runtime.ts`) geçişi, tahmin edilebilir `/k/{isletme}/{sube}` adreslerinin kapatılıp bildirimlerde 32-haneli benzersiz `qrCode` (`/q/{kod}`) zorunluluğu ve `/` ana sayfasının Avlu ürün tanıtım + işletme giriş vitrini yapılması tamamlandı; 24 birim testi, `npm run test:api` ve gerçek tarayıcı `npm run test:auth-ui` kontrolleri Next.js 16 sunucusu üzerinde geçti. Aşamalar [[12 - Devir Metni]] içinde; kanıtlar [[14 - Calisma Gunlugu]] içinde.

## Ürün

- [[01 - Amac ve Problem]]
- [[02 - Roller ve Kullanim Akislari]]
- [[04 - Kararlar ve Tasarim Ilkeleri]]
- [[11 - Urun Sahipligi ve Gecis]]
- [[13 - Acik Sorular ve Riskler]]

## Sistem

- [[05 - Mimari]]
- [[15 - Hedef Mimari ve Ilk Surum|Hedef mimari ve geliştirme paketleri — öneri]]
- [[16 - Bagimsiz Calisma Denemesi|Sites olmadan müşteri akışı — deney sonucu]]
- [[17 - Oturum ve Davet Denemesi|Gerçek oturum ve doğrulanmış e-postayla davet — yerel deney]]
- [[06 - Veri Modeli ve Erisim]]
- [[07 - Sayfa Haritasi]]
- [[08 - API Haritasi]]
- [[09 - Gelistirme ve Dogrulama]]

## Haritalar

- [[Proje Haritasi.canvas|Görsel proje haritası]]
- [[Sayfa Akislari.canvas|Görsel ekran akışları]]
- [[07 - Sayfa Haritasi|Uygulama sayfaları ve geçişler]]
- Obsidian **Graph view**: notlar arasındaki bütün bağlantılar.

Son çalışma: [[14 - Calisma Gunlugu]]

## Bu kasanın kullanımı

`C:\Users\ralei\Desktop\new\avlu\doc` klasörünü Obsidian'da **Open folder as vault / Klasörü kasa olarak aç** ile aç. İlk not bu sayfadır. Ek dosyalar `90 - Ekler` içine gider.

Kod proje kökünde, bilgi merkezi `doc` içindedir. Bir karar değişirse önce [[04 - Kararlar ve Tasarim Ilkeleri]], iş tamamlanırsa [[03 - Mevcut Durum]], yeni sohbete geçerken [[12 - Devir Metni]] güncellenir.

Gizli anahtar, gerçek müşteri mesajı, kişisel e-posta listesi veya ortam değişkeni değeri bu kasaya yazılmaz.
