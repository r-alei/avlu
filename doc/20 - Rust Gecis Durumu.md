# Rust geçişi

Güncelleme: 2026-10-31

Kullanıcı geçişin yönetimini ve kod yazımını Codex'e bıraktı. React tasarımı korunacak; sunucu Rust'a taşınacak. Her küçük düzenlemeden sonra bütün testleri tekrarlamak yerine ilgili aşamanın davranışları doğrulanacak.

## Hedef

- Rust / Axum sunucu, mevcut API yolları ve JSON alanları.
- Mevcut React bileşenleri, geçiş sonunda Vite ile derlenen arayüz.
- Mevcut SQLite şeması ve SQL migration dosyaları; Turso bağlantısı için libSQL.
- Mevcut kullanıcılar, parola özetleri, işletmeler, QR ve takip bağlantıları korunur.
- Yayına geçiş ayrı adım; gerçek veriler üzerinde deneme yapılmaz.

## Aşamalar

1. **Veri katmanı ve müşteri API'si:** `server/` altında gerçek Rust uygulaması. Migration, backfill, QR bağlamı, mesaj gönderme/takip, logo okuma. İnşa ve müşteri akış testleri.
2. **Oturum ve e-posta:** Mevcut parola biçimi, kayıt/giriş/çıkış, doğrulama/sıfırlama, SMTP, gönderim limitleri ve bildirimler. Yerelde test e-posta kutusu.
3. **İşletme yönetimi:** Yetkiler, mesaj durumları, QR, davet/ekip, işletme/şube/marka/logo.
4. **React bağlantısı ve teslim:** Next sayfa kabuğunu Vite girişine taşı, Rust ile aynı origin altında sun. Mevcut API ve tarayıcı testlerini Rust üzerinde çalıştır. Çalıştırma/yayın belgelerini güncelle.

## Güncel durum

- Faz 0 tamamlandı: izole Node referansı, 34 birim testi, iki API akışı ve altı tarayıcı grubu önceki incelemede doğrulandı.
- Aşama 1 tamamlandı: migration/backfill, QR bağlamı, müşteri gönderim/takip, logo okuma ve transaction testleri geçti.
- Aşama 2 tamamlandı: kayıt, doğrulama, giriş/çıkış, parola sıfırlama, mevcut scrypt hash uyumluluğu, imzalı session çerezleri, SMTP ve bildirimler Rust'ta.
- Aşama 3 tamamlandı: yönetim uçları, yetki kapsamları, davet yarışı, son owner, QR, logo/marka ve ekip davranışları mevcut API betikleriyle Rust üzerinde doğrulandı.
- Aşama 4 tamamlandı: Vite React build'i Rust'tan sunuluyor. Mevcut iki API betiği ve altı Playwright test grubu Rust + React üzerinde geçti. Varsayılan dev/build/start komutları Rust'a geçirildi; yayın Dockerfile/Render Docker olarak hazırlandı.
- Rust varsayılan olarak ayrı `data/avlu-rust.sqlite` dosyası kullanır; `.env.local` kendiliğinden yüklenmez.
- Eski Next kaynakları geri dönüş/referans olarak tutuldu; varsayılan sunucu artık Rust. `.env.local` veya canlı ortam değiştirilmedi. Yayın yapılmadı.
- Turso bağlantısı derlemeye dahil; uzak hesap üzerinde kontrol yapılmadı.
- Kullanıcıya ait `app/globals.css`, `app/ui/landing.tsx` ve `doc/Proje Haritasi.canvas` değişiklikleri korunuyor.

## Doğrulama

