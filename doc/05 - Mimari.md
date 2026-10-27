---
type: architecture
updated: 2026-10-27
tags: [avlu, mimari]
---
# Mimari

Üst: [[00 - Proje Beyni]]

## Mevcut uygulama mimarisi

React 19 + TypeScript arayüz, **Next.js 16 (App Router)** uygulama sunucusu, yerleşik `node:sqlite` (`app/lib/runtime.ts`) veritabanı/yerel logo depolama adaptörü, Drizzle şema/migration (`drizzle/0000`..`0002`) ve **Better Auth 1.7.14** tabanlı kendi e-posta/parola oturum sistemimiz kullanılıyor. Eski `vinext`, Worker, Sites/ChatGPT ve spike katmanları kaldırılmıştır.

```mermaid
flowchart LR
  V[Ziyaretçi /] --> L[Avlu Tanıtım Vitrini]
  M[Müşteri /q/kod] --> C[Müşteri Bildirim Ekranı]
  C --> API[Next.js API Routes]
  I[İşletme Paneli /isletme] --> AUTH[Better Auth Oturum ve Üyelik]
  P[Gizli Platform Paneli PLATFORM_PATH] --> AUTH
  AUTH --> API
  API --> DB[(SQLite data/avlu.sqlite)]
  API --> FILES[(Logolar data/uploads)]
  T[Takip /takip#anahtar] --> API
```

Panel ve takip yaklaşık beş saniyede bir yenilenir; WebSocket veya kapalı panel için push yoktur.

## Kod bölgeleri

| Bölge | Kaynak |
| --- | --- |
| Sayfalar | `app/**/page.tsx` |
| Arayüz bileşenleri | `app/ui/` |
| API uçları | `app/api/` |
| İş kuralları ve tipler | `app/lib/domain.ts` |
| Kimlik/şube yetkilendirmesi | `app/lib/tenancy.ts` |
| Kimlik ve oturum yönetimi | `app/lib/auth.ts`, `app/lib/session-auth.ts`, `app/lib/session-user.ts`, `app/lib/auth-user.ts` |
| İstek temizleme ve gövde sınırı | `app/lib/prepared-request.ts` |
| Ortak giriş/çıkış bağlantıları | `app/lib/auth-links.ts`, `app/lib/auth-form.ts` |
| Davet kabulü ve oluşturma | `app/lib/invites.ts` |
| Eski veri eşleme | `app/lib/legacy-backfill.ts` |
| Veritabanı ve depolama adaptörü | `app/lib/runtime.ts`, `app/lib/server.ts` |
| Veritabanı şeması | `db/schema.ts` |
| Şema geçmişi | `drizzle/` (`0000`, `0001`, `0002`) |
| Yapılandırma | `next.config.ts`, `drizzle.config.ts`, `package.json` |

## Güvenlik ve mimari sınırlar

- **Tek kimlik sistemi:** İşletme, platform ve davet sayfaları `getCurrentUser` üzerinden Better Auth oturumunu doğrular (`emailVerified === true` zorunludur); ChatGPT/Sites girişi kaldırılmıştır.
- **Benzersiz QR sınırı:** Müşteri bildirimi yalnızca 32 haneli tahmin edilemez `/q/{kod}` (veya eski `/?qr={kod}`) bağlantılarıyla çalışır; tahmin edilebilir `/k/{isletme}/{sube}` rotası kapatılmıştır (`404`).
- **Tanıtım vitrini:** `/` kök adresi (`?qr=` parametresi yoksa) Avlu ürün tanıtımını ve işletme giriş bağlantılarını (`app/ui/landing.tsx`) sunar.

Devam: [[06 - Veri Modeli ve Erisim]] · [[08 - API Haritasi]]
