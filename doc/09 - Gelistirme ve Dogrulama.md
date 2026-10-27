---
type: runbook
updated: 2026-10-27
tags: [avlu, gelistirme, test]
---
# Geliştirme ve doğrulama

Üst: [[00 - Proje Beyni]]

## Yerel çalışma

Proje kökü `C:\Users\ralei\Desktop\new\avlu`. Mevcut prototipin `package.json` motor gereksinimi Node 22.13+; önceki testler Node 24 ile yapıldı.

```powershell
cd C:\Users\ralei\Desktop\new\avlu
npm run dev -- --hostname 127.0.0.1
```

Yerel işletme ve platform girişi: `/giris`, `/kayit`, `/eposta-dogrulama`, `/parola-sifirla`, `/cikis` (kendi e-posta/parola oturum sistemimiz varsayılan olarak etkindir; ChatGPT ile giriş kullanılmaz).

`.dev.vars` gizli ve ignore edilmiş yerel dosyadır. Anahtar adları `.env.example` içindedir. Gerçek değerleri notlara kopyalama. Kurulu bağımlılıkları sebepsiz yeniden kurma; yeni makinede proje kökündeki README'yi izle.

## Kontroller

```powershell
npm run check
```

Bu komut TypeScript → ESLint → birim testleri → üretim build sırasını izler ve ilk başarısızlıkta durur. Tekil komutlar: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`. API testleri yerel veritabanını değiştirdiği için bu güvenli başlangıç kontrolüne dahil değildir.

Yerel sunucu açıkken:

```powershell
$env:TEST_ORIGIN='http://127.0.0.1:5173'
npm run test:api
```

`tenancy-api` yerel veritabanını geçici olarak değiştirir ve test kafelerini temizler. Platform test rolünü de geçici değiştirir; ortak kullanılan bir geliştirme ortamında habersiz çalıştırma. `api-flow` yerel `[API TEST]` mesajları bırakabilir. Bu scriptler gerçek müşteri ortamında çalıştırılmaz.

## Migration ve üretim sınırı

`0000_happy_butterfly.sql`, `0001_windy_wallop.sql` ve `0002_omniscient_blue_marvel.sql` sıralı migration geçmişidir (`0002` Better Auth tablolarını içerir; özel test kutusu `spike_mail` üretim şemasında yer almaz). Yeni şema değişikliği yeni migration üretir. Aynı SQL'i mevcut veritabanına tekrar uygulama. Yerel ve hosted veritabanları ayrıdır.

## Kurulum sırası ve bağımlılık envanteri

1. Node kur; `package.json` alt sınırı 22.13. Bu tur doğrulanan sürüm 24.18.1, npm 11.11.0. Alt sınırdaki bütün sürümler ayrıca denenmiş değildir.
2. Temiz klonda proje kökünden `npm run install:ci` çalıştır. Kilit dosyası korunur; mevcut çalışma kopyasında gereksiz yeniden kurulum yapma.
3. README'deki yerel deneme için tanımlanmış `ADMIN_EMAIL`, `RATE_LIMIT_SALT` ve en az 32 karakterlik `AUTH_SECRET` anahtarlarını `.dev.vars` içinde ayarla. Gerçek değerleri Git'e ekleme.
4. `npm run build` ile `dist/server/wrangler.json` üret.
5. Yalnızca boş yerel veritabanında README'deki Wrangler komutuyla sırasıyla `drizzle/0000_happy_butterfly.sql`, `drizzle/0001_windy_wallop.sql` ve `drizzle/0002_omniscient_blue_marvel.sql` uygula. Mevcut veritabanında yalnızca eksik migration uygulanır.
6. `npm run dev -- --hostname 127.0.0.1` ile geliştirme sunucusunu aç. Başka terminalde `npm run check` ve gerektiğinde `TEST_ORIGIN` ayarlayarak `npm run test:api` çalıştır.

| Bağımlılık | Kaynak / sınır |
| --- | --- |
| D1, `DB` bağı | `app/lib/server.ts`; yerel durum `.wrangler/state` içinde |
| R2, `BUCKET` bağı | Logo API'si; yerel bağlar Vite/Workers üzerinden |
| Bağ adları | `.openai/hosting.json`, `vite.config.ts` tarafından okunuyor |
| Yerel kimlik taklidi | `scripts/vite/sites-vite-plugin.ts`; üretim oturumu değil |
| Gerçek mevcut kimlik | `app/chatgpt-auth.ts`; Sites'in güvenilir kimlik başlıklarını bekliyor |
| Çalıştırma araçları | `scripts/run-framework.mjs`, `scripts/sites-env.mjs`, `scripts/tool-environment.mjs` |
| Yerel araç durumu | `.sites-runtime`; Git dışında, hesap/alan adı gerektirmeyen geliştirme yapılandırması |

Build'in geçmesi Sites'ten bağımsız yayının tamamlandığı anlamına gelmez. Kimlik adaptörü, Sites eklentileri, bağ yapılandırması ve hedef yayın yolu P2 kapsamında ayrıca ayrıştırılacak. Bu tur sıfırdan bağımlılık kurulumu yapılmadı; kurulu bağımlılıklarla açılış/build/API doğrulandı. Gerçek tarayıcı/mobil kabulü bu HTTP kontrolleriyle tamamlanmış sayılmaz.

## Kalan kabul kontrolü

### Oturum ekranları için yerel tarayıcı kontrolü

`spikes/002-session-auth/README.md` kurulumuyla ayrı yerel DB'yi hazırla; `npm run auth-spike:build`, bir terminalde `npm run auth-spike:serve`, başka terminalde `npm run test:auth-ui` çalıştır. Sunucunun hazır olmasını bekle. Normal build ile oturum build'ini eşzamanlı çalıştırma.

Tarayıcı testi Playwright 1.64.1 kullanır; bu Windows makinesinde kurulu Edge üzerinden çalıştı. Diğer sistemlerde Playwright Chromium kurulumu gerekir. Test yalnızca sabit `127.0.0.1:5175` adresi ve doğru deney işaretçisiyle çalışır. Ayrı deney DB'sinde sahte hesap, kafe ve davet bırakır; `check` içine dahil edilmez. Doğrulama bağlantısı HTTP'den değil özel yerel test kutusundan okunur; gerçek e-posta gönderilmez. Çıktılar Git dışında `outputs/auth-ui/` altındadır; parola, çerez ve davet/doğrulama anahtarı rapora yazılmaz.

Test ayrıca yerel oturum ve üyelik kayıtları bırakır. Aynı deney DB'sini kullanan `auth-spike:smoke` ve diğer yazma testleriyle seri çalıştır; aynı anda başlatma. Bu kalıntılar yalnızca atılabilir deney verisidir, üretim hesabı değildir.

Doğrulanan kapsam: mobil giriş formu ve klavye sırası; davet bağlantısının kayıt/doğrulama boyunca korunması; doğrulanmamış hesap ve yanlış parola reddi; yeniden doğrulama gönderimi; işletme paneli; çıkış ekranını açmanın oturumu kapatmaması, açık onaydan sonra erişimin kesilmesi; harici dönüş adresinin reddi. Gerçek telefon, Safari/Firefox, bütün ekranların dar görünümü ve parola kurtarma bu testin kapsamında değil.

- [ ] Gerçek telefonda QR, mesaj ve takip.
- [ ] Dar ekranlarda taşma kontrolü.
- [ ] Klavyeyle form, sekme ve davet akışı.
- [ ] İşletmenin aynı anda iki oturumla müdahalesi.
- [ ] Kullanıcıya ait hedef kimlik ve altyapıda giriş testi.
- [ ] Yedek alıp geri yükleme denemesi.

Geçmiş kanıt: [[03 - Mevcut Durum]]. Hedef altyapı kararı: [[11 - Urun Sahipligi ve Gecis]].