- Rust'ta altı test geçti: Node üretimli parola hash fixture'ı, hesap akışı, müşteri gönderimi/çakışma/sınırlar, migration/transaction/BLOB/yedek ve public e-posta gönderim sınırı.
- `cargo clippy --all-targets -- -D warnings`: geçti.
- `npm run typecheck`: geçti.
- `npm run lint`: geçti. React bileşenlerinde artık uygulanmayan Next navigasyon/görsel önerileri kapatıldı.
- `node tests/isolated.mjs --rust`: 34 referans birim testi, iki gerçek HTTP API betiği, altı gerçek tarayıcı grubu geçti.
- `npm run build`: optimize Rust binary ve Vite arayüzü üretildi.
- `node tests/isolated.mjs --rust --release`: final release binary üzerinde aynı 34 referans testi, iki API betiği ve altı tarayıcı grubu geçti; test verileri temizlendi.
- Gerçek Turso, gerçek SMTP ve Docker/Render deploy bu yerel kabulün dışında. Kod yerelde çalışıyor; herhangi bir canlı sistem kesilmedi veya veri taşınmadı.

## Sonraki ürün düzenlemeleri — 2026-10-31

- Kullanıcı isteğiyle yeni parola alt sınırı 12'den 6 karaktere indirildi. 6–8 karakterlik parolalar kabul edilir; üst sınır 128 kalır ve mevcut uzun parolalar kullanılabilir.
- Rust kayıt/sıfırlama doğrulaması, React formu/yardım metinleri ve legacy auth ayarı eşitlendi. Altı karakterle kayıt/giriş, sekiz karaktere sıfırlama ve beş karakterin reddi odaklı Rust testinde doğrulandı. Vite build ve auth-form testleri geçti.
- Çalışan geliştirme binary'si Windows tarafından kilitli olduğundan odaklı test `cargo test --release --test auth registration_verification_login_reset_and_logout` ile yapıldı. Açık uygulama yeniden başlatıldığında yeni parola kuralı etkinleşir.
- Kullanıcı üç önizlemeden ilk seçenek Gökyüzü'nü seçti. Referans https://haoqi.design/. Gökyüzü teması ana sayfa, giriş, müşteri ve yönetim ekranlarına uygulandı: zemin `#c5e3ef`, krem `#fffdf5`, mürekkep `#162620`, limon `#d3ff40`.
- Eski varsayılan `#a52d51` / `#3f1d31` ikilisini kullanan branding kayıtları `sky-default-theme-v1` veri işaretiyle bir kez güncellenir. Özel renk ikilileri değiştirilmez. Yeni işletmeler ve pilot kayıt varsayılan olarak Gökyüzü kullanır.
- Odaklı Rust testi varsayılan renk dönüşümünü, özel marka korunmasını ve ikinci çalıştırmanın güvenli olmasını doğruladı. Branding testleri, Vite build ve TypeScript kontrolü geçti.
- Gerçek uygulamada geçici test veritabanıyla mobil müşteri/giriş, masaüstü ana sayfa/yönetim görüntüleri kontrol edildi: taşma veya yakalanmamış tarayıcı hatası yok. Görüntüler `outputs/sky/` altında (git dışında). Kullanıcının açık uygulaması kapatılmadı; yeni sunucu ayarları yeniden başlatmada etkinleşir.
- Kullanıcı ilk uygulamanın onaylanan önizlemeye oran/düzen olarak uymadığını belirtti. Müşteri ekranı `app/feedback.css` ile eski kart CSS'inden ayrıldı; tek 470px sütun, yalın kelime logosu, küçük ikon içermeyen konu seçenekleri, 88px mesaj alanı ve 44px düğme kullanıldı. İkinci başlık ve sürekli karakter sayacı kaldırıldı. Masa paylaşımı ve tüm beş konu korunur.
- Ana sayfa navigasyon ve örnek akış süsleri, yönetimde büyük istatistik kartları sadeleştirildi. Gerçek başlık değişikliğine göre tarayıcı testlerinin başlık beklentileri güncellendi. İzole release koşusunda 34 referans testi, iki API betiği ve altı tarayıcı grubu geçti; TypeScript kontrolü geçti.
- Son istek: Bildirim ayrıntısında doğrudan Yeni / İlgileniliyor / Çözüldü seçimleri eklendi (`app/ui/feedback-detail.tsx`). Mevcut sıralı 0→1→2 API kuralı korunur; sonraki duruma tıklamak varsayılan veya düzenlenmiş yanıtla hemen kaydeder. Mobilde mesaja tıklayınca ayrıntı görünür alana kaydırılır. Durumlar turuncu, mavi ve yeşil dolgu/kenar renkleriyle ayrılır (`app/status.css`).
- Ana sayfa eski landing bloklarından ayrıldı: geniş ızgaralı tam ekran sahne, kabartma “söyle.” tipografisi, müşteri ve ekip notları, konu/durum seçilebilen yerel örnek akış (`app/home.css`, `app/ui/landing.tsx`). İşletme girişi ve varsa son takip bağlantısı korunur.
- İzole release koşusunda 34 referans testi, iki API betiği ve yedi tarayıcı grubu geçti. Yeni tarayıcı kontrolü mesaja tıklama → İlgileniliyor → Çözüldü akışını, geri dönüşün engellenmesini, üç farklı durum rengini ve müşteri takibindeki sonucu doğrular. TypeScript ve değişen bileşenlerin lint kontrolü geçti. Mobil/masaüstü ekranlar ve ana sayfa örnek etkileşimi geçici verilerle kontrol edildi.

