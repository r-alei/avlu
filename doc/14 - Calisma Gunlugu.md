---
type: log
updated: 2026-10-28
tags: [avlu, gunluk]
---
# Çalışma günlüğü

Üst: [[00 - Proje Beyni]]

## 2026-10-26 — Proje beyni ve devir

- Yerel kod, şema, sayfalar ve mevcut dokümanlar incelendi.
- Kullanıcının kendi ürününe sahip olma yönü, eski prototip/yayın yaklaşımından ayrıldı.
- `doc` bağımsız Obsidian kasası olarak hazırlandı.
- Amaç, kararlar, mevcut durum, mimari, veri, API, yol haritası ve açık sorular birbirine bağlandı.
- Uygulama sayfaları ayrı notlara ve görsel akış haritasına eşlendi.
- [[12 - Devir Metni]] yeni sohbet için kopyalanabilir şekilde yazıldı.
- Bu çalışma uygulama kodunu veya yayındaki Site erişimini değiştirmez. Commit/push/yeni yayın yapılması bu çalışmanın kapsamında değildir.

Günlükteki tamamlanma bilgisi, proje beyni dosyalarının oluşturulmasını anlatır; üretim kabul testi yerine geçmez.

## 2026-10-27 — Kaynak sahipliği ve yerel temel

- Kullanıcıya ait `r-alei/avlu` özel deposuna ilk aktarım ve yerel/uzak commit eşleşmesi doğrulandı (`68eb7ee`).
- Hedef mimari ve ilk sürüm önerisi ayrı commit'e alındı (`da9890a`). Alan adı/hesaplar daha sonra kullanıcı tarafından sağlanacak.
- Node 24.18.1 ve npm 11.11.0 ile mevcut bağımlılıklar üzerinde üretim derlemesi geçti.
- Yerel sunucuda müşteri, takip, giriş ekranları ve bağlam API'si HTTP 200 döndü.
- Eski akış ve çok işletmeli API scriptleri geçti. İkinci script kendi test kafelerini temizledi; ilk script yerel `[API TEST]` kayıtları bırakır. Üretim verisine dokunulmadı.
- Tekrarlanabilir `check`, `typecheck`, `test`, `test:api` komutları eklendi. API testleri veri yazdığı için `check` dışında tutuldu.
- Temiz bağımlılık kurulumu, hedef üretim kimliği ve gerçek mobil/tarayıcı kabulü bu tur tamamlanmış sayılmaz.

## 2026-10-27 — Kimlik sınırının ilk dilimi

- Sağlayıcıdan bağımsız kullanıcı tipi ve sunucu kimlik yüzeyi eklendi; işletme, platform, yetki ve davet kodları bu yüzeye geçirildi.
- Sites başlık çözümlemesi saf adaptöre ayrıldı; eski export'lar korundu. Giriş/çıkış bağlantıları bütün ilgili ekranlarda ortak yardımcıya taşındı.
- Yeni adaptör ve bağlantı testleri önce eksik davranışta başarısız görüldü, ardından uygulandı. Test sayısı 13 oldu; kullanıcı kimlikleri ve mevcut üyelikler değiştirilmedi.
- `npm run check` geçti; yeni kimlik modülleri ve testlerinde hedefli ESLint geçti. İlk birleşik kontrol/lint çağrısı zaman aşımına uğradı; ayrı çağrılarda ikisi de başarıyla tamamlandı.
- Yerel API testleri sunucu hazır olmadan ilk denemede bağlantı reddi aldı; HTTP hazır olma kontrolünden sonra iki akış da geçti. Korumalı ekranların giriş dönüş adresleri ve yerel test hesabıyla HTTP çıktıları kontrol edildi.
- Veri veya şema taşıması, gerçek yeni oturum sistemi, üretim yayını ve görsel tarayıcı kabulü bu adımın sonucu değildir.

## 2026-10-27 — Sites olmadan müşteri runtime denemesi

