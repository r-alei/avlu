# Avlu Rust sunucusu

Sunucu Rust'a taşındı. React arayüzü `dist/` altında derlenir. Güncel çalıştırma talimatları proje kökündeki README'dedir.

Proje kökünden:

```powershell
npm run dev
```

Varsayılan adres `http://127.0.0.1:5174`, veritabanı `data/avlu-rust.sqlite`. Veritabanı yolu komutun çalıştığı dizine göredir. `.env.local` otomatik okunmaz; mevcut uygulamanın verilerine bağlanmak için bilinçli olarak ortam değişkeni vermek gerekir.

| Değişken | İşlev |
| --- | --- |
| `PORT` | Varsayılan 5174 |
| `HOST` | Varsayılan 127.0.0.1; konteynerde 0.0.0.0 |
| `AUTH_ORIGIN` | Dışarıdan erişilen tam origin, ör. https://avlu.example.com |
| `AVLU_DB_PATH` | Yerel SQLite dosyası |
| `AVLU_UPLOADS_PATH` | Eski disk logoları için salt okunur dizin |
| `TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN` | Ayarlanırsa uzak libSQL kullanılır |
| `RATE_LIMIT_SALT` | Public origin'de en az 16 karakter |
| `TRUST_PROXY` | Yalnız güvenilir proxy arkasında `1`: proxy IP başlıklarını kullanır |

Testler yalnız yeni, bellekte oluşturulmuş veritabanlarını kullanır:

```powershell
cargo test --manifest-path server/Cargo.toml
cargo clippy --manifest-path server/Cargo.toml --all-targets -- -D warnings
```

Migration dosyaları binary'ye gömülür; mevcut marker tabloları varsa yeniden uygulanmaz. Legacy backfill başlangıçta bir kez çalışır. Derlenmiş sunucuyu başlatmak için Node gerekmez.

Müşteri, oturum, işletme/platform yönetimi, davet/ekip, logo ve SMTP bildirimleri Rust'tadır. Deploy yapılmadı; gerçek Turso ve SMTP teslimi ayrıca yapılandırılıp doğrulanmalıdır.