## Yerel giriş düzeltmesi — 2026-10-31

Eski SQLite dosyasında 3 hesap ve 30 bildirim bulundu; boş Rust veritabanı kullanıldığı için giriş yapılamıyordu. SQLite yedeği alındı ve yalnız yerel, Git dışında tutulan `.env.rust` dosyası mevcut `data/avlu.sqlite` dosyasına bağlandı. Parolalar ve hesaplar değiştirilmedi; kalıcı oturum anahtarı oluşturuldu.

`localhost` ile `127.0.0.1`, yalnız aynı HTTP(S) şeması ve portta yerel origin eşdeğeri kabul edilir. Genel alan adlarında kontrol değişmez; cross-site istekler reddedilir. Dönüş adresleri aynı kurala tabidir. Engellenen giriş adresi arayüzde anlaşılır mesaj verir.

Yerel hesap akışı: doğrulama ve parola sıfırlama ekranlarına yerel e-posta bağlantısı eklendi. Yalnız loopback origin + Local mail modunda çalışan POST local-mail ucu son bir saatin ilgili bağlantısını döndürür; public origin ve SMTP/Disabled modlarında 404 verir. Hesaplar otomatik doğrulanmaz ve parolaları değiştirilmez.

## Bildirim kartından işlem — 2026-10-31

Sağdaki ayrı bildirim paneli kaldırıldı. Bir bildirim kartına tıklamak durum seçeneklerini aynı kartta açar/kapatır; kartlar başlangıçta kapalıdır. Yeni → İlgileniliyor doğrudan kaydedilir. Çözüldü seçeneği, müşteriye iletilecek mesajı düzenleyip onaylamak için alttan açılan native dialog kullanır; Escape/Vazgeç durum değiştirmez. Başarı mesajları altta beş saniyelik toast olarak gösterilir. Otomatik beş saniyelik yenileme korunur; manuel yenileme canlı akış yanında küçük simgeye dönüştürüldü. Klavye, mobil taşma, iptal ve müşteriye ulaşan çözüm mesajı tarayıcı testinde doğrulandı.

## Sınırlı panel ve bildirim sayfalaması — 2026-10-31

Panel ekran yüksekliğini aşmaz; masaüstü sol menü ekran boyunda kalır. Bildirim alanının yüksekliğine göre sayfa başına 1–6 kayıt gösterilir. Önceki/sonraki kontrolleri ve kayıt aralığı altta sabittir; filtre değişimi ilk sayfaya döner. Açılan uzun bir kart yalnız bildirim alanında kayar. Gereksiz Canlı akış/Güncellemeler açık yazıları kaldırıldı; arka planda otomatik yenileme ve küçük manuel yenileme simgesi korundu. Mevcut API son 500 kayıt sınırı değişmedi. İzole tarayıcı testinde sayfa geçişleri, filtre sıfırlaması, masaüstü/mobil ekran sınırı ve önceki durum/çözüm akışları geçti.

