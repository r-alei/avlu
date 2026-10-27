---
type: experiment
status: validated-local-only
updated: 2026-10-27
tags: [avlu, kimlik, oturum, deney]
---
# Oturum ve davet denemesi

Üst: [[00 - Proje Beyni]] · Önceki: [[16 - Bagimsiz Calisma Denemesi]] · Plan: [[15 - Hedef Mimari ve Ilk Surum]]

## Sonuç

Better Auth 1.7.14 adayının gerçek parola/oturum API'si, ayrı yerel D1 ve mevcut Avlu iş kurallarıyla çalıştı. Yeni test hesaplarıyla kayıt → doğrulama → oturum → kafe/davet → işletme müdahalesi → müşteri takibi HTTP üzerinden doğrulandı.

**Bu, kalıcı sağlayıcı seçimi veya üretim girişi değildir.** Doğrulama bağlantısı gerçek e-postaya gönderilmez; yalnızca testin okuduğu özel yerel kutuya yazılır. Ana uygulamanın varsayılan girişi, mevcut hesapları ve geçmiş migration'ları değiştirilmedi.

Kod ve tekrar çalıştırma: [deney README](../spikes/002-session-auth/README.md), `spikes/002-session-auth/`.

## Yapı ve güvenlik sınırı

- Aday bağımlılık kendi package/lock dosyasında sabit sürümle tutulur; ana uygulama bağımlılığı değildir.
- Bu build, yalnızca genel `app/lib/auth` yüzeyini yeni adaptöre bağlar. Kullanıcı bilgisi, kütüphanenin doğruladığı oturumdan gelir; istemcinin Sites kimlik başlıkları silinir.
- E-posta doğrulaması true olmayan kullanıcı genel uygulama kimliği alamaz. Mevcut üyelikler her API'de ayrıca denetlenir.
- Kaynaklar, state ve auth şeması ayrı yerel DB'dedir. Test aracı, yazmadan önce sabit yerel sunucunun deney işaretçisini doğrular.
- Gizli anahtar Worker içinde rastgele ve geçici üretilir; yeniden başlatma oturumları/bağlantıları geçersiz kılar. Üretimde böyle kullanılmaz.
- HTTP testinde `HttpOnly` ve `SameSite=Lax` kontrol edildi. HTTPS, `Secure` cookie ve kalıcı anahtar yönetimi yapılmadı.

## Gerçekten geçen kontroller

- Doğrulama öncesi girişin reddi; yerel kutu üzerinden doğrulama sonrası gerçek parola girişi.
- Yanlış parola, imzası bozulan cookie, eski Sites çerezi/başlıkları ve yabancı origin reddi.
- Mevcut API'lerle kafe oluşturma, doğru e-postayla davet kabulü, yanlış hesap ve tekrar kullanılan davetin reddi.
- İki işletme arasında veri yalıtımı; yalnızca platform rolünün mesaj yetkisi vermemesi.
- Anonim müşteri mesajı → gerçek oturumla işletme yanıtı → özel takipte çözüm.
- Doğrulaması geri alınan hesabın, süresi dolan oturumun ve çıkış yapılmış cookie'nin erişim kaybetmesi.
- 19 birim testi, ana ve deney TypeScript kontrolleri, iki build ve hedefli lint. Aday paket ağacının npm audit çıktısı sıfır bildirilmiş açık verdi; bu bir güvenlik garantisi değildir.

## Kalan işler

1. Kalıcı giriş deneyimi ve hesap kurtarma politikasını kararlaştır; bu adayın ürüne alınmasını ayrı karar olarak kaydet.
2. Tek auth sisteminin kullanıcı ID'sini üyeliklerde kullan; ayrı iç kimlik/sağlayıcı eşleme katmanı şimdilik zorunlu değildir. Yalnızca korunacak gerçek eski hesap varsa hedefli taşıma planı yap; e-posta benzerliğiyle hesapları sessizce birleştirme yok.
3. Auth şemasını gözden geçirilmiş yeni migration'larla yönet; özel test kutusu üretim şemasına taşınmaz.
4. Kayıt/giriş/doğrulama ekranlarını ürünleştir; mevcut eski giriş butonu bu deneyde yeni UI değildir.
5. Gerçek mail sağlayıcısı, kalıcı secret, HTTPS, üretim kaynakları ve mobil/klavye kabulü.

Yerel deneyde erken 401 sonrası okunmamış istek gövdesi, sonraki yazma isteğinde proxy 503'ü tetikledi. Sınırlı gövde okuma sınırıyla orijinal negatif test sırası korunarak düzeltildi. Deneydeki bu davranış üretim ortamında da aynı şekilde oluşacak diye varsayılmaz.
