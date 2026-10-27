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

Yerel işletme girişi: `/signin-with-chatgpt?return_to=/yonetim`. Bu test girişi üretim kimlik sistemi değildir.

`.dev.vars` gizli ve ignore edilmiş yerel dosyadır. Anahtar adları `.env.example` içindedir. Gerçek değerleri notlara kopyalama. Kurulu bağımlılıkları sebepsiz yeniden kurma; yeni makinede proje kökündeki README'yi izle.

## Kontroller

```powershell
npm run check
```

Bu komut TypeScript → birim testleri → üretim build sırasını izler ve ilk başarısızlıkta durur. Tekil komutlar: `npm run typecheck`, `npm test`, `npm run build`. API testleri yerel veritabanını değiştirdiği için bu güvenli başlangıç kontrolüne dahil değildir.

Yerel sunucu açıkken:

```powershell
$env:TEST_ORIGIN='http://127.0.0.1:5173'
npm run test:api
```

`tenancy-api` yerel veritabanını geçici olarak değiştirir ve test kafelerini temizler. Platform test rolünü de geçici değiştirir; ortak kullanılan bir geliştirme ortamında habersiz çalıştırma. `api-flow` yerel `[API TEST]` mesajları bırakabilir. Bu scriptler gerçek müşteri ortamında çalıştırılmaz.

## Migration ve üretim sınırı

`0000_happy_butterfly.sql` ve `0001_windy_wallop.sql` uygulanmış geçmiş olarak korunur. Yeni şema değişikliği yeni migration üretir. Aynı SQL'i mevcut veritabanına tekrar uygulama. Yerel ve hosted veritabanları ayrıdır.

## Kurulum sırası ve bağımlılık envanteri

1. Node kur; `package.json` alt sınırı 22.13. Bu tur doğrulanan sürüm 24.18.1, npm 11.11.0. Alt sınırdaki bütün sürümler ayrıca denenmiş değildir.
2. Temiz klonda proje kökünden `npm run install:ci` çalıştır. Kilit dosyası korunur; mevcut çalışma kopyasında gereksiz yeniden kurulum yapma.
3. README'deki yalnızca yerel deneme için tanımlanmış `ADMIN_EMAIL` ve `RATE_LIMIT_SALT` anahtarlarını `.dev.vars` içinde ayarla. Gerçek değerleri Git'e ekleme. Bu tur mevcut gizli dosya okunmadı veya değiştirilmedi.
4. `npm run build` ile `dist/server/wrangler.json` üret.
5. Yalnızca boş yerel veritabanında README'deki Wrangler komutuyla önce `drizzle/0000_happy_butterfly.sql`, sonra `drizzle/0001_windy_wallop.sql` uygula. Mevcut veritabanında yalnızca eksik migration uygulanır; bu tur migration tekrar çalıştırılmadı.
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

- [ ] Gerçek telefonda QR, mesaj ve takip.
- [ ] Dar ekranlarda taşma kontrolü.
- [ ] Klavyeyle form, sekme ve davet akışı.
- [ ] İşletmenin aynı anda iki oturumla müdahalesi.
- [ ] Kullanıcıya ait hedef kimlik ve altyapıda giriş testi.
- [ ] Yedek alıp geri yükleme denemesi.

Geçmiş kanıt: [[03 - Mevcut Durum]]. Hedef altyapı kararı: [[11 - Urun Sahipligi ve Gecis]].