## Altılı sayfa, masa yönetimi ve görsel yön — 2026-10-31

Sayfa başına kayıt sayısı kullanıcının isteğiyle sabit 6 oldu; geniş ekranda 2 sütun × 3 satır, telefonda tek sütun. Yenile simgesi kaldırıldı, otomatik güncelleme sürüyor. Çıkış yap bağlantısı belirgin buton görünümüne alındı ve yinelenen menü çıkışı kaldırıldı. Üst bölümün dikey boşlukları azaltıldı.

12 masa mevcut şubenin başlangıç ayarıydı. QR ekranında toplam masa sayısı 200’e kadar artırılabiliyor. POST /api/admin/qr isteği isteğe bağlı tableCount alır; sayı değişimi ve yeni kodlar aynı transaction içinde yazılır. Mevcut kodlar değişmez; mevcut masaları kaldıran azaltmalar reddedilir. QR yetkisi aynı kaldı. İzole tarayıcı testinde 16 masaya artış, eski kodun korunması, tekrarda idempotency, sınır ve personel yetkisi kontrolleri geçti. Gerçek şubenin masa sayısı kendiliğinden artırılmadı.

Müşteri ekranı masaüstünde iki sütuna açıldı, telefon formunda dış boşluk azaltılıp metin alanı büyütüldü; kodla çizilen özgün not illüstrasyonu eklendi. Nano Banana için 5 kopyalanabilir prompt doc/21 dosyasında; mockup ve gerçek asset işleri ayrıldı. Gerçek hesap veya müşteri verisi görsel modele gönderilmedi.

## Seçilen üç görsel — 2026-10-31

Yalnız kullanıcının masaüstünden seçtiği ffc05680, 1dfb3c12 ve aba07524 görselleri uygulamaya alındı. Orijinal JPG dosyaları frontend/assets altında korunur; Vite bunları sürümlü /assets URL’leriyle sunar. Eski SVG not çizimi kaldırıldı. Not müşteri ekranında, boş kutu boş bildirim listesinde kullanılır. JPG beyaz zemini CSS multiply ile sayfaya karışır; dosyada piksel değişikliği yapılmadı.

Masa kartı seçilen görselin CSS ile kadrajlanmış hali; masa numarası ve gerçek QR ayrı katmanlarla yerleştirilir. Yazdırma A4 yatayda iki A6 boy kart olarak ayarlandı. Geçici verilerle basılı kart görüntüsündeki QR OpenCV ile okundu ve müşteri yoluna gittiği doğrulandı. Diğer önerilen tasarım görselleri kullanılmadı.

## Tek sütun ve çözüm sonrası otomatik kapanma — 2026-10-31

Kullanıcı iki sütunu istemedi; bildirimler bütün ekran boyutlarında tek sütunda, sayfa başına 6 kayıt olarak gösteriliyor. Sorun metni 16 px ve 1.6 satır aralığına çıkarıldı; kapalı kartta iki satır, açılan kartta tam metin var. Zemin sıcak açık kâğıt; durum rengi yalnız sol kenar ve etikette. Başarılı çözüm gönderimi hem alttaki pencereyi hem açılmış kartı kapatır; klavye odağı kartın ana düğmesine döner. Hata/iptal kartı otomatik kapatmaz. İzole testler tek sütun, altılı sayfalama, metin boyutu ve otomatik kapanmayı doğruluyor.

## Sade bildirim kuyruğu — 2026-10-31

Durum sayaçları ve Tümü/Yeni filtreleri kaldırıldı. Kayıtlar durum önceliğiyle (yeni, ilgileniliyor, çözüldü), kendi durumları içinde tarihe göre sıralanır. Eski bir yeni bildirim, daha yeni ilgilenilen bildirimden önce gelir. Sayfa başına 6, tek sütun ve yüksekliği sınırlandırılmış satırlar kullanılır; liste kaydırma yapmaz. Kategori listede gösterilmez, yalnız ayrıntıda küçük metindir.

