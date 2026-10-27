# 001 — Sites olmadan müşteri akışı

Bu klasör atılabilir bir teknik deneydir; üretim giriş sistemi veya yeni yayın değildir.

## Soru

**Given:** Mevcut Avlu kaynak kodu ve boş, ayrı yerel D1 veritabanı.
**When:** Sites Vite eklentisi, connector preview, `.openai/hosting.json` import'u ve yerel giriş taklidi olmadan derlenmiş Worker çalıştırılır.
**Then:** QR → mesaj → özel takip akışı çalışır; hiçbir istemci kimlik başlığı veya eski giriş çerezi yönetim yetkisi vermez.

Yaklaşım: Mevcut Vinext/Workers/D1/R2 aday yığınını koruyarak platform kabuğunu çıkarma. Bu deney için sağlayıcı hesabı açılmaz, paket güncellenmez ve remote veritabanı kullanılmaz. Yeni giriş sağlayıcısı bu denemenin kapsamı değildir.

## Güvenlik ve yalıtım

- `worker.ts` gerçek uygulama handler'ını çağırır; connector bağlamı kurmaz.
- Giriş sınırı bütün `oai-authenticated-user-*` başlıklarını siler. Burada oturum açmış kullanıcı **yoktur**; yönetim uçları 401 döner. Giriş butonunun eski sağlayıcı metnini göstermesi gerçek bir giriş yolu olduğu anlamına gelmez.
- `wrangler.json` yalnızca sahte yerel kaynak kimlikleri ve açıkça herkese açık test salt'ı içerir. Bu dosya bir production yapılandırması değildir; deploy etmeyin.
- Yerel state ve ana derleme çıktıları `.runtime` altındadır ve Git dışında tutulur. Ana uygulamanın `.wrangler/state` veritabanı kullanılmaz.
- Mevcut SQL migration'ları değiştirilmeden yalnızca ayrı, boş spike DB'sine uygulanır. Aşağıdaki ilk iki SQL komutunu mevcut DB'de tekrar çalıştırmayın.
- Vinext ortak `.vinext`/derleme metadata'sını proje kökünde üretebilir. Normal build ile spike build'i eşzamanlı çalıştırmayın. Üretilen sunucu/client varlık yolları ayrıca doğrulanır.

## Çalıştırma — proje kökünden

Kurulu proje bağımlılıkları gerekir; bu tur sıfırdan paket kurulumu sınanmadı.

```sh
npm run spike:build
```

**Yalnızca ilk kez, boş spike DB'sinde:**

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config spikes/001-independent-runtime/wrangler.json --persist-to spikes/001-independent-runtime/.runtime/state --file drizzle/0000_happy_butterfly.sql
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config spikes/001-independent-runtime/wrangler.json --persist-to spikes/001-independent-runtime/.runtime/state --file drizzle/0001_windy_wallop.sql
```

Tekrar çalıştırılabilir, herkese açık test QR kaydı:

```sh
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config spikes/001-independent-runtime/wrangler.json --persist-to spikes/001-independent-runtime/.runtime/state --file spikes/001-independent-runtime/fixture.sql
```

Bir terminalde:

```sh
npm run spike:serve
```

Başka terminalde:

```sh
npm run spike:smoke
```

Tarayıcıdan `http://127.0.0.1:5174/q/11111111111111111111111111111111` açılabilir. Smoke testi sahte müşteri mesajı yazar ve yeniden okur; takip anahtarını loglamaz. Kayıtlar yalnızca spike DB'sinde kalır. Peş peşe çok sık tekrarlar gerçek gönderim limitine takılabilir; bu limit test için devre dışı bırakılmadı.

Sunucuyu Ctrl+C ile kapatın. Windows agent arka planında terminal sarmalayıcısı erken çıkarsa portun boşaldığını ayrıca doğrulayın; bütün Node süreçlerini topluca kapatmayın. Bu makinede doğrudan CLI çağrıları sarmalayıcıda TTY hatası bırakabildi; `npm run spike:serve` ile test edildi.

## Kabul kontrolleri

- `npm test`: Mevcut testler ve başlık temizleme/POST koruma testleri.
- `npm run spike:build`: Sites/connector eklentileri bulunmayan yapılandırmadan derleme; Worker, SSR, client varlıkları ve ayrı DB kimliğinin doğrulanması.
- `npm run spike:smoke`: Derlenmiş Worker üzerinde müşteri HTML'i, CSS/JS sunumu, QR bağlamı, kayıt, tekrar gönderim ve özel takip; sahte kimlik+çerez reddi; sahte oturum açma yolunun yokluğu.
- `npm run check`: Ana uygulamanın TypeScript, 15 birim testi ve normal build kontrolü. Bu komut `spike:smoke` çalıştırmaz.

## Verdict: PARTIAL

### What worked

- Sites ve connector eklentileri olmadan üretim biçiminde yerel Worker derlendi ve çalıştı.
- Ayrı D1 üzerinde gerçek HTTP istekleriyle müşteri sayfaları, CSS/JS, QR bağlamı, mesaj kaydı, idempotent tekrar ve özel takip doğrulandı.
- Yönetim uçları hem kimliksiz hem sahte kimlik başlıkları+eski çerezle 401 döndü; eski giriş yolu 404 döndü ve oturum çerezi üretmedi.
- Normal uygulama kontrolü, 15 test ve hedefli lint doğrulaması bu deneyden ayrı tutulur.

### What didn't / not tested

- Gerçek oturum, işletme sahibinin davetle katılımı, işletme yanıtı ve sağlayıcılar arası hesap taşıması bu bağımsız ortamda yok.
- R2 bağı yerel tanımlı ama burada gerçek logo yükleme akışı test edilmedi.
- Gerçek hesapta deploy, e-posta teslimatı, canlı veri taşıması, temiz bağımlılık kurulumu ve görsel telefon kabulü yapılmadı.

### Surprises

- Cloudflare eklentisi client çıkışını varsayılan `dist/client` altında bırakabildi; açık `environments.client.build.outDir` ve `verify-build.mjs` denetimiyle ayrı çıktı doğrulandı.
- Canlı `Headers` iterator'ında silme öğe atlatabildi. Başlık adlarının kopyası üzerinden silme ile test yeşile döndü.
- Windows arka plan çağrısında CLI sarmalayıcısı çıkarken çocuk Worker süreçleri yaşamaya devam edebildi; yalnızca bu denemenin süreçleri doğrulanıp temizlendi.

### Recommendation for the real build

Müşteri akışını sırf Sites'ten ayrılmak için yeniden yazmak bu deneyin bulgularıyla gerekçelenmiyor. Sonraki deney, mevcut yığın üzerinde gerçek bir oturum sağlayıcısını ve davet e-posta doğrulamasını sınamalı; kalıcı kullanıcı/eşleme şeması ve geçiş kararı bunun ardından uygulanmalı. Bu spike Worker'ı üretim kimlik çözümü olarak kopyalamayın; burada bütün yönetim bilerek kapalıdır.

## Araştırma dayanakları

- Cloudflare Vite API: https://developers.cloudflare.com/workers/vite-plugin/reference/api/ — `configPath`, `persistState` ve yerel kaynak ayrımı.
- Kurulu `@cloudflare/vite-plugin` 1.37.1 tipleri/kaynakları ve Vinext 1.0.0-beta.5 kaynakları gerçek seçenekler için incelendi; internetteki daha yeni sürümler bu deneye otomatik uygulanmadı.
