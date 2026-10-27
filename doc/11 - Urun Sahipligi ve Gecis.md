---
type: decision
status: current
updated: 2026-10-28
tags: [avlu, sahiplik, karar]
---
# Ürün sahipliği ve geçiş

Üst: [[00 - Proje Beyni]]

## Kullanıcının düzeltmesi

> “Senin bana bir site yapmanı istemiyorum; ben kendi projemi yapmak ve siteleştirmek istiyorum.”

Bu yön, önceki “Sites prototipini geliştirmeye devam et” varsayımının önüne geçer. Var olan kod değerlidir; yayın platformu nihai ürün kararı değildir.

## Kendi ürünü olması neyi gerektirir?

| Başlık | Hedef | Şimdiki bilgi |
| --- | --- | --- |
| Kaynak kod | Kullanıcının kontrol ettiği depo ve geçmiş | `r-alei/avlu` özel deposuna ilk aktarım doğrulandı; kod ve geçmiş korundu |
| Alan adı | Kullanıcının yönettiği ürün adresi | Seçilmedi; satışa başlarken alınacak (e-posta göndericisi için de gerekli) |
| Barındırma | Kullanıcı hesabında izlenebilir kurulum | Render kararlaştırıldı (`render.yaml`); hesap kullanıcıda açılacak |
| Veritabanı/dosyalar | Sahibi, yedeği ve dışa aktarma yolu belli veri | SQLite `data/avlu.sqlite` (canlıda `/var/data`), günlük `VACUUM INTO` yedeği |
| Kimlik/giriş | İşletmelere uygun bağımsız hesap akışı | Better Auth e-posta/parola; canlı için SMTP gönderici bekleniyor |
| E-posta gönderimi | Doğrulama ve parola sıfırlama e-postaları | Gönderici yok; önce Gmail uygulama şifresi, sonra alan adı + Resend/Brevo |
| İşletme verileri | Üyelikle ayrılmış erişim | Uygulamada mevcut; hedef ortamda yeniden test edilmeli |
| Ödeme | Kullanıcıya ait ticari hesap ve akış | Uygulanmadı |

2026-10-27: Kullanıcı alan adı ve hizmet hesaplarını mimari/proje oturduktan sonra sağlayacak. Şimdiki çalışma yerel temel ve [[15 - Hedef Mimari ve Ilk Surum]] önerisidir. Hesap/alan adı soruları yerel ilerlemeyi tekrar tekrar bloke etmez.

2026-10-28: Altyapı kararları alındı ve [[18 - Is Modeli ve Altyapi Kararlari]] notuna yazıldı (satışla açılan abonelik, Render + SQLite, SMTP e-posta).

## Teknik karar kapıları

1. Kullanıcının mevcut hesap ve tercihlerini öğren; bilinmeyen hesapları var sayma.
2. Mevcut Workers/D1/R2 yapısının kullanıcı hesabında tutulması ile başka altyapıya taşınmasını karşılaştır. Karar alınmadan yeniden yazma.
3. ChatGPT/Sites kimlik bağımlılığını hedef işletme girişiyle eşle. Kullanıcı kimliklerini sessizce değiştirip üyelikleri koparma.
4. Kaynak deponun Sites iş akışıyla ilişkisini incele. Yeni remote ekleme, taşıma veya push işleminden önce hedef deponun kullanıcıya ait olduğunu netleştir.
5. Eski veri, QR ve takip bağlantılarının ne kadar korunacağını kararlaştır. Üretim verisini silme veya yayını kapatma işi bu nottan otomatik yetki almaz.

## Bu aşamada yapılmayacaklar

Yeni Sites projesi açmak, mevcut özel yayını kendiliğinden herkese açmak, ücretli hizmet seçmek veya çalışan prototipi sebepsiz yeniden yazmak.

Sonraki sohbetin ilk çıktısı, bu kararları görünür kılan kısa bir ürün/altyapı kararı olmalı. Ardından [[10 - Yol Haritasi]] B aşamasına geçilir.
