---
type: questions
updated: 2026-10-28
tags: [avlu, karar, risk]
---
# Açık sorular ve riskler

Üst: [[00 - Proje Beyni]]

## Kullanıcıyla netleştirilecekler

| Soru | Neden önemli? |
| --- | --- |
| Kalıcı ürün adı ve hedef ilk kafe grubu ne? | Ürün anlatımı, alan adı ve ilk kapsam |
| Avlu için Gmail hesabı ve uygulama şifresi hazır mı? | Canlıya çıkışın tek engeli e-posta gönderimi |
| Alan adı ne zaman alınacak? | Profesyonel gönderici (Resend/Brevo) ve Render'a özel adres |
| Abonelik durumu nasıl yönetilecek (deneme/aktif/askıda, ödeme yöntemi)? | Ödemeyen kafeyi askıya alamıyoruz |
| Kapalı panelde anlık uyarı hangi kanaldan olacak (PWA push, e-posta, Telegram)? | "Anlık" ürün vaadinin özü |
| Bildirimleri şubede kim takip edecek? | Ürünün gerçek faydası |

Kapanan sorular (2026-10-28): depo `r-alei/avlu`; altyapı Render + SQLite; işletme girişi kendi e-posta/parola sistemimiz; kafeler davetle katılır. Bkz. [[18 - Is Modeli ve Altyapi Kararlari]].

Bu soruları tek seferde uzun bir form olarak kullanıcıya yüklemek yerine, mevcut hesap ve kod incelemesiyle çözülemeyen en önemli kararları sırayla sor.

## Takip edilecek sınırlar

- İsimsiz mesaj, masa veya içerikten tanınmayı engellemez.
- Sabit QR fiziksel olarak kafede bulunulduğunu kanıtlamaz.
- Kapalı panel mevcut yenileme mekanizmasıyla uyarı vermez.
- Platform yöneticisi hesabında iki adımlı doğrulama yok.
- Render diskli serviste her deploy birkaç saniye kesinti yaratır; tek sunucu ile ölçeklenir.
- Yedekler aynı Render diskinde duruyor; disk dışı (off-site) yedek henüz yok.
- Testler geliştirme veritabanına yazıyor; sahipsiz `platform_admins` kayıtları birikiyor.
- Otomatik veri saklama/silme politikası yok.
- Eski logo nesneleri otomatik temizlenmiyor.
- Birincil renk için beyaz yazı kontrastı kodda denetlenir; bütün gerçek ekranlar görsel kabul testinden henüz geçmedi.

Her risk otomatik olarak yeni özellik yapılacağı anlamına gelmez. Önce [[10 - Yol Haritasi]] içindeki ilgili aşamada karar ver.
