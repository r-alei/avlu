# Faz 0 — İzole test temeli ve mevcut davranış sözleşmesi

Tarih: 2026-10-30

Bu belge mevcut Node/Next.js uygulamasının davranışını dondurur. Rust karşılaştırması, mimari seçimi, barındırma seçimi ve oturum geçişi bu fazın kapsamı dışındadır.

## 1. Başlangıç noktası ve kapsam

- Başlangıç commit'i: `c8aba326b559484fe58275f2872a00e81c8d5357` (`main`, `origin/main` izleniyor).
- Başlangıçta kullanıcıya ait değişiklikler: `app/globals.css`, `app/ui/landing.tsx`, `doc/Proje Haritasi.canvas`. Bu dosyalar Faz 0'da değiştirilmedi.
- Sözleşme 10 API route dosyasındaki 19 HTTP metodunu kapsar.
- Ürün kodu, bağımlılıklar, migration SQL'leri ve yayın ayarları değiştirilmedi.
- Commit, push ve deploy yapılmadı.

Kanıt tabanı: `app/api/**/route.ts`, `app/lib/server.ts`, `app/lib/tenancy.ts`, `app/lib/session-auth.ts`, `app/lib/invites.ts`, `app/lib/domain.ts`, `db/schema.ts` ve kurulu `better-auth@1.7.14` kaynağı.

## 2. Ortak HTTP kuralları

### 2.1 Uygulama JSON yanıtları

`app/lib/server.ts:8-9` üzerinden dönen bütün başarı ve hata JSON yanıtları:

```text
Cache-Control: no-store
Referrer-Policy: no-referrer
X-Content-Type-Options: nosniff
Content-Type: application/json
```

Uygulama hatası gövdesi `{ "error": string }` biçimindedir. `AppError` kendi durum kodunu ve Türkçe kullanıcı mesajını taşır; beklenmeyen hata 500 ve genel bir mesaj döner. Better Auth catch-all yanıtları bu yardımcıdan geçmez; auth başlıkları ve hata alanları aşağıda ayrıdır.

### 2.2 İstek sınırları ve CSRF

- `readBody`: `Content-Type` `application/json` ile başlamalı; JSON nesnesi ve en fazla 8 KiB gövde gerekir. Yanlış tür 415, aşım 413, bozuk/boş gövde 400.
- Bu yolu kullanan yazma işlemleri `Origin` varsa istek origin'iyle aynı olmasını ve `Sec-Fetch-Site: cross-site` olmamasını ister; ihlal 403.
- Logo yükleme aynı origin denetimini uygular; gövde sınırı 256 KiB'dir.
- Auth catch-all gövdesi 256 KiB ile sınırlıdır; aşım boş gövdeli 413 döner. Better Auth kendi trusted-origin denetimini uygular.
- Public origin yoksa auth yalnız `127.0.0.1` veya `localhost` istek origin'ini kabul eder. Eksik/kısa secret veya geçersiz origin yapılandırması 503'tür.

### 2.3 Kimlik ve roller

- Uygulama yetkilendirmesi Better Auth tarafından doğrulanmış oturumu kullanır; JSON veya istemci başlığından kullanıcı kimliği kabul etmez.
- `emailVerified !== true` kullanıcı uygulama oturumu sayılmaz.
- `staff`: mesaj listeleme ve sıralı durum güncelleme.
- `manager`: staff yetkileri, QR listeleme/üretme, kendi şubesinde staff daveti ve şube ekip görünümü.
- `owner` (`scope="*"`): işletme yönetimi, şube oluşturma, bütün rollerin daveti ve ekip yönetimi.
- Platform yöneticisi işletme/şube oluşturabilir ve bütün işletmeleri yönetebilir; mesaj ve QR için ayrıca üyelik gerekir.
- Yalnız `GET /api/platform/organizations` ve `POST /api/platform/organizations` mutlak platform admini ister; bu iki uç anonim veya platform admini olmayan kullanıcıya varlığını gizlemek için 404 döner. `PATCH /api/platform/organizations` ve `POST /api/platform/branches` platform admini **veya ilgili işletmenin owner'ı** ile kullanılabilir; bunlarda anonim 401, giriş yapmış yetkisiz kullanıcı 403 alır.

