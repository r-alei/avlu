# 002 — Gerçek oturum ve doğrulanmış e-postayla davet kabulü

Yerel, atılabilir teknik deney. Better Auth **1.7.14** aday olarak denenir; kalıcı teknoloji veya giriş deneyimi kararı değildir. Ana uygulamanın varsayılan Sites girişi ve üretim verileri değiştirilmez.

## Soru ve yaklaşım

**Given:** Mevcut Avlu uygulaması, ayrı D1 veritabanı ve yeni test hesapları.
**When:** Gerçek bir kimlik kütüphanesiyle kayıt, e-posta doğrulaması ve imzalı oturum oluşturulur.
**Then:** Mevcut kafe kurma/davet/üyelik/bildirim API'leri doğru kullanıcıyla çalışır; doğrulanmamış, başka kafeye ait, değiştirilmiş veya geçersiz oturumlar reddedilir.

Adaylar: Mevcut yığında hesap gerektirmeden yerel sınanabilen Better Auth ve daha sonra kullanıcı hesabı gerektirecek harici kimlik hizmetleri. Bu deney yalnızca ilk adayı sınar; sağlayıcılar hakkında karşılaştırmalı üstünlük veya fiyat sonucu çıkarmaz. Parola ve imzalama protokolü sıfırdan yazılmaz.

## Yapı

- `auth.ts`: Better Auth yapılandırması; `auth_users`, `auth_sessions`, `auth_accounts`, `auth_verifications` tabloları.
- `provider-auth.ts`: Kütüphanenin doğruladığı oturumdan genel uygulama kullanıcısını üretir; `emailVerified !== true` ise erişim yoktur.
- `auth-replacement.mjs`: Yalnızca bu build'de `app/lib/auth` yüzeyini değiştirir. İşletme/şube/davet kodunun kaynağı değiştirilmez.
- `worker.ts`: Yalnızca `http://127.0.0.1:5175` ve doğru deney işaretçisiyle çalışır; istemcinin Sites kimlik başlıklarını temizler. `/api/auth/*` kütüphane handler'ına, diğer yollar mevcut uygulamaya gider.
- `setup.mjs`: Yalnızca ayrı yerel D1'e mevcut uygulama SQL'lerini ve kütüphanenin programatik auth şemasını uygular; tamamlanan kurulumu tekrar çalıştırabilir.
- `spike_mail`: Doğrulama URL'lerini yalnızca yerel test aracına veren özel veritabanı kutusu. HTTP üzerinden okunamaz; gerçek e-posta gönderilmez.
- `prepared-request.ts`: Gövdeyi en fazla 256 KB belleğe alır, sonra iletir. Uygulamanın 8 KB JSON / 256 KB logo sınırları ayrıca korunur.

Veri/ana build çıktıları `.runtime` altında, bağımlılıklar bu klasörün `node_modules` dizinindedir; Git'e eklenmez. DB kimliği `22222222-2222-4222-8222-222222222222` yalnızca sahte yerel kaynak kimliğidir. `sql-tools.wrangler.json` aynı DB/state üzerinde ayrı araç adı kullanır; remote komutu yoktur. Başka deneyin `.runtime` veya ana `.wrangler/state` dizini kullanılmaz.

## Çalıştırma — proje kökünden

Projenin normal bağımlılıkları önceden kurulmuş olmalıdır. Yeni aday bağımlılığı ana `package.json` bağımlılıklarına eklenmedi:

```sh
npm ci --prefix spikes/002-session-auth --no-audit --no-fund
npm run auth-spike:setup
npm run auth-spike:typecheck
npm run auth-spike:build
```

Bir terminalde:

```sh
npm run auth-spike:serve
```

Başka terminalde:

```sh
npm run auth-spike:smoke
```

Smoke testi her çalıştırmada yeni sahte hesaplar, kafeler ve mesajlar bırakır; yalnızca deney DB'sini değiştirir. Yazmadan önce sabit adresteki `/__spike/runtime` işaretçisini doğrular. Rastgele bir `TEST_ORIGIN` verilerek farklı sunucu seçilemez. Parolalar, çerezler, takip/davet anahtarları ve doğrulama URL'leri stdout'a yazılmaz. Yerel test rolleri SQL fixture'ıyla verilir; eski bir Sites hesabı eşlenmez veya yükseltilmez.

Ana kontrol `npm run check`, 19 birim testi ve normal build'i kapsar; bu deneyin kütüphane tip kontrolü ve build'i ayrı komutlardadır. Böylece ana kurulum, deneyin özel bağımlılıklarını kurmayı zorunlu kılmaz. Generated `.runtime` dosyaları ESLint kapsamından çıkarılmıştır.

Sunucuyu Ctrl+C ile kapatın; Windows arka planında çocuk süreçler kalmadığını port kontrolüyle doğrulayın. Normal/spike build'lerini ortak Vinext metadata'sı nedeniyle eşzamanlı çalıştırmayın.

## Güvenlik sınırları — üretime taşınmaz

