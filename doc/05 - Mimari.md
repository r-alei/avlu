---
type: architecture
updated: 2026-10-26
tags: [avlu, mimari]
---
# Mimari

Üst: [[00 - Proje Beyni]]

## Mevcut prototip

React + TypeScript arayüz, Vinext uygulama sunucusu, Cloudflare Workers çalışma ortamı, D1 veritabanı, Drizzle şema/migration ve R2 logo depolaması kullanıyor. İşletme kimliği Sites/ChatGPT başlıklarından geliyor.

```mermaid
flowchart LR
  M[Müşteri / QR] --> C[Müşteri sayfası]
  C --> API[API]
  I[İşletme paneli] --> AUTH[Kimlik ve üyelik kontrolü]
  P[Platform paneli] --> AUTH
  AUTH --> API
  API --> DB[(D1)]
  API --> R2[(R2 logolar)]
  T[Takip bağlantısı] --> API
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
| Davet kabulü ve oluşturma | `app/lib/invites.ts` |
| Eski veri eşleme | `app/lib/legacy-backfill.ts` |
| Veritabanı şeması | `db/schema.ts` |
| Şema geçmişi | `drizzle/` |
| Çalışma ortamı | `worker/`, `vite.config.ts`, `.openai/hosting.json` |

## Bağımsız ürün için değerlendirilecek sınırlar

UI ve iş kuralları yeniden kullanılabilir. Kimlik sağlayıcısı, çalışma ortamı bağları, veritabanı erişimi, logo depolama ve yayın iş akışı mevcut platforma bağlıdır. Sadece alan adı değiştirmek bağımsız ürün geçişini tamamlamaz.

Hedef teknoloji henüz seçilmedi; mevcut yığını koruma veya değiştirme kararı [[11 - Urun Sahipligi ve Gecis]] kapsamında verilir. Modüler monolit önerisi, kimlik sınırları ve kabul kapıları [[15 - Hedef Mimari ve Ilk Surum]] içindedir. Bu öneri henüz uygulanmış mimari değildir.

Devam: [[06 - Veri Modeli ve Erisim]] · [[08 - API Haritasi]]
