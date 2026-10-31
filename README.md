# Avlu — müşterinin sesi

QR üzerinden anonim müşteri bildirimi, işletme ekibinin yanıtı ve özel bağlantıyla durum takibi. Sunucu artık **Rust / Axum**, arayüz **React / Vite**. Çalışan sunucu Node.js gerektirmez; Node yalnız arayüz derleme ve test araçlarında kullanılır.

## Yerel çalıştırma

Rust/Cargo ve Node 22.13+ gerekir.

```powershell
npm ci
Copy-Item .env.example .env.rust
# .env.rust: ADMIN_EMAIL ve en az 32 karakter AUTH_SECRET ayarlayın.
npm run dev
```

Adres: http://127.0.0.1:5174. Geliştirme komutu arayüzü derler, Rust sunucusunu başlatır. AUTH_SECRET boş bırakılırsa geliştirmede geçici bir anahtar üretilir; yeniden başlatmada eski oturumlar kapanır. Yerelde gerçek e-posta gönderilmez. Doğrulama/sıfırlama bağlantıları SQLite içindeki `local_mail` tablosuna yazılır ve ilgili hesap ekranında “Yerel e-postadaki bağlantıyı aç” ile kullanılabilir. Bu geliştirme kutusu public origin ve SMTP modunda kapalıdır.

Varsayılan Rust veritabanı `data/avlu-rust.sqlite`; eski uygulamanın `data/avlu.sqlite` dosyasına kendiliğinden bağlanmaz. `.env.local` okunmaz. Mevcut veriye geçmek için yedek aldıktan sonra `.env.rust` içinde AVLU_DB_PATH veya TURSO_DATABASE_URL açıkça verilmelidir.

Canlı geliştirme için iki terminalde `npm run dev:rust` ve `npm run dev:web` kullanılabilir; her iki süreçte AUTH_ORIGIN aynı dış adresi göstermelidir. En basit geliştirme yolu `npm run dev` komutudur.

## Derleme ve çalıştırma

```powershell
npm run build
npm start
```

Üretimde binary doğrudan çalıştırılabilir: `server/target/release/avlu-server` (Windows: `.exe`). Çalışma dizininde `dist/` bulunmalıdır. Ortam değişkenleri doğrudan süreçten alınır; `npm start` ek olarak `.env.rust` dosyasını okur.

Build veritabanına bağlanmaz. Eksik migration'lar sunucu başlangıcında mevcut beş SQL dosyasından uygulanır; eski dosyalar değiştirilmedi.

## Akışlar ve erişim

- `/q/{kod}`: masanın QR bağlantısıyla anonim bildirim. Eski `/?qr={kod}` bağlantısı korunur.
- `/takip#anahtar`: özel takip; ham anahtar veritabanına yazılmaz.
- `/isletme`: işletme/şube paneli, mesajlar, QR, ekip ve marka.
- `/davet#anahtar`: yedi günlük tek kullanımlık davet; doğrulanmış e-posta eşleşir.
- `/giris`, `/kayit`, `/eposta-dogrulama`, `/parola-sifirla`, `/cikis`: hesap akışları.
- Platform panelinin adresi yalnız yöneticiye döner; diğer kullanıcılar ve anonim istekler 404 alır. İlk yönetici ADMIN_EMAIL ile bir kez oluşturulur.

Platform yöneticiliği tek başına müşteri mesajlarına erişim vermez. İşletme sahibi bütün şubelerini; manager kendi şubesini ve staff ekibini; staff yalnız kendi şubesinin mesajlarını yönetir. Son işletme sahibi kaldırılamaz.

Mevcut kullanıcı kimlikleri, NFKC + scrypt parola özetleri, işletmeler, QR ve takip bağlantıları korunur. AUTH_SECRET aynı tutulursa mevcut imzalı oturum çerezleri de okunabilir. Varsayılan oturum bir saat; rememberMe=false durumunda tarayıcı oturum çerezi ve 24 saatlik veritabanı kaydı kullanılır.

## Veri ve e-posta

Yerelde SQLite; TURSO_DATABASE_URL ve TURSO_AUTH_TOKEN ayarlıysa uzak libSQL/Turso kullanılır. Yeni logolar `files` tablosundadır; eski disk logoları AVLU_UPLOADS_PATH altından okunur. AVLU_BACKUP_DIR ayarlanırsa yerel SQLite için günde bir tutarlı kopya ve son 14 kopyanın tutulması uygulanır. Turso için sağlayıcının yedek/geri yükleme sistemi kullanılmalıdır.

Public origin'de kayıt/doğrulama/sıfırlama için SMTP gerekir. 465 implicit TLS, diğer portlarda zorunlu STARTTLS uygulanır. Yeni bildirim e-postaları yalnız ilgili şubenin üyelerine ayrı ayrı gönderilir. Gönderim başarısızlığı müşteri kaydını geri almaz; mevcut sürümde kalıcı mail kuyruğu yoktur.

Güvenilir hosting proxy'si arkasında TRUST_PROXY=1 ayarlayın. Proxy IP başlıklarını değiştirip güvenilir değerleri sağlamalıdır. Doğrudan erişimde bu seçeneği kapalı tutun.

## Kontroller

```powershell
npm run test:rust    # İzole DB, Rust binary, Vite build, mevcut API ve tarayıcı akışları
cargo test --manifest-path server/Cargo.toml
npm run typecheck
npm run lint
```

`npm run check` bunları Rust format/clippy kontrolleriyle birleştirir. Testler geçici veritabanı kullanır, SMTP/Turso/yedekleri kapatır ve sonunda geçici verileri temizler. Gerçek Turso hesabı, SMTP teslimi ve hosting bu yerel testlerle doğrulanmış sayılmaz.

## Yayın

Dockerfile React'ı Node ile, sunucuyu Rust ile derler; son imajda yalnız Rust binary, arayüz ve sertifikalar bulunur. Render Blueprint Docker servisine güncellendi. Kalıcı disk veya Turso, HTTPS AUTH_ORIGIN, AUTH_SECRET, RATE_LIMIT_SALT ve SMTP ayarları gerekir. Canlıya deploy bu çalışma sırasında yapılmadı.

Eski Next kaynakları geri dönüş ve davranış referansı olarak tutuluyor; `npm run dev:legacy` eski sunucuyu başlatır. Varsayılan dev/build/start komutları Rust kullanır. Eski Vercel yapılandırması Rust binary'yi kendiliğinden yayınlamaz.

Geçiş durumu: [doc/20 - Rust Gecis Durumu.md](<doc/20 - Rust Gecis Durumu.md>). Faz 0 belgesi eski Node davranışının referansıdır; `doc/00..18` içindeki eski teknoloji/yayın notları tarihsel bağlamdır, güncel çalıştırma için bu README esas alınmalıdır.
