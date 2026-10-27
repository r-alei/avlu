# Avlu — müşterinin sesi

> Güncel proje yönü: kullanıcıya ait bağımsız bir ürün geliştirmek. Aşağıdaki teknik bilgiler mevcut Sites prototipini anlatır; nihai altyapı kararı değildir. Bağlantılı proje beyni [doc/00 - Proje Beyni.md](<doc/00 - Proje Beyni.md>), yeni sohbet devir metni [doc/12 - Devir Metni.md](<doc/12 - Devir Metni.md>) içindedir. Obsidian'da `doc` klasörünü kasa olarak açın.

Çok işletmeli anonim kafe geri bildirim uygulaması. Ortak altyapıda işletmeler, şubeler, marka ayarları, masa QR'ları, yetkili ekipler ve süreli davetler yönetilir. Müşteri ekranı sade tutulur; işletme girişi bu ekranda gösterilmez.

## Ekranlar

| Adres | İşlev |
| --- | --- |
| `/` ve eski `/?qr=...` | Mevcut Avlu / Moda pilotuyla geriye uyumlu müşteri ekranı |
| `/k/{isletme}/{sube}` | İşletmeye ve şubeye özel müşteri ekranı |
| `/q/{rastgeleKod}` | Masaya özel müşteri ekranı |
| `/takip#anahtar` | Müşterinin özel takip bağlantısı |
| `/isletme?sube={id}` | Üyeliği olan kullanıcının şube paneli |
| `/yonetim` | Platform yönetimi: kafe, şube, marka ve erişim yönetimi |
| `/davet#anahtar` | Yedi günlük, tek kullanımlık davet |
| `/giris`, `/kayit`, `/eposta-dogrulama`, `/parola-sifirla`, `/cikis` | E-posta doğrulamalı ve parola sıfırlamalı kendi oturum ekranlarımız |

## Yetkiler

- Platform yöneticisi işletmeleri kurar ve erişimleri yönetir. Bu rol müşteri mesajlarına erişim vermez; mesaj API'lerinde ayrı işletme/şube üyeliği gerekir.
- İşletme sahibi tüm şubelerinin mesajlarını, QR'larını, marka ayarlarını ve ekiplerini yönetir.
- Şube yöneticisi kendi şubesinin mesaj ve QR'larını yönetir; kendi şubesine personel davet edebilir ve personel yetkisini kaldırabilir.
- Personel yalnızca atanmış şubesindeki mesajları görür ve durumlarını günceller.
- Davet, girişte platformun doğruladığı e-postayla eşleşmelidir. Anahtarın yalnızca SHA-256 özeti saklanır. Kabul işlemi atomiktir; eşzamanlı iki kabulden biri başarılı olur.
- Son işletme sahibi arayüzden veya API'den kaldırılamaz. Bir kullanıcı farklı işletme/şubelerde farklı roller taşıyabilir.

Sites yayını özel tutulmuştur. Davet oluşturmak Sites erişim listesini değiştirmez. Özel yayında davetlilerin ayrıca Site erişimine sahip olması gerekir. Gerçek müşterilerin girişsiz kullanımı için herkese açık yayın ayrı bir adımdır; bu değişiklik mevcut uygulamada yapılmamıştır.

## İlk kurulum ve eski veriler

`ADMIN_EMAIL`, önceki pilot sahibinin doğrulanmış hesabını ilk platform yöneticisi olarak bir kez tanımlar. Bu kullanıcının önceki Avlu sahipliği ayrıca korunur. Sonraki yetkiler Site'ye özel sabit kullanıcı kimliğiyle doğrulanır; yeni kafe başına ortam değişkeni eklenmez.

`0000_happy_butterfly.sql` değiştirilmemiştir. `0001_windy_wallop.sql` yalnızca yeni tabloları oluşturur. `app/lib/legacy-backfill.ts` ayrı ve tekrar çalıştırılabilir veri taşıma adımıdır; ilk bağlam/oturum isteğinde çalışır. `data_migrations` kaydı tamamlandıktan sonra yeniden sahiplik eklemez. `admin_members` geçmiş uyumluluğu için korunur; yeni yetkilendirme bu tabloyu kullanmaz.

Eski `feedback.cafe_id` ve `qr_links.cafe_id` alanları şube anahtarı olarak korunur. Avlu şubesinin ID'si `avlu-moda` olarak kalır. Mesajlar, QR kodları ve takip özetleri değiştirilmez veya yeniden üretilmez. İşletme kaydı `org-avlu` olur. Böylece veri kopyalama ve bağlantı kırılması gerekmez.

## Yerel geliştirme

Node 22.13+ gerekir; testlerde Node 24 kullanılmıştır. `.dev.vars` dosyasına yerel deneme için `ADMIN_EMAIL`, rastgele `RATE_LIMIT_SALT` ve en az 32 karakterlik `AUTH_SECRET` ekleyin. Dosya ignore edilir. `.openai/hosting.json`, D1 için `DB`, R2 için `BUCKET` bağlarını tanımlar.

Temiz klonda bağımlılık kurulumu `npm run install:ci`, ardından üretim derlemesi `npm run build` ile yapılır. Mevcut bağımlılıkları her açılışta yeniden kurmayın. Çalışma ortamı ve kalan platform bağımlılıkları [yerel geliştirme notunda](<doc/09 - Gelistirme ve Dogrulama.md>) listelenir.

Build sonrasında yalnızca henüz uygulanmamış migration'ları sırayla (`0000_happy_butterfly.sql`, `0001_windy_wallop.sql`, `0002_omniscient_blue_marvel.sql`) yerel veritabanına uygulayın:

