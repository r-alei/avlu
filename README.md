# Avlu — müşterinin sesi

Kafelerde yüz yüze söylenemeyen sorunları müşteriden QR ile isimsiz alıp işletme ekibine ulaştıran çok işletmeli uygulama. Proje beyni [doc/00 - Proje Beyni.md](<doc/00 - Proje Beyni.md>), devir metni [doc/12 - Devir Metni.md](<doc/12 - Devir Metni.md>); `doc` klasörünü Obsidian'da kasa olarak açın.

Teknoloji: Next.js 16 (App Router), React 19, TypeScript, yerleşik `node:sqlite`, Drizzle şema/migration, Better Auth 1.7.14 (e-posta + parola).

## Ekranlar

| Adres | İşlev |
| --- | --- |
| `/` | Kısa tanıtım sayfası ve işletme girişi bağlantısı |
| `/q/{kod}` ve eski `/?qr={kod}` | Masaya özel 32 haneli QR ile müşteri bildirimi |
| `/takip#anahtar` | Müşterinin özel takip bağlantısı |
| `/isletme?sube={id}` | Üyeliği olan kullanıcının şube paneli |
| `/davet#anahtar` | Yedi günlük, tek kullanımlık davet |
| `/giris`, `/kayit`, `/eposta-dogrulama`, `/parola-sifirla`, `/cikis` | Oturum ekranları |
| `/yonetim` | Platform yönetimi. Hiçbir sayfadan bağlantı verilmez; platform yöneticisi dışındaki herkes (oturumsuz dahil) 404 görür. Giriş: `/giris?return_to=/yonetim` |

## Yetkiler

- Platform yöneticisi kafeleri kurar ve sahip davetini üretir. Bu rol müşteri mesajlarına erişim vermez; mesajlar için ayrıca işletme/şube üyeliği gerekir.
- İşletme sahibi tüm şubelerinin mesajlarını, QR'larını, markasını ve ekibini yönetir.
- Şube yöneticisi kendi şubesinin mesaj ve QR'larını yönetir, personel davet eder/kaldırır.
- Personel yalnızca atanmış şubesindeki mesajları görür ve durumlarını günceller.
- Davet doğrulanmış e-postayla eşleşmelidir; anahtarın yalnızca SHA-256 özeti saklanır, kabul atomiktir.
- Herkes `/kayit` ile hesap açabilir, ancak hesap tek başına hiçbir kafeye erişim vermez. Kafe yalnızca platform yöneticisi tarafından oluşturulur.

## Veri

| Ne | Varsayılan yer | Değiştirmek için |
| --- | --- | --- |
| SQLite veritabanı | `data/avlu.sqlite` | `AVLU_DB_PATH` |
| Yüklenen logolar | `data/uploads/` | `AVLU_UPLOADS_PATH` |

`data/` git'e girmez. Veritabanı yoksa ilk açılışta `drizzle/0000..0002` migration'larıyla kurulur. Uygulanmış migration dosyalarını değiştirmeyin. `app/lib/legacy-backfill.ts` eski Avlu pilot kayıtlarını (`org-avlu`, `avlu-moda`) bir kez eşler.

## Yerel geliştirme

Node 22.13+ gerekir. `.env.example` dosyasını `.env.local` olarak kopyalayın: `ADMIN_EMAIL` (ilk platform yöneticisinin e-postası; yalnızca tablo boşken bir kez işler), rastgele `RATE_LIMIT_SALT`, en az 32 karakter `AUTH_SECRET`.

```
npm install
npm run dev        # http://127.0.0.1:5173
```

Yerelde (`AUTH_ORIGIN` boş, loopback) doğrulama ve parola sıfırlama bağlantıları e-posta yerine veritabanındaki `local_mail` tablosuna yazılır. Canlı ortamda gerçek e-posta sağlayıcısı bağlanmadan bu akışlar 503 döner.

## Doğrulama

```
npm run check      # TypeScript, ESLint, birim testleri, next build
npm run test:api   # çalışan yerel sunucuya karşı API/çok işletme testleri
npm run test:auth-ui  # Playwright ile gerçek tarayıcı akışı
```

`test:api` ve `test:auth-ui` yalnızca loopback sunucusunda çalışır ve sunucunun kullandığı veritabanına yazar; oluşturdukları test kafelerini sonunda temizler.

## Gizlilik ve sınırlar

Müşterinin ismi/e-postası kaydedilmez. Takip ve davet anahtarları URL fragment'inde taşınır, veritabanında yalnızca özetleri tutulur. Bildirim en fazla 500 karakter, JSON istekleri en fazla 8 KB. Honeypot, aynı origin kontrolü, tuzlanmış IP özetiyle gönderim sınırı ve idempotent gönderim uygulanır. Sabit QR fiziksel varlığı kanıtlamaz.

Panel ve takip yaklaşık beş saniyede bir yenilenir; kapalı panel için push yoktur. Abonelik/ödeme, otomatik saklama/silme ve gelişmiş raporlar henüz yoktur.