- `spikes/001-independent-runtime/` ayrı yapılandırma, giriş başlığı temizleme sınırı, test QR'ı, build denetimi ve HTTP smoke scriptiyle eklendi. Varsayılan uygulama kodu ve giriş sağlayıcısı değiştirilmedi.
- Ayrı ve boş yerel spike DB'sine mevcut migration'lar uygulandı. Müşteri mesajları sadece bu deney DB'sine yazıldı; gerçek müşteri verisi kopyalanmadı.
- İlk build'de client çıktısı normal `dist/client` altında kaldı. Açık environment ayarı eklendi; çıktı yolu kontrolü önce başarısız, sonra başarılı görüldü.
- Başlık temizleme testi canlı iterator'da öğe atlanmasını yakaladı; kopyalanmış başlık adlarıyla düzeltildi. Yeni iki testle normal test sayısı 15 oldu.
- Derlenmiş Worker'da sahte kimlik/çerez reddi, müşteri HTML/CSS/JS sunumu, QR, gerçek mesaj kaydı, tekrar gönderim ve takip geçti.
- Windows arka plan CLI sarmalayıcıları TTY hatasıyla çıkıp çocuk süreçleri bırakabildi; yalnızca bu denemenin süreçleri doğrulanarak temizlendi. Sonraki çalışma `npm run spike:serve` üzerinden doğrulandı.
- `npm run check`, bağımsız build/çıktı doğrulaması ve sıfır uyarılı hedefli lint geçti. Karar: müşteri runtime sorusu doğrulandı; bağımsız ürün bütünü için sonuç kısmi. Gerçek oturum, davet kabulü ve canlı yayın yok.

## 2026-10-27 — Gerçek oturum ve davet entegrasyonu denemesi

- Better Auth 1.7.14 ayrı deney paketine kuruldu; ana uygulama bağımlılıklarına alınmadı. Ayrı yerel D1 üzerinde uygulama şeması ve adayın programatik auth şeması kuruldu.
- Yalnızca deney build'inde genel kimlik yüzeyi yeni adaptöre bağlandı. Mevcut kullanıcı kimlikleri, üyelikler ve uygulanmış SQL geçmişi değiştirilmedi.
- Yerel özel mail kutusuyla kayıt/doğrulama, gerçek parola/oturum ve mevcut kafe/davet/üyelik/bildirim API'leri uçtan uca geçti. Gerçek e-posta gönderilmedi.
- Yanlış parola, değiştirilmiş cookie, sahte Sites başlıkları, yabancı origin, yanlış hesap/kullanılmış davet, işletmeler arası erişim, e-posta doğrulaması geri alınması, oturum süresi ve çıkış sonrası cookie tekrarı denetlendi.
- İlk negatif test sırası, okunmamış gövdeli 401 sonrası proxy 503'ü ortaya çıkardı. SQL aracı adını ayırma bunu çözmedi; sınırlı gövde okuma sınırıyla asıl sıra korunarak test yeşile döndü. Geçici debug logları kaldırıldı.
- `npm run check` 19 test, ana TypeScript ve normal build ile geçti. Deneyin ayrı tip kontrolü/build'i, hedefli lint ve npm audit (sıfır bildirilmiş açık) geçti.
- Kalıcı provider seçimi, gerçek mail, HTTPS, kalıcı secret, giriş UI'si ve eski hesap/veri taşıması bu çalışmanın tamamlanma iddiası değildir.

## 2026-10-27 — Giriş ekranları ve gerçek tarayıcı akışı

- Giriş, kayıt, e-posta doğrulama/yeniden gönderim ve onaylı çıkış ekranları uygulandı. Mevcut müşteri arayüzü ve Sites profilinin giriş davranışı korundu.
- Dönüş yolu testine yeni auth ekranı döngüleri eklendi; önce kırmızı, sonra yeşil görüldü. Güvenli Türkçe hata çevirisi testi de önce eksik helper'da başarısız, uygulamadan sonra başarılı oldu.
- Tarayıcı testi önce eski build'de `/giris` 404 verdi; yeni build'de Edge/Chromium ile mobil form, klavye sırası ve davet → kayıt → doğrulama → giriş → panel → çıkış akışı geçti. Yanlış parola, doğrulanmamış hesap, dış dönüş adresi ve çıkış sonrası erişim reddi doğrulandı. Yakalanmamış tarayıcı JavaScript hatası görülmedi.
- `npm run check` 21 test, TypeScript ve normal build ile geçti. Ayrı oturum tip kontrolü/build'i, API smoke ve hedefli sıfır uyarılı lint geçti. Tarayıcı raporu/görüntüler Git dışındaki `outputs/auth-ui/` altında; sahte test hesapları ve kafe yalnızca ayrı deney DB'sinde kaldı.
- Bağımsız inceleme, tekrarlanan URL parametrelerinin dizi olarak gelince giriş ekranını çökertebildiğini yakaladı. Dört sayfada tekil değer normalizasyonu eklendi; önce kırmızı birim testi, ardından dört yolun tekrarlanan dönüş/e-posta parametreleriyle gerçek tarayıcı kontrolü geçti.
- Gerçek e-posta gönderilmedi; üretim verisine, yayına ve mevcut üyeliklere dokunulmadı. Sonraki küçük adım yeni deneme açmak değil; çalışan oturum profilini ana uygulamaya taşımak, yeni migration ve yapılandırma sınırını netleştirmektir. Parola kurtarma, gerçek mail/kalıcı secret ve HTTPS ardından tamamlanacak.