## 3. Müşteri uçları

### `GET /api/context?qr=<code>&branchId=<optional>`

**200**

```ts
{
  cafe: {
    id: string;
    organizationId: string;
    name: string;
    branch: string;
    organizationSlug: string;
    branchSlug: string;
    tableCount: number;
    primaryColor: string;
    backgroundColor: string;
    logoUrl: string | null;
    customerPath: string;
  };
  tableNumber: number;
}
```

- Geçersiz, eksik veya bilinmeyen 32-hex QR: 404.
- QR ile `branchId` uyuşmazsa: 400.
- DB: QR/şube/marka okur; `publicContext` üzerinden legacy backfill çalıştırabilir.

### `POST /api/feedback`

İstek: `{ token: 64hex, qrCode: 32hex, branchId?: string, category, message, shareTable: boolean, website? }`.

**Başarı:** `{ "ok": true }`

- 201: yeni bildirim.
- 200: aynı token ve aynı normalize edilmiş içerikle idempotent tekrar.
- 409: aynı token farklı şube, mesaj, kategori veya masa tercihi; eşzamanlı farklı gövde yarışında bir 201 ve bir 409.
- 400: alan doğrulama, QR/şube uyuşmazlığı veya honeypot.
- 403: origin reddi; 404: QR yok/geçersiz; 413/415: gövde; 429: oran sınırı.
- Mesaj trim sonrası 1–500 karakter; kategori `Genel | Hizmet | Sipariş | Temizlik | Ortam`; `shareTable=false` masa numarasını null yapar.
- DB: legacy backfill; yeni token yolunda 10 dakikalık pencerede IP başına 10 istek sayacı (`rate_limits`) ve `feedback` insert. Tekrarlarda yeni bildirim/oran sayacı yazılmaz. Eski limit satırları temizlenir.
- Public origin + SMTP varsa yanıt sonrası ekip bildirimi `after()` ile gönderilir; bu dış etki izole testte kapalıdır.

### `GET /api/feedback`

Başlık: `x-feedback-token: <64hex>`.

**200**

```ts
{
  item: {
    id: string;
    category: string;
    message: string;
    tableNumber: number | null;
    status: 0 | 1 | 2;
    reply: string;
    createdAt: number;
    updatedAt: number;
  };
  cafe: CafeContext;
}
```

- Eksik/bozuk token veya kayıt yoksa 404.
- Yanıt `tokenHash` ve ham `cafe_id` içermez.
- DB: token SHA-256 özetiyle bildirim okur; geçerli kayıtta `branchContext` legacy backfill çalıştırabilir.

## 4. İşletme uçları

### `GET /api/admin/feedback?branchId=<optional>`

- **200:** `{ items: Feedback[] }`; en yeni 500 kayıt, `createdAt DESC`.
- `branchId` yoksa erişilebilir ilk şube kullanılır.
- 401: oturum yok/doğrulanmamış; 403: şube üyeliği yok. Platform rolü tek başına erişim sağlamaz.
- DB: oturum okuma/yenileme davranışı, legacy backfill ve ilk yönetici bootstrap'i dışında salt okunur.

### `PATCH /api/admin/feedback?branchId=<branch>`

İstek: `{ id: string, status: number, reply: string }`.

- **200:** `{ ok: true }`.
- Yalnız `0 → 1 → 2` sıralı geçiş; trim sonrası 1–300 karakter müşteri yanıtı zorunlu.
- 400: eksik id/yanıt; 401/403: erişim; 404: bildirim bu şubede yok; 409: sıra dışı veya eski ekran güncellemesi.
- DB: tek transaction içinde koşullu `feedback` update ve `feedback_events` insert; update yarışında event yazılmaz.

### `GET /api/admin/qr?branchId=<optional>`