- Doğrulama durumu gerçek kütüphane mantığıyla değişir ama doğrulama mesajı **gerçek e-posta adresine teslim edilmez**. Sahte `.test` hesapları kullanılır.
- Oturum anahtarı Worker içinde ilk kullanımda rastgele üretilir; kaynak kodda veya Git'te sabit anahtar yoktur. Worker yeniden başlayınca mevcut çerezler/doğrulama bağlantıları geçersiz olur. Üretim için yönetilen ve kalıcı gizli anahtar gerekir.
- Test HTTP kullandığı için cookie `Secure` bayrağı kapalıdır; `HttpOnly` ve `SameSite=Lax` doğrulanır. Üretim HTTPS/cookie yapılandırması yapılmış sayılmaz.
- Genel kullanıcı kimliği bu deneyde yeni sağlayıcının ID'sidir. Kalıcı iç kullanıcı/eşleme şeması ve eski üyeliklerin taşınması henüz yoktur; mevcut müşteri/işletme verileri kopyalanmaz.
- Sonraki ürün adımında ortak giriş/kayıt/doğrulama/çıkış ekranları eklendi. Bu profil `AVLU_AUTH_MODE=session` ile bunları seçer; normal Sites build'inin girişini değiştirmez. `npm run test:auth-ui` kurulu Edge ile mobil boyut/klavye ve davetten panele akışını doğrular; gerçek telefon veya bütün tarayıcıların kabul testi değildir. Ayrıntı: `doc/09 - Gelistirme ve Dogrulama.md`. Güncel ana kontrol 21 testtir.
- Parola sıfırlama, hesap kurtarma, gerçek mail sağlayıcısı, kayıt/davet ürün politikası, HTTPS, üretim saklama/yedek/izleme ve kalıcı kaynak kurulumları bu deney dışında.

## Verdict: VALIDATED — yalnızca yerel entegrasyon sorusu için

### What worked

- Kayıt, doğrulama öncesi giriş reddi, özel test kutusuna doğrulama bağlantısı yazımı ve bağlantıyla doğrulama gerçekten çalıştı.
- Gerçek parola girişi ve imzalı oturumla mevcut kafe kurma, davet kabulü, QR, üyelik ve bildirim API'leri çalıştı.
- Yanlış hesap, kullanılmış davet, şube/işletme dışı erişim ve sadece platform rolüyle mesaj okuma reddedildi.
- Anonim müşteri mesajı → oturumlu işletme yanıtı → özel takip sonucu doğrulandı.
- Yanlış parola, değiştirilmiş cookie, sahte Sites başlıkları/eski cookie, yabancı origin, doğrulaması geri alınmış kullanıcı, süresi dolmuş oturum ve çıkış sonrası cookie tekrarı reddedildi.
- 19 birim testi, ana/deney TypeScript kontrolleri, normal/deney build'leri ve hedefli lint geçti. Adayın yerel bağımlılık ağacı için `npm audit --omit=dev` sıfır bildirilmiş açık döndürdü; bu tam güvenlik denetimi değildir.

### Surprises

- Okunmamış gövdeyle erken 401 dönüşünden sonraki yazma isteği Wrangler proxy'sinde tekrarlanabilir 503 aldı. İsteği yeniden denemek veya negatif testi atlamak yerine, sınırlı gövde okuma sınırı eklendi; orijinal test sırası geri konarak geçti.
- Başta SQL aracı ad çakışması düşünüldü; ayrı araç adı hatayı çözmedi. Ayrım araç yalıtımı olarak tutuldu, kök neden çözümü gibi sunulmaz.
- Deney bağımlılıkları ana uygulamanın tiplemesini zorunlu etkilemesin diye ayrı `tsconfig` ve tip kontrolü kullanıldı.

### Recommendation for the real build

Better Auth mevcut yığınla çalışır. Sonraki ürün adımında çalışan profili ana uygulamaya taşı; auth şemasını gözden geçirilmiş yeni migration'larla yönet; hesap kurtarmayı, gerçek e-posta teslimatını ve HTTPS altında kabul testini tamamla. İlk sürümde doğrudan sağlayıcı kullanıcı ID'si yeterlidir; ayrı eşleme katmanı zorunlu değildir. Eski gerçek üyelikleri taşımak ayrıca planlanır. Yerel kutuyu, ephemeral anahtarı veya yalnızca deney için yapılan build replacement'ını üretim çözümü olarak kullanma.

## Resmi dayanaklar

- https://better-auth.com/docs/concepts/database — D1 ve programatik migration API'si.
- https://better-auth.com/docs/authentication/email-password — doğrulama gerektiren e-posta/parola akışı.
- https://better-auth.com/docs/concepts/email — `sendVerificationEmail` ve doğrulama durumu.
- Kurulu 1.7.14 paketin tipleri ve `better-auth/db/migration` export'u uygulama sırasında doğrulandı; dokümandaki örnekler var olmayan import gibi kopyalanmadı.
