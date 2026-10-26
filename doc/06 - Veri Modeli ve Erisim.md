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

## Kritik kurallar

- `memberships.scope='*'` işletme sahibinin tüm şubelerini kapsar; diğer değerler şube kimliğidir.
- Yönetim API'leri istemcinin verdiği şube kimliğini üyelikle doğrular.
- Platform yöneticiliği otomatik mesaj erişimi vermez.
- Takip anahtarı URL fragment'inde, API isteğinde başlıkta taşınır; veritabanı SHA-256 özetini tutar.
- Davet anahtarı da yalnızca özet olarak saklanır. Kabulde e-posta, süre, iptal ve önceki kullanım denetlenir.
- Aynı gönderim anahtarı ikinci mesaj oluşturmamalıdır.

## Eski veriler

`avlu-moda` şube, `org-avlu` işletme kimliğidir. İki mevcut SQL migration korunur. Ayrı backfill, eski Avlu kayıtlarını eşler; tamamlanma kaydı sonrasında kaldırılan üyeliği yeniden oluşturmaz.

Bağımsız kimlik sistemine geçilirse mevcut Site'ye özgü kullanıcı kimlikleri için kontrollü hesap eşleme gerekir. QR ve takip uyumluluğu da ayrıca sınanır.

İlgili: [[09 - Gelistirme ve Dogrulama]] · [[11 - Urun Sahipligi ve Gecis]]