- **200:** `{ items: Array<{ code: string, tableNumber: number }> }`, masa numarası artan.
- Owner/manager gerekir; 401/403 erişim hataları.
- DB: yetki/backfill/bootstrap dışında salt okunur.

### `POST /api/admin/qr?branchId=<branch>`

- JSON nesne gövdesi gerekir; **200:** `{ ok: true }`.
- 401/403 erişim; 400/403/413/415 ortak gövde kuralları.
- DB: şubenin `tableCount` değerine kadar eksik QR'leri transaction içinde `INSERT OR IGNORE` ile üretir. Mevcut kodları veya fazla satırları silmez/değiştirmez; tekrar idempotenttir.

## 5. Platform ve işletme yönetimi

### `GET /api/platform/organizations`

**200**

```ts
{
  organizations: Array<{
    id: string; name: string; slug: string;
    primaryColor: string; backgroundColor: string; logoUrl: string | null;
  }>;
  branches: Array<{
    id: string; organizationId: string; name: string; slug: string;
    tableCount: number; customerPath: string | null;
  }>;
}
```

- Yalnız platform admin gerekir; anonim ve admin olmayan kullanıcı 404.
- İşletmeler `createdAt DESC`; şubeler `createdAt, id` sıralıdır.
- DB: oturum/backfill/bootstrap dışında salt okunur.

### `POST /api/platform/organizations`

İstek: işletme, ilk şube, tema, masa sayısı ve davet e-postası alanları.

**201**

```ts
{
  organizationId: string;
  branchId: string;
  invite: { id: string; token: string; expiresAt: number };
  customerPath: string;
}
```

- Yalnız platform admin gerekir; anonim ve admin olmayan kullanıcı 404.
- 400: metin, slug, e-posta, 1–200 masa veya kontrast doğrulaması; 409: işletme slug çakışması.
- DB: tek transaction içinde `organizations`, `branches`, `branding`, hash'lenmiş owner `invitations` ve bütün QR satırları. Ham davet token'ı yalnız başarı yanıtında döner.

### `PATCH /api/platform/organizations`

İstek: `{ organizationId, name, primaryColor, backgroundColor }`.

- **200:** `{ ok: true }`.
- Platform admin veya işletme owner'ı; 400 doğrulama, 401 oturum, 403 rol, 404 işletme yok.
- DB: transaction içinde işletme adı ve branding renkleri/`updated_at` güncellenir.

### `POST /api/platform/branches`

İstek: `{ organizationId, name, slug, tableCount }`.

- **201:** `{ id: string }`.
- Platform admin veya işletme owner'ı; 400 doğrulama, 401 oturum, 403 rol, 404 işletme yok, 409 şube slug çakışması.
- DB: transaction içinde şube ve bütün QR satırları.

## 6. Davet ve ekip

### `POST /api/invitations`

İstek: `{ organizationId, email, role: "owner"|"manager"|"staff", branchId? }`.

- **201:** `{ id, token, expiresAt }`; geçerlilik 7 gün.
- Owner davetinde scope otomatik `*`; manager/staff için aynı işletmeye ait `branchId` zorunlu.
- İşletme owner/platform admin her rolü davet eder; şube manager'ı yalnız kendi şubesine staff davet eder.
- 400 alan/rol/şube, 401 oturum, 403 yetki, 404 işletme yok.
- DB: token'ın yalnız SHA-256 özeti `invitations` tablosuna yazılır.

### `PATCH /api/invitations`

İstek: `{ token: 64hex }`; kullanıcı giriş yapmış ve e-postası davetle aynı olmalı.

- **200:** `{ branchId?: string }`; owner için işletmenin ilk şubesi, diğer roller için davet şubesi.
- 401 oturum; 403 e-posta farkı; 404 token biçimi/kayıt; 410 kullanılmış, iptal edilmiş, süresi dolmuş veya yarışı kaybetmiş davet.
- DB: tek transaction içinde koşullu `accepted_by/accepted_at` update ve membership insert/upsert. Eşzamanlı kabulde yalnız bir istek başarılıdır.

