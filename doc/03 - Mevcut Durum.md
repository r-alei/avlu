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

Son ürün adımları: Uygulama deneysel `vinext` katmanından çıkarılıp standart **Next.js 16 (`next dev` / `next build` / `next start`)** ve yerleşik `node:sqlite` (`app/lib/runtime.ts`) çalışma ortamına taşındı. Tahmin edilebilir `/k/{isletme}/{sube}` rotası (`404`) ve QR'sız bildirim gönderimi kapatılarak bütün müşteri bildirimleri 32 karakterlik tahmin edilemez `/q/{kod}` bağlantılarına kilitlendi. `/` ana sayfası (eski `/?qr=...` uyumluluğu korunarak) Avlu ürün tanıtımı ve işletme giriş vitrinine (`app/ui/landing.tsx`) dönüştürüldü. `/giris`, `/kayit`, `/eposta-dogrulama`, `/parola-sifirla`, `/cikis` ekranları kendi e-posta/parola oturum sistemimizle varsayılan olarak çalışıyor.

Güncel `npm run check` (TypeScript, ESLint, 24 birim testi ve `next build`), `npm run test:api` ve `npm run test:auth-ui` doğrudan standart Next.js 16 sunucusu üzerinde geçti. Gerçek e-posta gönderim sağlayıcısı, kalıcı secret/HTTPS ile canlı ortam kurulumu ve varsa eski hesap taşıması halen açık.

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

## Kullanıcı adıyla giriş — 2026-11-02

Yeni kayıtlarda ad, benzersiz kullanıcı adı, e-posta ve parola istenir. Kullanıcı adı 3–30 karakterdir; a–z, rakam, nokta ve alt çizgi kabul edilir. Baş/son boşluklar temizlenir; büyük/küçük harf fark etmez. Giriş alanı e-posta veya kullanıcı adı kabul eder. E-posta doğrulaması zorunlu kalır; doğrulama ve parola sıfırlama e-postayla yapılır. Kullanıcı adıyla doğrulanmamış girişten doğrulama ekranına geçildiğinde e-posta ayrıca girilir.

Rust `sign-in/username` ucu mevcut parola/oturum/doğrulama kontrollerini kullanır. `0006_auth_usernames.sql`, kullanıcı adlarını kullanıcıya bağlı ayrı tabloda tutar; eski hesaplara otomatik ad atanmaz ve e-posta girişleri korunur. Migration sunucu açılışında uygulanır. Legacy Next/Better Auth sunucusu kullanıcı adı akışına geçirilmedi; güncel varsayılan Rust'tır. Canlı yayın ve mevcut yerel hesap değişikliği yapılmadı.

## Eski hesapların kullanıcı adı geçişi — 2026-11-02

Kullanıcı adı olmayan mevcut hesaplar, başarılı e-posta/parola girişinden sonra kullanıcı adı seçme ekranı görür. “Şimdilik e-postayla devam et” ile atlanabilir; sonraki girişte tekrar sunulur. Kullanıcı adı rastgele atanmaz. Doğrulanmış oturumla `POST /api/auth/set-username` yalnız oturum sahibine ilk kullanıcı adını kaydeder; başka kullanıcı ID'si gönderilmesi hesabı değiştirmez. Benzersizlik transaction ve veritabanı kısıtıyla korunur. Aynı adla tekrar istek güvenlidir, kayıtlı adı değiştirme bu kapsamda yoktur. Hesap ID'si, parola, e-posta ve üyelikler korunur.

## Vercel / Next kullanıcı adı düzeltmesi — 2026-11-02

Önceki kullanıcı adı çalışması yalnız Rust sunucusunda uygulanmıştı; `vercel.json` ise hâlâ `build:vercel` ile Next/Better Auth yayınlıyor. Bu yolda kayıt formundaki kullanıcı adı yok sayılıyor, `/sign-in/username` bulunamıyor ve e-postayla girişten sonra ad seçimi yeniden görünüyordu. Varsayılan yerel Rust testleri bu yayın uyumsuzluğunu kapsamıyordu.

Next/Better Auth username eklentisi etkinleştirildi; kayıt, kullanıcı adıyla giriş, oturum yanıtı ve eski hesaba ilk kullanıcı adı seçimi desteklenir. Rust ile aynı `auth_users.username` sütunu kullanılır. `0007_shared_username.sql`, önceki Rust tablosundaki kullanıcı adlarını bu sütuna taşır; hesap kimlikleri/üyelikler korunur. Eski `auth_usernames` tablosu tarihsel migration olarak durur, yeni kayıtların kaynağı değildir. Vercel build migration adımı yeni sütunu uygulamadan kod yayınlanmamalıdır.

Yeni kayıt sırasında ad seçilmişse girişte tekrar sorulmaz. Önceki hatalı Next sürümünde girilen ad sunucuda kaydedilmediğinden geri kazanılamaz; etkilenen hesap bir kez e-postayla giriş yapıp adını seçebilir.

Doğrulama: Next ve Rust sunucularında ayrı izole koşularla HTTP API ve gerçek tarayıcı kayıt/doğrulama/kullanıcı adıyla giriş/eski hesap akışları geçti. 35 birim testi, 7 Rust auth testi, TypeScript, odaklı ESLint ve Clippy geçti. Migration testi mevcut Rust kullanıcı adının ve adsız hesabın korunmasını doğrular. Canlı veritabanında test hesabı açılmadı.
