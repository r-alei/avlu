---
type: decision
status: current
updated: 2026-10-28
tags: [avlu, karar, mimari, altyapi]
---
# İş modeli ve altyapı kararları (2026-10-28)

Üst: [[00 - Proje Beyni]] · İlgili: [[04 - Kararlar ve Tasarim Ilkeleri]] · [[10 - Yol Haritasi]] · [[13 - Acik Sorular ve Riskler]]

Bu not, kullanıcının "kafam karıştı" sorularına verilen cevapları ve alınan kararları tek yerde toplar.

## 1. Avlu nasıl satılıyor? — Satışla açılan (sales-led) abonelik

- Kafe **kendi kendine açılmaz**. Platform yöneticisi (kullanıcı) satışı yapar, gizli panelden kafeyi kurar; sistem kafe sahibine 7 günlük tek kullanımlık davet üretir. Sahip kendi yönetici/personelini davet eder.
- `/kayit` herkese açıktır ama açılan hesap **tek başına hiçbir kafeye erişim vermez**; kafe oluşturan uç yalnızca platform yöneticisine açıktır (`requirePlatformAdmin`).
- `/kayit` kapatılmaz: davet edilen kafe sahibinin hesap açabilmesi için gereklidir.
- Self-servis kayıt (kaydol → kafeni kur → deneme → kartla öde) ödeme altyapısı gelene kadar ertelendi. Mevcut yapı buna engel değil.

```mermaid
flowchart LR
  QR[Masadaki QR] --> M[Müşteri formu] --> T[Takip]
  G[/giris/] --> R{Rol?}
  R -->|platform yöneticisi| Y[Gizli platform paneli]
  R -->|sahip/yönetici/personel| I[/isletme/]
  R -->|yok| D[Davet bekleniyor]
  Y -->|kafe kur + sahip daveti| D
```

## 2. "Üç giriş noktası" aslında tek giriş

Tek hesap sistemi ve tek giriş ekranı (`/giris`) vardır. Girişten sonra ne görüleceğini **rol** belirler. Müşteri hiç giriş yapmaz (`/q/{kod}` → `/takip`). Karışıklığın kaynağı eski tanıtım sayfasındaki "Hesap oluştur" ve "Platform yönetimi" butonlarıydı; kaldırıldı.

Açık iş: girişten sonra role göre otomatik yönlendirme yok; kullanıcı `/isletme`'ye düşer, platform yöneticisi oradaki bağlantıyla panele geçer.

## 3. Gizli admin paneli — neden ve ne kadar korur?

| Katman | Ne yapar | Güvenlik değeri |
| --- | --- | --- |
| Rol kontrolü (`platform_admins`, her istekte) | Yetkisiz kişiyi reddeder | **Asıl koruma** |
| 404 cevabı (oturumsuz ve yönetici olmayan herkese) | Panelin varlığını bile göstermez | Ek katman |
| Rastgele adres (`PLATFORM_PATH`, `app/lib/platform-path.ts`) | `/admin`, `/yonetim` gibi adresleri tarayan botlar bulamaz | Ek katman; tek başına koruma değildir |

Kullanıcının Repetion projesinde de aynı yapı var: rastgele klasör (`app/Rgd8QczRxcGe2B`) + `proxy.ts` içinde `role === "admin"` kontrolü. Avlu bununla tutarlı hale getirildi. Panel bağlantısı yalnızca yöneticiye sunucu tarafından prop olarak gönderilir; diğer kullanıcıların tarayıcı paketinde adres yoktur.

Giriş ekranlarının herkese açık olması normal ve sağlıklıdır. Canlıda asıl önemli olanlar: HTTPS, güçlü kalıcı `AUTH_SECRET`, giriş deneme sınırı (canlıda açık) ve **platform yöneticisi için iki adımlı doğrulama** (henüz yok).

## 4. Veritabanı nerede, başkaları nasıl görüyor?

Veritabanı kullanıcının telefonunda değil **sunucudadır**. Müşteri, personel ve platform yöneticisi aynı sunucuya internetten bağlanır; sunucu tek veritabanını okur/yazar. Herkes aynı veriyi görür. Bu SQLite için de Supabase için de aynıdır.