Yeni kayıtların yeşil noktasında 2.8 saniyelik yumuşak opacity/halo animasyonu var; diğer durumlar saat/onay simgeleri ve kısa geçişlerle gösterilir. prefers-reduced-motion tüm hareketleri kapatır. Mesaj 16 px; dar ekranda kısa önizleme, tıklanınca alttaki native dialog içinde tam mesaj ve yalnız sıradaki işlem görünür. Detay artık kartı genişletmez; bu değişim altılı listenin taşmasını engeller. Çözüm aynı pencerede düzenlenir, başarılı gönderim pencereyi kapatır.

İzole kontroller: 34 birim testi, iki API akışı ve tarayıcı akışları geçti. 390×844, 390×667, 1280×900 ve 1280×720 boyutlarında altı satırın ekran içinde kaldığı ve liste scrollHeight/clientHeight değerlerinin taşmadığı doğrulandı. Sıralama, hareket azaltma ve müşteri takip ekranına ulaşan çözüm de test edildi.

Panel başlığı sadeleştirmesi: içerikteki ikinci Bildirimler başlığı kaldırıldı; tek h1 üstteki işletme / Bildirimler satırı oldu. Yeni kayıtlar açık yeşil, ilgilenilenler açık mavi zeminle ayrılıyor; yeni kayıtların yumuşak yeşil sinyali ve altılı kaydırmasız düzen korunuyor.

Renk geri alımı: kullanıcı son eklenen yeşil/mavi durum kartı zeminlerini ve üst çubuğun renk dolgusunu beğenmedi; bu değişiklikler geri alındı. Tek işletme / Bildirimler başlığı korundu. Referans haoqi.design; ileride duruma göre pastel kart yüzeyleri eklenmeyecek. Yeşil yeni bildirim sinyali önceki istek doğrultusunda korunuyor.

## Üç görsel referansın uygulanması — 2026-10-31

Kullanıcının yeni üç örneği doc/design-references altında orijinal haliyle saklandı. 01: telefon arayüzünde 32 px ana başlık, 16 px gövde, 42–48 px dokunma hedefleri ve 24–26 px kart köşeleri; müşteri formuna uygulandı. 02: 12 px dış boşluklu, en fazla 440 px genişlikte, 32 px köşeli alttan açılan pencere; çözüm işlemi ve başarı onayında kullanılır. Başarı simgesi 88 px, başlık 26 px, düğme 44 px; onay 2.6 saniyede kendiliğinden kapanır, Tamam düğmesi isteğe bağlıdır. 03: ayrı kartlar yerine 28 px köşeli tek bildirim yüzeyi, 48 px (telefonda 44 px) masa numarası simgeleri ve ince satır ayraçları. Anonim müşteriye fotoğraf/kimlik uydurulmadı.

Altı kayıt tek sütunda ve kaydırmasız kalır; liste en fazla 576 px, kısa telefonlarda satırlar uyarlanır. Tek Avlu / Bildirimler başlığı korunur. Renk paleti önceki haoqi/Gökyüzü yönünde kaldı; örneklerdeki turuncu ve pembe yüzeyler aktarılmadı. Kullanıcının seçtiği üç illüstrasyon kullanımı korunur. 34 birim, iki API ve tarayıcı akışları; dört ekran boyutunda taşma, sıralama, otomatik başarı kapanması ve hareket azaltma doğrulaması geçti.

## Kullanıcı adıyla giriş — 2026-11-02

Yeni kayıtlarda ad, benzersiz kullanıcı adı, e-posta ve parola istenir. Kullanıcı adı 3–30 karakterdir; a–z, rakam, nokta ve alt çizgi kabul edilir. Baş/son boşluklar temizlenir; büyük/küçük harf fark etmez. Giriş alanı e-posta veya kullanıcı adı kabul eder. E-posta doğrulaması zorunlu kalır; doğrulama ve parola sıfırlama e-postayla yapılır. Kullanıcı adıyla doğrulanmamış girişten doğrulama ekranına geçildiğinde e-posta ayrıca girilir.