## 2026-10-27 — Kullanıcı isteğiyle duraklama ve devir

- Giriş ekranları ve düzeltmeleri bağımsız incelemeden sonra `2c0e077` commit'ine alındı. Devir öncesi çalışma ağacı temizdi; yerel `main`, kayıtlı `origin/main` referansından 7 commit ilerideydi. Yeni push veya üretim yayını yapılmadı.
- Bu tur başlatılan oturum test sunucusu kapatıldı; `127.0.0.1:5175` portunun kapalı olduğu doğrulandı. Deney DB'sindeki yalnızca sahte test kayıtları korundu; gerçek veri silinmedi/taşınmadı.
- Kullanıcı burada durmayı, aşamaları beyine kaydetmeyi ve devretmeyi istedi. [[12 - Devir Metni]] sekiz aşama/commit, güncel 21 testlik doğrulama, dosya/çalıştırma sınırları, sade mimari kararları ve devam edilecek küçük dilimle güncellendi. Eski “giriş UI'si yok / tarayıcı denenmedi” devir ifadeleri temizlendi.
- [[00 - Proje Beyni]] üzerine duraklama bağlantısı eklendi. Bu son dilim yalnızca dokümantasyondur; yeni özellik, migration, kurulum veya test verisi yazımı başlatılmadı. Devam için kullanıcının yeni isteği beklenir.

## 2026-10-27 — Bağımsız inceleme bulguları ve oturum yapısının ana uygulamaya taşınması

