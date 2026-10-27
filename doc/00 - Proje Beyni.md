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
> Son ürün commit'i `fd36930`: yönlendirme güvenliği (`e118891`), bildirim çakışması/yarış koşulu (`6606345`), lint ve `check` entegrasyonu (`a522659`), `0002` auth migration'ı ve ana uygulama oturum yapılandırması (`1d952d9`), parola sıfırlama (`/parola-sifirla`), yetkisiz kalan açık davetlerin atomik iptali (`5c8a74e`) ve yapılandırılmamış e-posta gönderiminde 503 fail-closed koruması (`fd36930`) tamamlandı; 24 birim testi ve tüm API/UI kontrolleri geçti. Aşamalar [[12 - Devir Metni]] içinde; kanıtlar [[14 - Calisma Gunlugu]] içinde.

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