```
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0002_omniscient_blue_marvel.sql
```

Yeni bir yerel veritabanında önce `0000_happy_butterfly.sql` ve `0001_windy_wallop.sql` gerekir. Yerel ve hosted veritabanları ayrıdır. Uygulanmış migration dosyalarını değiştirmeyin.

`npm run dev -- --hostname 127.0.0.1` uygulamayı başlatır. Giriş, kayıt, doğrulama, parola sıfırlama ve çıkış işlemleri `/giris`, `/kayit`, `/eposta-dogrulama`, `/parola-sifirla` ve `/cikis` üzerinden kendi e-posta/parola oturum sistemimizle çalışır (ChatGPT ile giriş kullanılmaz).

## API sözleşmeleri

- `GET /api/context`: `qr`, `branchId` veya `organization` + `branch` parametreleriyle müşteri bağlamı. Yanıtta marka, müşteri adresi ve varsa masa bilgisi bulunur.
- `POST /api/feedback`: mevcut mesaj/kategori/takip anahtarına ek olarak `branchId` kabul eder. Masa bilgisi, doğrulanmış QR eşleşmesi ve müşteri seçimiyle kaydedilir. QR ve şube uyuşmazsa reddedilir. Eski istekte bağlam yoksa Avlu kullanılır.
- `GET /api/feedback`: `x-feedback-token` başlığındaki anahtarla tek bildirimi ve marka bağlamını döndürür. Anahtar URL query'sine eklenmez.
- `/api/admin/feedback` GET/PATCH ve `/api/admin/qr` GET/POST: `branchId` query parametresini her istekte üyelikle doğrular. Parametre yoksa kullanıcının ilk yetkili şubesi seçilir. Bildirim kimliği tek başına erişim vermez.
- `/api/platform/organizations`: GET/POST platform yöneticisine aittir; PATCH ayrıca ilgili işletme sahibine açıktır. Yeni kafe ilk şubeyi, markayı, 1–200 masa QR'ını ve sahip davetini tek işlemde oluşturur.
- `POST /api/platform/branches`: platform yöneticisi veya ilgili işletme sahibi şube ve QR'larını oluşturur.
- `/api/invitations`: POST yetki kapsamına göre davet üretir; PATCH daveti kabul eder. Otomatik e-posta göndermez.
- `/api/team`: GET üyeleri ve davet durumlarını getirir. DELETE daveti iptal eder veya üyeliği kaldırır; rol ve şube kapsamını doğrular.
- `/api/logo/{organizationId}`: GET görüntüyü sunar; POST platform yöneticisi veya işletme sahibinden ham görüntü gövdesi kabul eder. PNG/JPEG/WebP, en fazla 256 KB ve 2048×2048 sınırı; MIME, dosya imzası ve boyutlar kontrol edilir. SVG kabul edilmez. R2 anahtarı müşteriden alınmaz. Eski logo nesneleri eşzamanlı yükleme güvenliği için tutulur; otomatik nesne temizliği bu sürümde yoktur.

## Gizlilik ve sınırlar

Müşterinin ismi/e-postası bildirim kaydına yazılmaz. Site/barındırma erişim kayıtları ayrıdır. Takip ve davet anahtarları fragment'te taşınır, kayıtlar yalnızca özetlerini içerir. Anahtarlar loglanmamalıdır; takip bağlantısına sahip kişi mesajı görebilir.

Bildirimler en fazla 500 karakter, JSON istekleri en fazla 8 KB'dır. Honeypot, aynı origin kontrolü, kısa ömürlü tuzlanmış IP özetiyle gönderim sınırı ve idempotent gönderim uygulanır. Masa paylaşımı varsayılan kapalıdır. Sabit QR fiziksel varlığı kanıtlamaz.

Panel ve takip yaklaşık beş saniyede bir yenilenir. Panel son 500 mesajı gösterir. Kapalı panel için push, otomatik silme/saklama politikası, ödeme, gelişmiş analiz ve müşteri çözüm teyidi bu sürüme dahil değildir. Platformun “çözüldü” durumu işletmenin bildirimidir; müşteri teyidi değildir.

## Doğrulama

```
npm run check
```

`check`, sırayla TypeScript kontrolünü, birim testlerini ve üretim derlemesini çalıştırır; ilk hatada durur. Tek tek çalıştırmak için `npm run typecheck`, `npm test` ve `npm run build` kullanılabilir. Yerel veritabanına yazan API testleri bilerek bu komuta dahil değildir.

Yerel sunucu açıkken PowerShell'de:

```
$env:TEST_ORIGIN='http://127.0.0.1:5173'
npm run test:api
```

`tenancy-api` yalnızca loopback sunucusunda çalışır; farklı kafeleri, şubeleri, rolleri, davet süresi/e-posta/iptal/eşzamanlı kabulünü, 200 masa üretimini ve R2 logo yüklemesini test eder. Oluşturduğu test kafelerini sonunda temizler. Yerel test hesabının platform rolünü sınamak için geçici değiştirir ve sonunda geri yükler. `api-flow` tarafından eklenen `[API TEST]` mesajları yalnızca yerel veritabanındadır.

Mobil kırılımlar, yerel HTML çıktısı ve kontrast kuralları kontrol edilmiştir. Bu oturumda tarayıcı/masaüstü kontrol bağlantısı olmadığı için gerçek tarayıcıdaki görünüm ve klavye etkileşimi görsel olarak doğrulanamamıştır.
