---
type: architecture
updated: 2026-10-26
tags: [avlu, mimari, erisim]
---
# Veri modeli ve erişim

Üst: [[00 - Proje Beyni]] · Kaynak: `db/schema.ts`

| Tablo | Görevi |
| --- | --- |
| organizations | İşletme adı, adres kimliği |
| branches | İşletmenin şubesi ve masa sayısı |
| branding | Tema renkleri, logo nesnesi bilgisi |
| memberships | Kullanıcı + işletme + kapsam + rol |
| invitations | Davet özeti, hedef e-posta, rol, süre ve kullanım |
| platform_admins | Platform yöneticisi kimlikleri |
| qr_links | Rastgele kod → şube ve masa |
| feedback | Mesaj, kategori, seçilirse masa, durum ve takip özeti |
| feedback_events | Durum/yanıt geçmişi ve müdahale eden kişi |
| rate_limits | Kısa ömürlü gönderim sınırı sayaçları |
| data_migrations | Veri eşleme adımının tamamlanma kaydı |
| admin_members | Eski pilot tablosu; yeni yetkilendirmede kullanılmaz |
| auth_users | Doğrulanmış e-posta ve kullanıcı kimliği (`0002` migration'ı) |
| auth_sessions | İmzalı oturum kayıtları ve son kullanma süreleri |
| auth_accounts | Parola özeti ve kimlik doğrulama hesabı (`auth_users` cascade) |
| auth_verifications | E-posta doğrulama ve parola sıfırlama tek kullanımlık anahtarları |
```mermaid
flowchart TD
  O[organizations] --> B[branches]
  O --> BR[branding]
  O --> M[memberships]
  O --> I[invitations]
  B --> Q[qr_links]
  B --> F[feedback]
  F --> E[feedback_events]
```

Bu şema kavramsal ilişkilerdir; her ok veritabanında fiziksel foreign key olduğu anlamına gelmez. Örneğin eski `cafe_id` alanları uygulamada şube kimliği olarak korunur.

## Verinin yeri

Yerel veritabanı `data/avlu.sqlite`, logolar `data/uploads/` altındadır (`AVLU_DB_PATH`, `AVLU_UPLOADS_PATH` ile değiştirilir). `data/` git'e girmez. 2026-10-28 öncesi `.wrangler/state/...` veritabanının birebir kopyası `data/yedek/avlu-2026-10-28-oncesi.sqlite` dosyasındadır. Kayıtları incelemek için platform paneli (kafeler) veya bir SQLite görüntüleyici (ör. DB Browser for SQLite) kullanılır. Canlıda (Render) veri `/var/data` diskindedir; `AVLU_BACKUP_DIR=/var/data/backups` ile her gün tutarlı bir kopya alınır, son 14 kopya tutulur.

## Kritik kurallar

- `memberships.scope='*'` işletme sahibinin tüm şubelerini kapsar; diğer değerler şube kimliğidir.
- Yönetim API'leri istemcinin verdiği şube kimliğini üyelikle doğrular.
- Platform yöneticiliği otomatik mesaj erişimi vermez.
- Takip anahtarı URL fragment'inde, API isteğinde başlıkta taşınır; veritabanı SHA-256 özetini tutar.
- Davet anahtarı da yalnızca özet olarak saklanır. Kabulde e-posta, süre, iptal ve önceki kullanım denetlenir.
- Aynı gönderim anahtarı ikinci mesaj oluşturmamalıdır (`persistSubmission` yarış koşulu kontrolü).
- Bildirim göndermek için şubeye ait geçerli 32 haneli `qr_links.code` zorunludur; masa numarası yalnızca müşteri açıkça seçerse kaydedilir.
- Üyeliği kaldırılan yöneticinin artık yetkili olmadığı kapsamdaki kullanılmamış davetleri atomik olarak iptal edilir.

## Eski veriler ve şema geçmişi

`avlu-moda` şube, `org-avlu` işletme kimliğidir. `0000_happy_butterfly.sql`, `0001_windy_wallop.sql` ve `0002_omniscient_blue_marvel.sql` sıralı migration geçmişidir (`app/lib/runtime.ts` ilk açılışta eksik tabloları otomatik kurar). Ayrı backfill, eski Avlu kayıtlarını eşler; tamamlanma kaydı sonrasında kaldırılan üyeliği yeniden oluşturmaz.

İlgili: [[09 - Gelistirme ve Dogrulama]] · [[11 - Urun Sahipligi ve Gecis]]