### `GET /api/team?organizationId=<id>&branchId=<manager-için>`

**200**

```ts
{
  members: Array<{ userId: string; email: string; role: string; scope: string }>;
  invites: Array<{
    id: string; email: string; role: string; scope: string;
    expiresAt: number; acceptedAt: number | null; revokedAt: number | null;
  }>;
}
```

- Owner/platform admin bütün işletmeyi görür; manager `branchId` ile kendi şubesini görür.
- Üyeler `created_at` artan; davetler `created_at DESC`, en fazla 100.
- 400 parametre, 401 oturum, 403 kapsam/yetki.

### `DELETE /api/team?organizationId=<id>&branchId=<manager-için>`

- Davet iptali gövdesi `{ inviteId }`; üyelik silme gövdesi `{ userId, scope }`.
- **200:** `{ ok: true }`.
- Manager yalnız kendi şubesindeki staff üyeliğini/davetini yönetir.
- Davet yok/kullanılmış: 404. Son işletme owner'ı veya üyelik yok: 409. Kapsam aşımı: 403.
- DB: davet iptali koşullu `revoked_at` update. Üyelik silme ve ilişkili bekleyen davetlerin koşullu iptali tek transaction'dır; son owner korunur.

## 7. Logo

### `GET /api/logo/:organizationId`

- **200:** ham PNG, JPEG veya WebP baytları.
- Başlıklar: `Content-Type`, `X-Content-Type-Options: nosniff`, `Cache-Control: public, max-age=60`, `Content-Security-Policy: default-src 'none'; sandbox`, `ETag`.
- Logo/kayıt/dosya yoksa 404 JSON.
- DB/dosya: `branding` ve DB `files` okur; eski logo için ayrılmış disk deposu fallback'i salt okunur. Backfill veya admin bootstrap yapmaz.

### `POST /api/logo/:organizationId`

- Gövde doğrudan resimdir; PNG/JPEG/WebP imza ve boyut doğrulaması, en fazla 256 KiB ve 2048×2048.
- Platform admin veya işletme owner'ı ve aynı origin gerekir.
- **200:** `{ logoUrl: "/api/logo/<organizationId>?v=<updatedAt>" }`.
- 400 geçersiz resim/MIME, 401/403 erişim/origin, 404 işletme yok, 413 boyut.
- DB: yeni nesne `files` tablosuna yazılır, ardından `branding.logo_key/logo_type/updated_at` güncellenir. Update başarısızsa yeni nesne silinir; eski nesneler yarış güvenliği için saklanır.

## 8. Auth catch-all sözleşmesi

Bütün yollar `/api/auth` altındadır. Uygulama yalnız GET ve POST dışa açar. Buradaki sağlayıcı hataları tipik olarak `{ code?: string, message?: string }` alanlarıyla döner; uygulamanın `{error}` zarfı yalnız kendi yapılandırma/gövde hatalarında kullanılır.

Ortak `AuthUser` alanları: `id`, `name`, `email`, `emailVerified`, `image`, `createdAt`, `updatedAt`. Auth JSON tarihleri JSON'a ISO-8601 metni olarak serileşir; SQLite'ta epoch ms integer'dır.

### 8.1 `POST /sign-up/email`

İstek: `{ name, email, password, callbackURL? }`; parola en az 12 karakter, otomatik giriş kapalı ve e-posta doğrulaması zorunlu.

- **200:** `{ token: null, user: AuthUser }`; session cookie üretmez.
- Mevcut kullanıcıda hesap numaralandırmasını azaltmak için generic 200 dönebilir; 422'yi zorunlu sözleşme sayma.
- 400 geçersiz alan/parola; 429 e-posta/IP limiti; public origin'de gönderici yoksa 503 `{ code: "EMAIL_PROVIDER_UNCONFIGURED", error: string }`.
- DB: yeni kullanıcıda `auth_users` ve credential `auth_accounts`; parola yalnız scrypt hash'i. Loopback mail sink `local_mail` tablosunu gerektiğinde oluşturup e-posta başına URL'yi upsert eder. Public e-posta/IP limitleri ilgili tabloları yazar.

