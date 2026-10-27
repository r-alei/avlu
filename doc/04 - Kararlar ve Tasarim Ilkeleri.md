---
type: decisions
updated: 2026-10-26
tags: [avlu, karar]
---
# Kararlar ve tasarım ilkeleri

Üst: [[00 - Proje Beyni]]

## Kullanıcının açık tercihleri

| Karar | Uygulama karşılığı |
| --- | --- |
| Kendi ürününü geliştirmek istiyor | Hazır site teslimi yerine kullanıcıya ait proje/depo/hesaplar hedeflenir |
| Metin az olsun | Kısa başlıklar; tekrar eden pazarlama açıklamaları kaldırılır |
| Müşteri ekranında işletme girişi olmasın | Yönetim ayrı adreslerde kalır |
| Renkler tok ve dolgun olsun | Mürdüm zemin, sıcak krem kart, vişne vurgu korunur |
| Proje beyni Obsidian'da olsun | `doc` bu projenin bağlantılı bilgi merkezidir |
| İşler commit'lenerek ilerlesin | Doğrulanmış, anlamlı küçük adımlar ayrı commit'lerde tutulur; gizli dosyalar eklenmez |
| Hesaplar mimariden sonra sağlanacak | Alan adı ve barındırma edinimi yerel geliştirmeyi bekletmez; sağlayıcı onayı varsayılmaz |
| Banka düzeyinde süreç veya aşırı mimari istemiyor | Temel güvenlik ve işletme yalıtımı korunur; hayali ölçek/sağlayıcılar için ek katman yapılmaz |

## Ürün ilkeleri

- Müşteri için isim, telefon veya üyelik engeli oluşturma.
- Masa paylaşımını açık bir tercih olarak tut.
- “İsimsiz” olmanın, mesaj/masa ayrıntılarından tanınmayı engellemediğini kısa biçimde anlat.
- Arayüzde teknik ayrıntı gösterme; karar için gerekli bilgiyi göster.
- İşletmeler arasında veri yalıtımı uygula.
- Mevcut QR ve takip bağlantılarını geçişte koru veya açıkça uyumlu bir yönlendirme planla.

## Prototip tercihleri; kalıcı karar değildir

Sites yayını, ChatGPT ile işletme girişi, Vinext/Workers/D1/R2 ve Avlu adı mevcut uygulamanın seçimleridir. Kullanıcının nihai ürün altyapısı olarak onaylanmış sayılmazlar.

Şube başına aylık abonelik bir ticari hipotezdir. Fiyat ve paketler kararlaştırılmadı.

## Değişiklik kaydı

2026-10-27: Kullanıcı, doğru mimari ile pratik geliştirme arasında denge istedi. İlk sürümde tek uygulama/veritabanı, tek giriş yöntemi ve auth sisteminin kullanıcı ID'si yeterlidir. Ayrı sağlayıcı eşleme katmanı ancak gerçek veri taşıma veya çoklu giriş ihtiyacı doğarsa yapılır. Sonraki öncelik yeni deneyler değil çalışan akışı arayüzle ürünleştirmektir.

2026-10-26: Kullanıcı “bir site yaptırmak” ile “kendi projesini geliştirip siteleştirmek” arasındaki farkı açıkça belirtti. Bundan sonraki teknik yön [[11 - Urun Sahipligi ve Gecis]] üzerinden değerlendirilir. Eski yayınları sürdürme varsayımıyla hareket edilmez.