- **Dilim 1 (`e118891`):** `safeReturnPath` içinde URL normalizasyonu sonrasında da `//` kontrolü ve ters eğik çizgi (`\`) reddi eklendi (`/a/..//example.org` → `/`). Birim testleri (`tests/auth-links.test.mjs`) ve tarayıcıda giriş/çıkış yönlendirme regresyon kontrolleri (`tests/auth-ui.mjs`) geçti.
- **Dilim 2 (`6606345`):** `/api/feedback` içinde `INSERT OR IGNORE` sonucu (`meta.changes`) kontrol edilerek aynı token ile eşzamanlı farklı içerik gönderildiğinde 409 döndürülmesi sağlandı (`persistSubmission`). Müşteri ekranında (`app/ui/customer.tsx`) 409 alındığında bekleyen token körlemesine sıfırlanmadan “Mevcut bildirimi takip et” ve “Yeni bildirim başlat” seçenekleri sunuldu; birim, API (`tests/api-flow.mjs`) ve tarayıcı (`tests/auth-ui.mjs`) testleri geçti.
- **Dilim 3 (`a522659`):** `admin.tsx`, `invite.tsx`, `management.tsx` ve `platform.tsx` içindeki React hook / purity ESLint hataları giderildi; `npm run lint` ana `npm run check` komutuna dahil edildi.
- **Dilim 4 (`1d952d9`):** Better Auth 1.7.14 ana paket bağımlılıklarına eklendi; `auth_users`, `auth_sessions`, `auth_accounts`, `auth_verifications` tabloları (`spike_mail` hariç) `db/schema.ts` ve `drizzle/0002_omniscient_blue_marvel.sql` migration'ı olarak üretildi. Boş yerel D1 üzerinde `0000` + `0001` + `0002` migration uyumluluğu ve oturum yaşam döngüsü `tests/session-auth.test.mjs` ile doğrulandı. `AVLU_AUTH_MODE=session` seçimi `vite.config.ts`, `worker/index.ts`, `app/lib/auth.ts`, `app/lib/session-auth.ts` ve `app/api/auth/[...all]/route.ts` üzerinden UI ve sunucuda tutarlı hale getirildi.
- **Dilim 5 (`5c8a74e`, `fd36930`):** Alt-agent orkestrasyonu ve bağımsız kod denetimiyle üye yetkisi kaldırıldığında kullanıcının artık yetkili olmadığı kapsamdaki kullanılmamış davetlerin atomik olarak iptal edilmesi (`app/api/team/route.ts`), oturum düşürmeli parola sıfırlama akışı (`/parola-sifirla`, `sendResetPassword`, `revokeSessionsOnPasswordReset: true`) ve e-posta gönderim callback'leri tanımlı olmadığında 503 fail-closed koruması tamamlandı.
- `npm run check` (TypeScript, ESLint, 24 birim testi, build), `AVLU_AUTH_MODE=session npm run build`, `npm run test:api`, `npm run auth-spike:setup`, `npm run auth-spike:typecheck`, `npm run auth-spike:build`, `npm run test:auth-ui` ve `npm run auth-spike:smoke` geçti. Bütün yerel test sunucuları kapatıldı ve `5173`, `5174`, `5175` portlarının kapalı olduğu doğrulandı.
- **Dilim 6:** Kullanıcının “ChatGPT hesabıyla giriş yapılmasın, kendimize ait bir kullanıcı auth kalitemiz olsun” kararıyla ana uygulamanın varsayılan kimlik modu `session` (kendi e-posta/parola oturumumuz) yapıldı; yerel `.wrangler/state` D1 veritabanına `0002_omniscient_blue_marvel.sql` uygulandı ve `npm run test:api` (`api-flow.mjs`, `tenancy-api.mjs`) sahte ChatGPT çerezi yerine gerçek Better Auth oturumlarıyla (`tests/local-auth-cookie.mjs`) doğrulandı.
- **Dilim 7 (`639c9c4`):** Uygulama deneysel `vinext` katmanından standart **Next.js 16** (`next dev`/`next build`/`next start`) ve yerleşik `node:sqlite` + yerel dosya depolama adaptörüne (`app/lib/runtime.ts`) geçirildi. Tahmin edilebilir `/k/{isletme}/{sube}` rotası (`404`) ve QR'sız bildirim gönderimi kapatılıp tüm bildirimlerde 32-haneli benzersiz `qrCode` (`/q/{kod}`) zorunlu kılındı. `/` ana sayfası (`?qr=` parametresi yoksa) Avlu ürün tanıtımı ve işletme giriş vitrinine (`app/ui/landing.tsx`) dönüştürüldü. `npm run check`, `npm run test:api` ve `npm run test:auth-ui` standart Next.js 16 sunucusu üzerinde geçti.
- **Dilim 8 (Temizlik):** Next.js 16 geçişi sonrasında boşa çıkan bütün eski Sites/`vinext`/Worker/deney ve başlangıç şablonu dosyaları (`vite.config.ts`, `worker/`, `cloudflare-env.d.ts`, `.openai/`, `.sites-runtime/`, `.vinext/`, `dist/`, `spikes/`, `scripts/`, `lib/`, `components/`, `hooks/`, `vendor/`, `components.json`, `examples/`, `db/index.ts`, `app/chatgpt-auth.ts`, `app/lib/sites-user.ts`, `app/env.d.ts`, `app/k/`, `tests/auth.test.mjs`, `PROJECT-PLAN.md`, `outputs/*.tar.gz`) silindi ve `npm run check` ile doğrulandı.

## 2026-10-28 — Kalıntı temizliği, veri yeri, gizli platform paneli

- Veritabanı `.wrangler/state/v3/d1/miniflare-…/….sqlite` yolundan SQLite backup API ile `data/avlu.sqlite` içine kopyalandı; tablo satır sayıları birebir eşleşti. Logolar `data/uploads/` altına kopyalandı. Önceki halin kopyası `data/yedek/avlu-2026-10-28-oncesi.sqlite`. Yeni veritabanından miniflare `_cf_METADATA` ve eski `spike_mail` tabloları düşürüldü; `.wrangler/` silindi. `.dev.vars` → `.env.local`.
- `app/lib/runtime.ts`: `@cloudflare/workers-types` yerine yerel `Database`/`Statement`/`FileStore` tipleri (Better Auth'un SQLite dialect'inin beklediği `prepare`/`batch`/`exec` şekli korundu). Turbopack'in bütün projeyi izleme (trace) uyarıları `turbopackIgnore` ile giderildi.
- Kullanılmayan 30 paket (`vinext`, `wrangler`, `vite`, `@cloudflare/*`, `@vitejs/*`, shadcn şablon paketleri vb.) kaldırıldı. `oai-authenticated-user-*` başlık temizliği ve ChatGPT dönüş yolu kalıntıları kaldırıldı. Yerel e-posta kutusu `local_mail` olarak yeniden adlandırıldı.
- `/yonetim` ve `GET/POST /api/platform/organizations` artık oturumsuz ve yönetici olmayan herkese 404 döner; tanıtım sayfasından "Hesap oluştur" ve "Platform yönetimi" bağlantıları kaldırıldı, sayfa sadeleştirildi.
- Doğrulama: `npm run check` (16 birim testi, lint yalnızca önceden var olan 9 uyarı, build uyarısız), `npm run test:api` (yeni 404 kontrolleri dahil), `npm run test:auth-ui` geçti. Tarayıcıda `/` mobil/masaüstü görüntülendi, bağlantılar yalnızca `/` ve `/giris`; `/yonetim` oturumsuz 404.
- Gözlem: veritabanında 8 `platform_admins` kaydı var, bunlardan yalnızca 1'i gerçek bir hesaba bağlı; diğerleri silinmiş test kullanıcılarından kalan sahipsiz kayıtlar. Testler yerel geliştirme veritabanına yazıyor.

## 2026-10-28 — Render hazırlığı, günlük yedek, rastgele admin adresi

- Kullanıcı Supabase yerine Render'ı onayladı (VPS yok; mevcut SQLite kodu değişmeden çalışsın). `render.yaml` Render'ın JSON şemasıyla doğrulandı (0 hata): Frankfurt, `0.5c-512mb`, `/var/data` 1 GB disk, `NODE_VERSION=24`, `AUTH_SECRET`/`RATE_LIMIT_SALT` Render üretir, `AUTH_ORIGIN`/`ADMIN_EMAIL` panelden girilir. `npm start` artık `PORT` ortam değişkenini kullanır.
- Render disk kopyalarının çalışan veritabanını tutarlı geri yüklemeyeceği (belge uyarısı) nedeniyle `VACUUM INTO` ile günlük kopya eklendi (`AVLU_BACKUP_DIR`, açılışta + saatlik kontrol, 14 kopya). `tests/backup.test.mjs` kopya okunabilirliği, aynı gün üzerine yazmama ve saklama sınırını doğrular.
- Platform paneli Repetion'daki gibi rastgele adrese taşındı (`app/lib/platform-path.ts`). Bağlantı yalnızca yöneticiye prop olarak gönderilir; `.next/static` içinde adres bulunmadığı doğrulandı.
- Doğrulama: `npm run check` (17 test, build uyarısız), `npm run test:api` (yeni adres: oturumsuz 404, yönetici 200, rolü alınınca 404), `npm run test:auth-ui`; Render benzeri `PORT=10077 npm start` ile `/` 200, eski `/yonetim` 404, yedek dosyası oluştu ve `integrity_check=ok`.

## 2026-10-28 — Kararların beyne işlenmesi

- Kullanıcının istediği üzerine bu sohbetteki ürün/altyapı düşünceleri [[18 - Is Modeli ve Altyapi Kararlari]] notunda toplandı: satışla açılan abonelik, tek giriş + rol, gizli panelin güvenlik değeri, veritabanının sunucuda olması, Render seçimi ve Supabase/Turso/VPS karşılaştırması, e-posta seçenekleri (Gmail SMTP → alan adı + Resend/Brevo), amaca göre açık boşluklar.
- [[00 - Proje Beyni]], [[04 - Kararlar ve Tasarim Ilkeleri]], [[10 - Yol Haritasi]], [[11 - Urun Sahipligi ve Gecis]], [[12 - Devir Metni]] ve [[13 - Acik Sorular ve Riskler]] bu kararlara göre güncellendi. Kod değişikliği yok.
- Bekleyen: kullanıcı Avlu'ya özel Gmail hesabı ve uygulama şifresini hazırlayacak; ardından SMTP gönderimi eklenecek.

## 2026-10-28 - SMTP e-posta gönderimi (Spacemail)

- Kullanıcı Gmail/Resend yerine elindeki `help@repetion.com` Spacemail kutusunu seçti ("şu an ek güvenlik önlemine gerek yok"). Not: uygulama posta kutusu şifresini tutar; ileride Resend'e geçiş yalnızca `SMTP_*` değişikliğidir.
- `app/lib/mailer.ts` (nodemailer 10.2.1): `SMTP_HOST`, `SMTP_PORT` (465 SSL / 587 STARTTLS), `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`; doğrulama ve parola sıfırlama şablonları (HTML kaçışlı). `session-auth.ts` canlı adreste SMTP'yi, yerelde test kutusunu (`local_mail`) kullanır; SMTP yoksa canlıda 503 korunur.
- `render.yaml`: `SMTP_HOST=mail.spacemail.com`, `SMTP_PORT=465`; `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` panelden (`sync: false`). `.env.example` güncellendi.
- `npm run mail:test -- alici@ornek.com`: `.env.local` değerleriyle gerçek test e-postası gönderir. `tests/mailer.test.mjs` eklendi; `npm run check` geçti.
- Karar notu: QR kartları `onrender.com` adresiyle basılmaz; basımdan önce kontrolümüzde kalıcı bir adres (ör. `avlu.repetion.com`) bağlanır.

## 2026-10-28 - Ücretsiz yayın: Vercel + Turso

- Kullanıcı Render'ın aylık ücretini istemedi; Vercel + Turso onaylandı.
- `app/lib/runtime.ts`: aynı `Database` arayüzü için ikinci uygulama `createLibsqlDatabase` (`@libsql/client` 0.18.0, üretimde HTTP istemcisi). `TURSO_DATABASE_URL` varsa Turso, yoksa yerel `node:sqlite`. `file:` adresi yerel libSQL dosyasıyla tam test yapmaya izin verir.
- Logolar `files` tablosuna taşındı (`drizzle/0003_stored_files.sql`, `db/schema.ts`); yerel eski dosyalar yedek okuma yolu olarak korunur.
- `scripts/db-migrate.mjs` + `npm run db:migrate`; `npm run build` önce bunu çalıştırır (Turso yoksa atlar). `vercel.json`: `fra1`.
- `tests/libsql.test.mjs`: migration, satır eşleme, `INSERT OR IGNORE` değişiklik sayısı, atomik batch + `changes()`, logo deposu ve Better Auth kayıt→doğrulama→giriş→parola sıfırlama.
- Doğrulama: `npm run check` (25 test, build) yerel modda; ayrıca geliştirme veritabanının kopyası libSQL modunda (`TURSO_DATABASE_URL=file:...`, port 5180) `test:api` ve `test:auth-ui` geçti. Geçici veritabanı silindi; kullanıcının 5173'teki sunucusuna dokunulmadı.

## 2026-10-28 - E-posta tekrar sınırı ve IP düzeltmesi

- Adres başına sınır (`app/lib/email-limit.ts`, `auth_email_sends`): aynı adrese 60 sn'de 1, kayan bir saatte en fazla 5 doğrulama/parola sıfırlama e-postası; tek SQL ifadesiyle atomik, 429 + `retryAfter`. Yerel loopback'te kapalı (testler hemen tekrar gönderir).
- Better Auth IP sınırı bellekten veritabanına (`auth_rate_limits`): Vercel'de örnekler arasında paylaşılır; e-posta gönderen rotalara IP başına saatte 10.
- Ekran: gönderimden sonra `Tekrar göndermek için N sn` geri sayımı; kayıttan sonra doğrulama sayfası geri sayımla açılır (`sent=1`).
- Hata düzeltmesi: müşteri bildirim sınırlayıcısı IP'yi yalnızca Cloudflare başlığından okuyordu; Vercel'de bütün müşteriler tek kovayı (10 dk'da 50) paylaşıyordu. `app/lib/client-ip.ts`: `x-real-ip` → `cf-connecting-ip` → `x-forwarded-for`.
- Doğrulama: 32 test + build; geliştirme DB kopyasında `test:api` ve `test:auth-ui` (geri sayım kontrolü dahil) geçti.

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