Rust `sign-in/username` ucu mevcut parola/oturum/doğrulama kontrollerini kullanır. `0006_auth_usernames.sql`, kullanıcı adlarını kullanıcıya bağlı ayrı tabloda tutar; eski hesaplara otomatik ad atanmaz ve e-posta girişleri korunur. Migration sunucu açılışında uygulanır. Legacy Next/Better Auth sunucusu kullanıcı adı akışına geçirilmedi; güncel varsayılan Rust'tır. Canlı yayın ve mevcut yerel hesap değişikliği yapılmadı.

Doğrulama: 6 Rust auth testi, TypeScript, odaklı ESLint, Vite build ve izole release kabul koşusu geçti (34 referans birim testi, 3 HTTP API grubu ve gerçek Playwright tarayıcı akışları). Tarayıcıda yeni kullanıcı adıyla kayıt ve büyük harfli kullanıcı adıyla giriş de doğrulandı. Testler geçici veritabanında çalıştı.

## Eski hesapların kullanıcı adı geçişi — 2026-11-02

Kullanıcı adı olmayan mevcut hesaplar, başarılı e-posta/parola girişinden sonra kullanıcı adı seçme ekranı görür. “Şimdilik e-postayla devam et” ile atlanabilir; sonraki girişte tekrar sunulur. Kullanıcı adı rastgele atanmaz. Doğrulanmış oturumla `POST /api/auth/set-username` yalnız oturum sahibine ilk kullanıcı adını kaydeder; başka kullanıcı ID'si gönderilmesi hesabı değiştirmez. Benzersizlik transaction ve veritabanı kısıtıyla korunur. Aynı adla tekrar istek güvenlidir, kayıtlı adı değiştirme bu kapsamda yoktur. Hesap ID'si, parola, e-posta ve üyelikler korunur.

Geçiş doğrulaması: 7 Rust auth testi, TypeScript, odaklı ESLint, Clippy ve izole release kabul koşusu geçti. Tarayıcıda eski hesapla e-posta girişi → atlama → sonraki girişte kullanıcı adı seçimi → yeni kullanıcı adıyla giriş ve mevcut işletme erişimi doğrulandı.

## Vercel / Next kullanıcı adı düzeltmesi — 2026-11-02

Önceki kullanıcı adı çalışması yalnız Rust sunucusunda uygulanmıştı; `vercel.json` ise hâlâ `build:vercel` ile Next/Better Auth yayınlıyor. Bu yolda kayıt formundaki kullanıcı adı yok sayılıyor, `/sign-in/username` bulunamıyor ve e-postayla girişten sonra ad seçimi yeniden görünüyordu. Varsayılan yerel Rust testleri bu yayın uyumsuzluğunu kapsamıyordu.

Next/Better Auth username eklentisi etkinleştirildi; kayıt, kullanıcı adıyla giriş, oturum yanıtı ve eski hesaba ilk kullanıcı adı seçimi desteklenir. Rust ile aynı `auth_users.username` sütunu kullanılır. `0007_shared_username.sql`, önceki Rust tablosundaki kullanıcı adlarını bu sütuna taşır; hesap kimlikleri/üyelikler korunur. Eski `auth_usernames` tablosu tarihsel migration olarak durur, yeni kayıtların kaynağı değildir. Vercel build migration adımı yeni sütunu uygulamadan kod yayınlanmamalıdır.

Yeni kayıt sırasında ad seçilmişse girişte tekrar sorulmaz. Önceki hatalı Next sürümünde girilen ad sunucuda kaydedilmediğinden geri kazanılamaz; etkilenen hesap bir kez e-postayla giriş yapıp adını seçebilir.

Doğrulama: Next ve Rust sunucularında ayrı izole koşularla HTTP API ve gerçek tarayıcı kayıt/doğrulama/kullanıcı adıyla giriş/eski hesap akışları geçti. 35 birim testi, 7 Rust auth testi, TypeScript, odaklı ESLint ve Clippy geçti. Migration testi mevcut Rust kullanıcı adının ve adsız hesabın korunmasını doğrular. Canlı veritabanında test hesabı açılmadı.
