---
type: status
updated: 2026-10-27
tags: [avlu, durum]
---
# Mevcut durum

Üst: [[00 - Proje Beyni]]

## Kodun bulunduğu yer

`C:\Users\ralei\Desktop\new\avlu`

Dokümantasyon eklenmeden önceki temel commit: `a882b70d6d64e9d31915b3cecf19751f816ecdd6`.

Kullanıcıya ait `r-alei/avlu` özel GitHub deposuna kod, geçmiş ve dokümanların ilk aktarımı doğrulandı (`68eb7ee`). Yerel `main`, `origin/main` dalını takip ediyor. Çalıştırma/yayın araçlarında Sites bağımlılıkları halen var; kaynak kod aktarımı canlı veriyi veya barındırmayı taşımadı.

## Çalışan prototip

- Anonim mesaj formu; kategori ve isteğe bağlı masa bilgisi.
- Kalıcı mesaj kaydı ve özel anahtarla takip.
- Sıralı durum değişiklikleri ve yanıt geçmişi.
- Birden fazla işletme ve şube.
- Platformdan kafe kurma; 1–200 masa için QR oluşturma.
- Sahip, yönetici ve personel üyelikleri.
- Yedi günlük, tek kullanımlık, doğrulanmış e-postaya bağlı davet.
- Logo yükleme ve işletmeye özel tema.
- İşletmeler/şubeler arasında sunucuda erişim kontrolü.
- Eski Avlu / Moda QR ve takip bağlantılarıyla uyumluluk.

## Önceki geliştirme turunda doğrulananlar

7 birim testi, TypeScript kontrolü, üretim derlemesi, eski akış ve çok kafeli API testleri geçti. Son prototip yayını başarılı oldu. Gerçek tarayıcıda mobil görünüm ve klavye etkileşimi doğrulanamadı.

2026-10-27 yerel temel kontrolünde üretim build'i, eski akış API testi ve çok kafeli API testi yeniden geçti. Yerel `/`, `/isletme`, `/yonetim`, `/takip` ve `/api/context` istekleri HTTP 200 döndü. Bunlar gerçek tarayıcı veya üretim oturumu doğrulaması değildir. Güncel toplu kontrol `npm run check`, yerel yazma testi `npm run test:api` komutudur.

## Eksikler ve sınırlamalar

Son ürün adımları: `/giris`, `/kayit`, `/eposta-dogrulama`, `/cikis`, `/parola-sifirla` ekranları eklendi; normalizasyon sonrası dış yönlendirme açığı (`/a/..//example.org`) kapatıldı (`e118891`). Bildirim gönderiminde eşzamanlı aynı token yarış koşulu kontrolü ve 409 çakışmasında token'ı körlemesine sıfırlamadan “Mevcut bildirimi takip et” / “Yeni bildirim başlat” seçenekleri eklendi (`6606345`). React lint hataları giderilip `npm run lint` ana `check` akışına dahil edildi (`a522659`). Better Auth şeması `drizzle/0002_omniscient_blue_marvel.sql` ile (`spike_mail` hariç) `db/schema.ts` içine alındı; kendi e-posta/parola oturum sistemimiz (`AVLU_AUTH_MODE=session`) artık ana uygulamanın ve API testlerinin varsayılan giriş sistemidir (ChatGPT ile giriş kullanılmaz). Parola sıfırlama akışı ve yetkisi kaldırılan üyenin yetkisiz kalan açık davetlerinin atomik iptali eklendi (`5c8a74e`, `fd36930`).

Güncel `npm run check`: TypeScript, ESLint, 24 birim testi ve üretim build'i başarılı. `AVLU_AUTH_MODE=session npm run build`, `npm run test:api`, `npm run auth-spike:typecheck`, `npm run auth-spike:build`, `npm run test:auth-ui` ve `npm run auth-spike:smoke` geçti. Gerçek e-posta gönderim sağlayıcısı, kalıcı secret/HTTPS ile canlı ortam kurulumu ve varsa eski hesap taşıması halen açık.

Bağımsız runtime deneyinde müşteri akışı Sites/connector eklentileri olmadan derlenmiş yerel Worker üzerinde geçti. Ayrı D1 ve derleme varlıkları kullanıldı; sahte başlık/çerez yönetim erişimi vermedi. Güncel `npm run check` 15 testle geçti. Ayrıntı ve sınırlar: [[16 - Bagimsiz Calisma Denemesi]]. Deneyde gerçek işletme girişi bilerek yoktur; ana uygulamanın varsayılan giriş/yayın yapılandırması değiştirilmedi.

Kimlik sınırı turunda `npm run check` yeniden geçti: 13 birim testi, TypeScript ve build. Yeni 6 test kimlik başlıklarının çözümü ve güvenli giriş/çıkış dönüş adreslerini kapsıyor. Eski ve çok işletmeli API testleri de yeniden geçti; sahte kimlik başlıklarıyla giriş reddi korunuyor. Yeni kimlik modülleri ve iki yeni test dosyasında hedefli ESLint geçti. Bu adım Sites adaptörünü kaldırmaz; bağımsız oturum sistemi henüz yoktur.

- Kaynak depo geçişi tamamlandı; kullanıcıya ait barındırma/alan adı ve veri geçişi tamamlanmadı. Kullanıcı hesapları mimari netleştikten sonra sağlayacak.
- Üretim giriş sistemi ve barındırma kararı açık.
- Sites yayını özel; davet tek başına Site erişimi vermez.
- Müşterilerin girişsiz gerçek kullanım yayını açılmadı.
- Push, otomatik saklama/silme, ödeme ve gelişmiş raporlar yok.
- Kafe pilotu ve gerçek kullanım ölçümleri yapılmadı.

Eski prototip: [Müşteri ekranı](https://avlu-musteri-sesi.mightyyak11.chatgpt.site/) · [Platform paneli](https://avlu-musteri-sesi.mightyyak11.chatgpt.site/yonetim)

Bu adresler nihai ürün alan adı olarak kararlaştırılmış değildir. Sonraki adım: [[11 - Urun Sahipligi ve Gecis]].