### 8.2 `POST /sign-in/email`

İstek: `{ email, password, callbackURL?, rememberMe? }`.

- **200:** `{ redirect: boolean, token: string, url?: string, user: AuthUser }` ve session `Set-Cookie`.
- 401 `{ code: "INVALID_EMAIL_OR_PASSWORD" }`; doğrulanmamış hesapta 403 `{ code: "EMAIL_NOT_VERIFIED" }` ve session açılmaz.
- `sendOnSignIn` tanımlı değildir; başarısız doğrulama girişi kendiliğinden yeni e-posta göndermez.
- `rememberMe` alanının bırakılması veya `true` olması varsayılan kalıcı oturumu; `false` olması tarayıcı oturumu + 24 saatlik DB oturumunu seçer. Ayrıntı 8.10'dadır.
- DB: başarıda `auth_sessions` insert.

### 8.3 `POST /send-verification-email`

İstek: `{ email, callbackURL? }`.

- **200:** `{ status: true }`. Oturumsuz çağrıda bilinmeyen veya zaten doğrulanmış adres de generic 200 alır.
- Oturumlu çağrıda farklı e-posta veya zaten doğrulanmış adres 400.
- 429 limit; public origin'de gönderici yoksa 503.
- DB: loopback `local_mail` upsert ve public limit yazmaları. Doğrulama token'ı imzalı JWT'dir; bu akış `auth_verifications` satırı gerektirmez.

### 8.4 `GET /verify-email?token=<jwt>&callbackURL=<optional>`

- Callback varsa **302** `Location: callbackURL`; callback yoksa **200** `{ status: true, user: null }`.
- Geçersiz/süresi dolmuş token callback ile 302 `error=<code>`; callback yoksa 401 sağlayıcı hatası.
- DB: kullanıcıyı `emailVerified=true` yapar; zaten doğrulanmış kullanıcıda yazma gerekmez.
- `autoSignInAfterVerification=false`: session ve cookie oluşturmaz.

### 8.5 `POST /request-password-reset`

İstek: `{ email, redirectTo? }`.

- **200:** `{ status: true, message: string }`; bilinmeyen adres de aynı başarı biçimini alır.
- 429 limit; public origin'de gönderici yoksa 503.
- DB: mevcut kullanıcı için tek kullanımlık `auth_verifications` kaydı ve loopback `local_mail`; bilinmeyen kullanıcıda reset kaydı/e-posta yok.

### 8.6 `GET /reset-password/:token?callbackURL=<url>`

- **302:** geçerli token callback URL'ye `?token=<token>`; geçersiz/süresi dolmuş token `?error=INVALID_TOKEN` ile gider.
- JSON başarı gövdesi yoktur. DB: verification kaydını okur; token bu adımda tüketilmez.

### 8.7 `POST /reset-password`

İstek: `{ token, newPassword }`.

- **200:** `{ status: true }`.
- 400: eksik/geçersiz/süresi dolmuş token veya parola politikası.
- DB: transaction içinde verification tüketilir, kullanıcının bütün `auth_sessions` kayıtları silinir ve credential parola hash'i güncellenir. Eski cookie artık oturum açmaz.

### 8.8 `POST /sign-out`

- **200:** `{ success: true }`; sosyal sağlayıcı logout URL'si olmadığından `url/redirect` alanları gerekmez.
- Oturum olsun veya olmasın session cookie'yi expire eder.
- DB: mevcut `auth_sessions` satırını siler.

### 8.9 `GET /get-session` ve uygulama içi `auth.api.getSession`