- Yerelde: `data/avlu.sqlite`, logolar `data/uploads/` (git'e girmez).
- Canlıda: Render kalıcı diski `/var/data`.
- Veriye bakmak: platform paneli veya bir SQLite görüntüleyici (DB Browser for SQLite). Canlıda dosya Render Shell / SCP ile indirilir.

"Neden gizli değil?" — Bu dosyalar yalnızca bilgisayarda/sunucudadır; internette açıkta değildir ve GitHub'a gitmez.

## 5. Barındırma kararı — Render

Asıl soru "SQLite mi Supabase mi" değil, "uygulama nerede çalışacak" sorusuydu. Vercel gibi sunucusuz ortamlarda kalıcı disk yoktur; SQLite dosyası kaybolur. Repetion'ın Supabase kullanmasının nedeni budur.

| Seçenek | Kod değişikliği | Not |
| --- | --- | --- |
| **Render + kalıcı disk + SQLite** ✅ | Yok | Seçildi. Sunucu yönetimi yok, VPS gerekmez. |
| VPS + SQLite | Yok | Kullanıcının VPS'i yok; sunucu bakımı ona kalırdı. |
| Vercel + Turso (bulut SQLite) | Küçük (`app/lib/runtime.ts`) | Yedek seçenek. |
| Vercel + Supabase (Postgres) | Büyük | SQL'de 8 `INSERT OR IGNORE` ve 5 `changes()` var; davet kabulü, son sahibin korunması, bildirim çakışması gibi atomik kurallar yeniden yazılmalı. Ücretsiz projeler kullanılmayınca duraklatılıyor (bu oturumda doğrulanmadı). |

Render kurulumu (`render.yaml`): Frankfurt, ücretli küçük sunucu (`0.5c-512mb`, aylık yaklaşık 7 $ — doğrulanmadı), `/var/data` 1 GB disk (GB başına aylık 0,25 $), `NODE_VERSION=24`.

Render sınırları ve karşılıkları:
- Ücretsiz planda disk yok, dosyalar silinir → ücretli plan şart.
- Diskli serviste deploy sırasında birkaç saniye kesinti → deploy'u sakin saatte yap.
- Tek sunucu, ölçekleme yok → onlarca kafe için sorun değil.
- Render disk kopyasından çalışan veritabanı tutarlı geri yüklenmeyebilir → uygulama kendisi günlük `VACUUM INTO` kopyası alır (`AVLU_BACKUP_DIR=/var/data/backups`, 14 gün).

Postgres'e geçiş ancak yüzlerce kafe veya kesintisiz deploy ihtiyacı doğarsa yeniden değerlendirilir.

## 6. E-posta gönderimi — kullanıcının göndericisi yok

Canlıda kayıt, e-posta doğrulama ve parola sıfırlama gerçek e-posta olmadan 503 döner; ilk admin hesabı bile açılamaz. **Canlıya çıkışın önündeki tek engel budur.**

| Seçenek | Gerekenler | Maliyet | Not |
| --- | --- | --- | --- |
| **A. Gmail + uygulama şifresi** (şimdilik önerilen) | Avlu'ya özel Gmail hesabı, iki adımlı doğrulama, 16 haneli uygulama şifresi | Ücretsiz | 10 dakikada hazır; gönderen gmail adresi, günde ~500 sınırı |
| **B. Alan adı + Resend/Brevo** (satışa başlarken) | Alan adı (~10 $/yıl) ve DNS kayıtları | Gönderici ücretsiz katman | `noreply@alanadi` adresinden gider; daha güvenilir ve profesyonel |

Limitler bu oturumda doğrulanmadı. Alan adı olmadan Resend yalnızca kendi adresine gönderir; Brevo'da gönderen Gmail olursa spam'e düşebilir.

Teknik karar: gönderim **SMTP** ile yazılacak (Repetion'daki `nodemailer` yaklaşımı). Gmail, Resend ve Brevo SMTP desteklediği için sağlayıcı değişince yalnızca `SMTP_*` ortam değişkenleri değişir. Uygulama şifresi sohbete/dokümana yazılmaz; Render panelinden girilir.

## 7. Amaca göre açık kalan boşluklar

| Hedef | Durum |
| --- | --- |
| Abonelik | Veri modelinde yok. `organizations` için `status` (deneme/aktif/askıda) + `paid_until` önerildi; askıdaki kafede QR formu "hizmet dışı" göstermeli. Ödeme önce elle (havale/fatura). |
| "Anlık" bildirim | Panel ~5 sn'de yenilenir; kapalı panel/telefon için uyarı yok. Öneri: önce PWA push veya e-posta/Telegram uyarısı. Satış vaadinin özü. |
| Role göre giriş sonrası yönlendirme | Yok. |
| Platform yöneticisi iki adımlı doğrulama | Yok. |
| Test yalıtımı | `test:api` / `test:auth-ui` geliştirme veritabanına yazıyor; silinen test kullanıcılarından sahipsiz `platform_admins` kayıtları kalıyor (zararsız ama kirli). Ayrı test veritabanı önerildi. |

## Sıradaki adımlar (sırayla)

1. Kullanıcı: Avlu için Gmail hesabı + uygulama şifresi hazırlar. Asistan: SMTP gönderimini ekler, `render.yaml`'a `SMTP_*` değişkenlerini `sync: false` olarak ekler.
2. Push → Render'da **New → Blueprint** → `ADMIN_EMAIL`, ilk deploy sonrası `AUTH_ORIGIN` girilir → `/kayit` ile admin hesabı → gizli panel.
3. Abonelik durumu alanları ve askıya alma.
4. Kapalı panel için anlık uyarı.
5. Alan adı + profesyonel gönderici.

## 8. Güncelleme (2026-10-28): Render yerine Vercel + Turso

Kullanıcı aylık ~8 $ ödemek istemedi. Ücretsiz sunucularda kalıcı disk olmadığı için veritabanı **Turso**'ya (bulut SQLite) taşındı; SQL kuralları (`INSERT OR IGNORE`, `changes()`, atomik batch) aynen çalışıyor.

| Konu | Karar |
| --- | --- |
| Uygulama | Vercel Hobby, bölge `fra1` (`vercel.json`) |
| Veritabanı | Turso (`TURSO_DATABASE_URL`, `TURSO_AUTH_TOKEN`); yerelde yine `data/avlu.sqlite` |
| Şema | `npm run build` önce `db:migrate` çalıştırır; Turso'ya eksik migration'ları uygular |
| Logolar | Diske değil veritabanındaki `files` tablosuna (`0003_stored_files.sql`); eski yerel logolar okunmaya devam eder |
| Yedek | Turso'nun kendi geri yükleme özelliği; `VACUUM INTO` yedeği yalnızca Render/disk modunda |
| Ticari sınır | Vercel Hobby ticari kullanıma kapalı. Pilot ücretsizken uygun; ilk ödeme alındığında Vercel Pro veya Render'a geçilir (kod iki yolu da destekler) |
| Uyumak | Vercel uyumaz; QR anında açılır (Render ücretsiz plan 15 dk sonra uyuyordu, bu yüzden seçilmedi) |
