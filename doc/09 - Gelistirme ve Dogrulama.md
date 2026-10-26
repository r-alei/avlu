---
type: runbook
updated: 2026-10-26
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
node node_modules/typescript/bin/tsc --noEmit
node --experimental-transform-types --test tests/domain.test.mjs tests/branding.test.mjs tests/legacy-backfill.test.mjs
```

Yerel sunucu açıkken:

```powershell
$env:TEST_ORIGIN='http://127.0.0.1:5173'
node tests/api-flow.mjs
node tests/tenancy-api.mjs
```

`tenancy-api` yerel veritabanını geçici olarak değiştirir ve test kafelerini temizler. Platform test rolünü de geçici değiştirir; ortak kullanılan bir geliştirme ortamında habersiz çalıştırma. `api-flow` yerel `[API TEST]` mesajları bırakabilir. Bu scriptler gerçek müşteri ortamında çalıştırılmaz.

## Migration ve üretim sınırı

`0000_happy_butterfly.sql` ve `0001_windy_wallop.sql` uygulanmış geçmiş olarak korunur. Yeni şema değişikliği yeni migration üretir. Aynı SQL'i mevcut veritabanına tekrar uygulama. Yerel ve hosted veritabanları ayrıdır.

## Kalan kabul kontrolü

- [ ] Gerçek telefonda QR, mesaj ve takip.
- [ ] Dar ekranlarda taşma kontrolü.
- [ ] Klavyeyle form, sekme ve davet akışı.
- [ ] İşletmenin aynı anda iki oturumla müdahalesi.
- [ ] Kullanıcıya ait hedef kimlik ve altyapıda giriş testi.
- [ ] Yedek alıp geri yükleme denemesi.

Geçmiş kanıt: [[03 - Mevcut Durum]]. Hedef altyapı kararı: [[11 - Urun Sahipligi ve Gecis]].