- **200:** oturum yoksa JSON `null`; varsa `{ session, user }`.
- Session alanları: `id`, `token`, `userId`, `expiresAt`, `createdAt`, `updatedAt`, `ipAddress`, `userAgent`; user `AuthUser` alanlarını taşır.
- Süresi geçmiş session silinir ve cookie temizlenir.
- `expiresIn=3600`, `updateAge=3600`; yenileme eşiği normal yaşam penceresinin sonuna denk gelir. Sağlayıcı eşikte `expiresAt/updatedAt` update ve yeni cookie üretebilir; öncesinde periyodik sliding renewal beklenmez. `disableRefresh` yenilemeyi engeller.
- Geçerli `dont_remember` çerezi varsa sağlayıcı session yenileme dalına girmez; mevcut DB kaydını ve kullanıcıyı döndürür.
- `cookieCache.enabled=false`; yetkilendirme DB session'ına dayanır.

### 8.10 Auth çerezleri, `rememberMe` ve e-posta limiti

Ortak nitelikler: session cookie HTTP'de `avlu.session_token`, HTTPS'de `__Secure-avlu.session_token`; `Path=/`, `HttpOnly`, `SameSite=Lax`, HTTPS'de `Secure` ve Domain yok. Cookie değeri imzalı/opaque'tır; ham session token ile değer eşitliği varsayılmaz.

**Varsayılan giriş (`rememberMe` yok veya `true`):**

- `auth_sessions.expiresAt - createdAt` yaklaşık **1 saat** (`session.expiresIn=3600`).
- Session cookie kalıcıdır ve `Max-Age=3600` taşır.
- `dont_remember` çerezi üretilmez.

**`rememberMe=false`:**

- Sağlayıcının `createSession` dalı DB oturumunu yaklaşık **24 saat** (`86400` saniye) olarak yazar; bu, yapılandırmadaki 1 saatlik varsayılandan bilinçli olarak farklıdır.
- Session cookie `Max-Age` veya `Expires` taşımaz; tarayıcı oturumu kapanınca cookie kaybolur, ancak DB kaydı 24 saate kadar sürebilir.
- Ek imzalı `avlu.dont_remember` çerezi üretilir; HTTPS'de adı `__Secure-avlu.dont_remember`. Ortak `Path=/`, `HttpOnly`, `SameSite=Lax` ve HTTPS `Secure` niteliklerini taşır; `Max-Age`/`Expires` yoktur.
- Bu ek cookie sonraki session okumalarında yenilemeyi atlatır.

Kanıt: kurulu `better-auth@1.7.14` içindeki `dist/api/routes/sign-in.mjs`, `dist/cookies/index.mjs` ve `dist/db/internal-adapter.mjs`; odaklı `tests/auth-remember-me.test.mjs` iki modun cookie kümelerini ve DB sürelerini çalıştırarak doğrular.

- Public origin'de sign-up, send-verification ve request-reset için IP başına 10/saat ve adres başına 60 saniyede bir, rolling saatte 5 gönderim sınırı vardır.
- Adres limiti **429** `{ code: "EMAIL_RATE_LIMITED", message: "Too many emails", retryAfter: number }` ve `X-Retry-After: <seconds>` döner. Loopback testte adres/IP e-posta limitleri kapalıdır.

## 9. GET isteklerindeki olası yazmalar

### Legacy backfill

`backfillLegacy` ilk çağrıda `legacy-avlu-v1` işareti yoksa transaction içinde `org-avlu`, `avlu-moda`, branding, eski admin üyelikleri ve `data_migrations` kaydı oluşturur. Sonraki çağrılar yazmaz.

- Doğrudan tetikler: `GET /api/context`, geçerli kayda ulaşan `GET /api/feedback`.
- Kimlikli uygulama GET'leri: admin feedback/QR, platform organizations ve team; `signedUser` oturum doğrulandıktan sonra backfill yapar.
- Anonim `GET /api/admin/feedback` 401'de backfill yapmaz; `GET /api/context?qr=invalid` doğrulama hatasından önce backfill yapar.

### İlk platform yöneticisi bootstrap'i

Doğrulanmış kullanıcının e-postası `ADMIN_EMAIL` ile eşleşirse ve `platform_admins` boşsa ilk admin eklenir. Bu insert gerçekleşirse `org-avlu` owner üyeliği de eklenir. Kimlikli admin/platform/team/invitation yazma ve okuma yollarında oluşabilir; anonim istekte oluşmaz.

