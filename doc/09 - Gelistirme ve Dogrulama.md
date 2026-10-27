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
npm run dev
```

Yerel işletme ve platform girişi: `/giris`, `/kayit`, `/eposta-dogrulama`, `/parola-sifirla`, `/cikis` (kendi e-posta/parola oturum sistemimiz varsayılan olarak etkindir; ChatGPT ile giriş kullanılmaz).

`.env.local` gizli ve ignore edilmiş yerel dosyadır (Next.js kendisi, Node test betikleri `app/lib/runtime.ts` üzerinden okur). Anahtar adları `.env.example` içindedir. Gerçek değerleri notlara kopyalama. Kurulu bağımlılıkları sebepsiz yeniden kurma; yeni makinede proje kökündeki README'yi izle.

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

`0000_happy_butterfly.sql`, `0001_windy_wallop.sql` ve `0002_omniscient_blue_marvel.sql` sıralı migration geçmişidir (`0002` Better Auth tablolarını içerir; yerel doğrulama kutusu `local_mail` üretim şemasında yer almaz). Yeni şema değişikliği yeni migration üretir. Aynı SQL'i mevcut veritabanına tekrar uygulama.

## Kurulum sırası ve bağımlılık envanteri

1. Node kur; `package.json` alt sınırı 22.13. Bu tur doğrulanan sürüm 24.18.1, npm 11.11.0. Alt sınırdaki bütün sürümler ayrıca denenmiş değildir.
2. Temiz klonda proje kökünden `npm ci` çalıştır. Kilit dosyası korunur; mevcut çalışma kopyasında gereksiz yeniden kurulum yapma.
3. `.env.local` içinde `ADMIN_EMAIL`, `RATE_LIMIT_SALT` ve en az 32 karakterlik `AUTH_SECRET` anahtarlarını ayarla. Gerçek değerleri Git'e ekleme.
4. `app/lib/runtime.ts` ilk çalışmada `data/avlu.sqlite` (veya `AVLU_DB_PATH`) veritabanını açar ve eksikse `drizzle/0000`, `0001`, `0002` migration'larını otomatik uygular. `data/` git'e girmez.
5. `npm run dev` (veya `npm run build` + `npm start`) ile Next.js 16 sunucusunu `127.0.0.1:5173` üzerinde aç. Başka terminalde `npm run check`, `npm run test:api` ve `npm run test:auth-ui` çalıştır.

| Bileşen | Kaynak / sınır |
| --- | --- |
| Next.js 16 App Router | `next.config.ts`, `app/` |
| Veritabanı (`node:sqlite`) | `app/lib/runtime.ts`, `app/lib/server.ts`; şema `db/schema.ts` ve `drizzle/` |
| Logo depolama | `app/lib/runtime.ts` (`data/uploads` veya `AVLU_UPLOADS_PATH`), `app/api/logo/[organizationId]/route.ts` |
| Kimlik ve oturum | `app/lib/session-auth.ts`, `app/lib/auth.ts`, `app/api/auth/[...all]/route.ts` (Better Auth 1.7.14) |

## Yerel tarayıcı kontrolü (`test:auth-ui`)

Bir terminalde `npm start` (veya `npm run dev`), başka terminalde `npm run test:auth-ui` çalıştır. Playwright (kurulu Edge/Chromium) üzerinden `127.0.0.1:5173` adresinde:
- `/` ürün tanıtım vitrini, `/giris`, `/kayit`, `/eposta-dogrulama`, `/parola-sifirla`, `/cikis` ekranlarını,
- 390 px mobil görünüm ve klavye sırasını,
- Davet → kayıt → doğrulama → giriş → işletme paneli → çıkış → parola sıfırlama → yeni parolayla giriş akışını,
- Normalizasyon sonrası dış yönlendirme engelini (`/a/..//example.org`),
- Tahmin edilebilir `/k/...` adresinin ve QR'sız bildirim gönderiminin `404` ile reddedilmesini,
- `/q/{kod}` üzerinde 409 çakışma kurtarma seçeneklerini ve eşzamanlı token yarışını doğrular ve test sonunda kendi oluşturduğu kayıtları temizler.
- [ ] Gerçek telefonda QR, mesaj ve takip.
- [ ] Dar ekranlarda taşma kontrolü.
- [ ] Klavyeyle form, sekme ve davet akışı.
- [ ] İşletmenin aynı anda iki oturumla müdahalesi.
- [ ] Kullanıcıya ait hedef kimlik ve altyapıda giriş testi.
- [ ] Yedek alıp geri yükleme denemesi.

Geçmiş kanıt: [[03 - Mevcut Durum]]. Hedef altyapı kararı: [[11 - Urun Sahipligi ve Gecis]].
