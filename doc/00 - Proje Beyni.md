---
type: moc
status: current
updated: 2026-10-31
tags: [avlu, merkez]
---
# Avlu — Proje Beyni

> 2026-11-02 yayın uyumluluğu: Vercel yapılandırması Next/Better Auth kullanmaya devam ediyor. Kullanıcı adı desteği bu sunucuya da eklendi; Rust ile ortak `auth_users.username` kaydı kullanılır. Ayrıntı ve doğrulama: [[20 - Rust Gecis Durumu]].

> 2026-11-02: Kayıtta benzersiz kullanıcı adı; girişte e-posta veya kullanıcı adı desteği eklendi. E-posta doğrulaması korunur. Eski hesaplar e-postayla giriş yapar; ardından isteğe bağlı kullanıcı adı seçer. [[20 - Rust Gecis Durumu]].

> Güncel teknik durum — 2026-10-31: Sunucu Rust/Axum'a, mevcut React arayüzü Vite'a taşındı. Varsayılan çalıştırma komutları Rust kullanır. Güncel bilgi için [[20 - Rust Gecis Durumu]] ve kök README esas alınmalıdır. Aşağıdaki eski Next/yayın notları tarihsel bağlamdır; canlıya deploy yapılmadı.

> Güncel tasarım — 2026-10-31: Kullanıcı Gökyüzü paletini seçti: açık mavi, krem, koyu yazı ve limon vurgu. Tema uygulandı; parola alt sınırı 6 karakter. [[04 - Kararlar ve Tasarim Ilkeleri]] ve [[20 - Rust Gecis Durumu]].

> [!important] Projenin güncel yönü
> Kullanıcı hazır bir site teslimi istemiyor. Kendi ürününü geliştirip kendi hesapları, kod deposu, alan adı ve altyapısıyla siteleştirmek istiyor. Mevcut uygulama, bu ürün için değerlendirilecek çalışan prototiptir.

**Amaç:** Kafede dile getirilemeyen sorunları müşteriden isimsiz alıp işletmenin çözümüne ulaştırmak.

**Akış:** QR → mesaj → müdahale → takip.

**Başlangıç:** [[12 - Devir Metni]] · [[18 - Is Modeli ve Altyapi Kararlari]] · [[03 - Mevcut Durum]] · [[10 - Yol Haritasi]]

> [!note] Durum — 2026-10-28
> İş modeli netleşti: **satışla açılan abonelik**; kafeyi platform yöneticisi gizli panelden kurar, sahip davetle katılır. Yayın hedefi **Vercel (ücretsiz) + Turso (bulut SQLite, ücretsiz)**; kullanıcı aylık ücret istemedi. Vercel ücretsiz planı ticari kullanıma kapalı: ilk ödeme yapan kafede Vercel Pro'ya veya Render'a (`render.yaml` duruyor) geçilir. E-posta gönderimi **Spacemail SMTP** (`help@repetion.com`, `mail.spacemail.com:465`) ile kodda hazır; şifre yalnızca `.env.local` ve Render paneline girilir. Sıradaki: Turso + Vercel hesapları → ilk yayın → QR basmadan önce kalıcı adres (ör. `avlu.repetion.com`). Ayrıntı ve gerekçeler: [[18 - Is Modeli ve Altyapi Kararlari]]. Aşamalar [[12 - Devir Metni]], kanıtlar [[14 - Calisma Gunlugu]].

## Ürün

- [[01 - Amac ve Problem]]
- [[02 - Roller ve Kullanim Akislari]]
- [[04 - Kararlar ve Tasarim Ilkeleri]]
- [[18 - Is Modeli ve Altyapi Kararlari]]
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