### Oturum okuma sırasında yazma

Better Auth session okuma, süresi geçmiş session'ı silebilir; yenileme eşiğinde `auth_sessions.expiresAt/updatedAt` güncelleyebilir. Bu nedenle kimlikli GET'ler mutlak salt-okunur kabul edilmez.

### Diğer çalışma zamanı yazmaları

- İlk yerel DB bağlantısında eksik migration tabloları oluşturulur; bu route iş mantığından ayrı çalışma zamanı etkisidir.
- `local_mail` migration şemasında yoktur; loopback e-posta gönderimi sırasında `CREATE TABLE IF NOT EXISTS` ile oluşur. Auth GET callback'leri bu tabloyu oluşturmaz.
- Logo GET yalnız okur; başarı yanıtındaki public cache diğer uygulama JSON'larındaki `no-store` kuralının bilinçli istisnasıdır.

## 10. Rastgele alan ve zaman karşılaştırma kuralları

Rust karşılaştırmasında ham snapshot eşitliği yerine aşağıdaki ilişkiler kullanılmalı:

- `randomToken()` varsayılanı 16 bayt: kullanıcı/şube/bildirim/davet/event/QR için 32 küçük hex. Token fonksiyonu 32 baytla çağrılan feedback/davet token'ları 64 küçük hex.
- Better Auth kullanıcı/session/verification ID ve token'ları opaque'tır; hex uzunluğu varsayma. Boş olmama, tekillik, doğru foreign key ve ilgili kullanıcıya ait olma doğrulanır.
- Ham token asla DB'ye yazılmaz: feedback/davet için `SHA-256(token)` 64 küçük hex. Ham feedback token yanıtta dönmez; davet token'ı yalnız oluşturma yanıtında bir kez döner.
- Uygulama zamanları epoch ms number: `createdAt <= updatedAt`; yeni kayıtlar testin başlangıç/bitiş aralığında; davet `expiresAt` yaklaşık `now + 7 gün`; varsayılan oturum expiry yaklaşık `now + 3600 saniye`, `rememberMe=false` oturumu yaklaşık `now + 86400 saniye`.
- Auth JSON tarihleri ISO-8601 string olabilir; epoch ms DB değeriyle aynı anı temsil ettiği toleransla karşılaştırılır. Tam `Date.now()` değeri beklenmez.
- `customerPath` `/q/<32hex>` biçimindedir ve ilk QR ile ilişkilidir. Logo `v` değeri branding `updated_at` ile eşleşir.
- Sıralama sözleşmeleri: feedback `createdAt DESC`; QR `tableNumber ASC`; organizations `created_at DESC`; branches `created_at,id`; team members `created_at ASC`; invites `created_at DESC`.
- Cookie/JWT/imza değerleri redakte edilir; yalnız ad, nitelik, varlık ve geçerlilik akışı karşılaştırılır. ETag biçimi ve içerik değişiminde farklılaşma karşılaştırılır.
- Parola hash'i rastgele salt içerir; ham hash snapshot'ı yerine NFKC parola ve mevcut scrypt parametreleriyle doğrulama yapılır (`N=16384`, `r=16`, `p=1`, `dkLen=64`, `hexSalt:hexKey`).
- Test raporlarına parola, ham token, session cookie, secret, SMTP/Turso kimliği veya doğrulama/reset URL'sinin tamamı yazılmaz.

## 11. İzole çalıştırıcı ve doğrulama

### Kullanım

Proje kökünde:

```sh
node tests/isolated.mjs
```

Çalıştırıcı:

