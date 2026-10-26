---
type: product
updated: 2026-10-26
tags: [avlu, urun, erisim]
---
# Roller ve kullanım akışları

Üst: [[00 - Proje Beyni]]

| Rol | Görev | Sınır |
| --- | --- | --- |
| Müşteri | Mesaj gönderir ve takip eder | Diğer müşterilerin mesajlarını göremez |
| İşletme sahibi | İşletmesinin şubelerini, markasını, ekiplerini yönetir | Başka işletmenin verisine erişemez |
| Şube yöneticisi | Kendi şubesinin mesajlarını, QR'larını ve personel davetlerini yönetir | Başka şubenin kapsamını devralamaz |
| Personel | Atanmış şubedeki mesajlara müdahale eder | Marka, QR ve yönetici ataması yapamaz |
| Platform yöneticisi | Kafe ve erişim oluşturur | Bu rol tek başına müşteri mesajlarını açmaz |

## Müşteri

[[S01 - Musteri Bildirimi]] → [[S02 - Bildirim Takibi]]. Masa bilgisi varsayılan kapalıdır. Takip bağlantısını elinde tutan kişi bildirimi görebilir.

## İşletme

[[S09 - Giris ve Erisim]] → [[S03 - Isletme Bildirimleri]] → yeni → ilgileniliyor → çözüldü. Yetkisine göre [[S04 - Masa QR Kodlari]] ve [[S05 - Ekip ve Ayarlar]] açılır.

## Yeni kafe

[[S06 - Platform Yonetimi]] → [[S07 - Yeni Kafe Kurulumu]] → sahip daveti → [[S08 - Davet Kabul]] → işletme paneli.

Bir kullanıcı A kafesinde sahip, B kafesinin bir şubesinde personel olabilir. Kullanıcı kimliği ile işletme kimliği aynı şey değildir.

Teknik karşılığı: [[06 - Veri Modeli ve Erisim]]