1. OS geçici dizininde benzersiz kök, boş SQLite, uploads ve tarayıcı çıktı dizini oluşturur.
2. Boş loopback portunda Next dev sunucusunu başlatır.
3. Sunucu ve bütün test süreçlerine aynı `AVLU_DB_PATH`, `AVLU_UPLOADS_PATH`, `TEST_ORIGIN` ve test-only auth ayarlarını verir.
4. Turso, Vercel public-origin fallback'i, SMTP ve `AVLU_BACKUP_DIR` değişkenlerini process env içinde boşaltır; `.env.local` dosyasını değiştirmez.
5. Birim, iki API ve tarayıcı testlerini sırayla çalıştırır; sunucuyu durdurup geçici DB/uploads/ekran görüntülerini temizler.
6. Node 22–25'te mevcut transform bayrağını, Node 26+'da kurulu TypeScript paketiyle yalnız-test loader hook'unu kullanır. Üretim sunucusu bu hook'u kullanmaz.

`tests/backup-isolation.test.mjs` dotenv yüklemesinden sonra `AVLU_BACKUP_DIR` değerinin hâlâ boş olduğunu ve instrumentation register sonrası sentinel dizinin yalnız değişmemiş `sentinel.txt` dosyasını içerdiğini doğrular. Gerçek yedek dizini test hedefi yapılmaz ve ona yazılmaz.

Ardışık iki tam çalıştırma da aynı sonucu verdi (Node `v26.5.0`, Windows, Next dev, Chromium/Edge):

| Kontrol | Çalıştırılan test | Sonuç |
|---|---|---|
| Birim | 13 dosya, `node --test` | 34/34 geçti, 0 atlandı |
| API temel | `tests/api-flow.mjs` | PASS |
| API tenancy | `tests/tenancy-api.mjs` | PASS |
| Tarayıcı | `tests/auth-ui.mjs` | 6 PASS grubu; uncaught page error yok |

Tarayıcı kapsamı mobil taşma ve klavye sırası, tekrarlı query parametreleri, kayıt/doğrulama/yeniden gönderme/giriş, davet, çıkış, parola sıfırlama, güvenli dönüş, müşteri erişim bağlantılarının bulunmaması, 409 kurtarma ve token yarışıdır. Ekran görüntüleri ve `report.json` geçici dizinde üretilip doğrulandı; çalıştırıcı sonunda silindi.

### Başlangıçta görülen engeller ve çözümleri

- Windows `npm.cmd` spawn ilk denemede `EINVAL` verdi; çalıştırıcı testleri doğrudan mevcut Node executable ile başlatacak şekilde düzeltildi.
- `npm test` içindeki `--experimental-transform-types` Node 26'da kaldırılmıştır. Paket betiği değiştirilmedi; çalıştırıcı sürüme göre komut üretir.
- Node 26 strip-only modu `AppError` parametre özelliğini dönüştüremedi. Kurulu TypeScript derleyicisini kullanan test loader'ı eklendi; ürün kodu değiştirilmedi.
- Temiz DB, auth test yardımcısının `org-avlu` backfill'inden önce membership insert ettiğini gösterdi. Yardımcı artık mevcut `GET /api/context?qr=invalid` davranışıyla backfill'i başlatır ve 404 bekler.

### Çalıştırılmayan veya bilinçli olarak kapsam dışı kalan kontroller

- `npm run check`, build, lint ve ayrı typecheck bu Faz 0 test isteğinin parçası olarak çalıştırılmadı. Build script'i önce `db:migrate` çalıştırır; bu teslim migration/yayın doğrulaması iddiası taşımaz.
- Turso ve gerçek SMTP bilinçli olarak kapalıydı; uzak bağlantı, gerçek e-posta teslimi, production migration, deploy ve canlı ortam doğrulaması yapılmadı.
- `notify.test.mjs` içindeki `smtp down` logu kasıtlı hata enjeksiyonudur; test geçti ve gerçek SMTP çağrısı değildir.
- Rust implementasyonu ve Node–Rust differential koşusu sonraki faza bırakıldı.

## 12. Faz 0 kabul sınırı

Temiz yerel SQLite/uploads ile aynı komutun yeniden çalıştırılabilmesi, mevcut testlerin geçmesi ve bu sözleşmenin kayda geçirilmesi Faz 0 kabulünü oluşturur. Mimari, barındırma ve oturum geçişi hâlâ açık kararlardır; bu belge bir Rust tasarımı veya geçiş onayı değildir.
