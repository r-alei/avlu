---
type: handoff
updated: 2026-10-26
tags: [avlu, devir]
---
# Yeni sohbet için devir metni

Üst: [[00 - Proje Beyni]]

Aşağıdaki bölümü yeni sohbete yapıştırabilirsin. Dosya yolları bu bilgisayara aittir.

---

## Devam edilecek proje: Avlu

Kafelerde yüz yüze söylenemeyen sorunların QR üzerinden isim vermeden iletilebildiği bir ürün geliştiriyorum. Müşteri kısa mesaj gönderiyor; işletme ilgileniyor; müşteri özel bağlantısından durumu izliyor. Birden fazla kafe, kendi markası, şubeleri, QR'ları ve ekibiyle aynı ürünü kullanacak.

**Önemli yön düzeltmesi:** Hazır bir site teslimi istemiyorum. Kendi ürünümü geliştirmek ve siteleştirmek istiyorum. Mevcut Sites yayını çalışan prototip; nihai platform tercihi değil. Hesaplar, depo, alan adı ve ürün kontrolü bana ait olacak şekilde ilerleyelim. Kendiliğinden yeni Sites projesi oluşturma veya yayın kitlesini değiştirme.

### Önce oku

Proje: `C:\Users\ralei\Desktop\new\avlu`

Obsidian kasası / proje beyni: `C:\Users\ralei\Desktop\new\avlu\doc`

Şu notları bu sırayla oku:

1. `doc/00 - Proje Beyni.md`
2. `doc/03 - Mevcut Durum.md`
3. `doc/04 - Kararlar ve Tasarim Ilkeleri.md`
4. `doc/11 - Urun Sahipligi ve Gecis.md`
5. `doc/07 - Sayfa Haritasi.md`
6. `doc/10 - Yol Haritasi.md`

Sonra `README.md`, `package.json`, `db/schema.ts`, `app/lib/tenancy.ts` ve mevcut Git durumunu incele. Gizli dosyaların değerlerini çıktı veya dokümana kopyalama.

### Mevcut kod

React + TypeScript + Vinext; Workers, D1/Drizzle, R2 ve Sites/ChatGPT kimliği kullanan çok işletmeli prototip var. Bu teknoloji seçimlerini nihai tercih olarak varsayma.

Kodda çalışanlar: anonim mesaj, masa bilgisi tercihi, özel takip, sıralı durum değişikliği, kafe/şube kurulumu, 1–200 masa QR'ı, sahip/yönetici/personel rolleri, yedi günlük tek kullanımlık davet, logo ve tema, sunucuda işletme/şube erişim kontrolü. Eski Avlu / Moda bağlantıları korunuyor.

Uygulama geliştirmesinin son temel commit'i: `a882b70d6d64e9d31915b3cecf19751f816ecdd6`. Bu bilgi merkezi daha sonra eklendi; Git'teki güncel durumu yeniden kontrol et. Yerel dokümanları gereksiz yere sıfırlama.

Önceki turda 7 birim testi, TypeScript, üretim build'i, eski akış ve çok işletmeli API testleri geçti. Gerçek tarayıcı/mobil/klavye doğrulaması tamamlanmadı. Bu devir sırasında testler yeniden çalıştırılmış sayılmamalı.

Eski prototip adresi: `https://avlu-musteri-sesi.mightyyak11.chatgpt.site/` — özel yayın. Uygulama daveti tek başına Site erişimi vermiyor. Üretimde girişsiz müşteri akışı henüz açılmadı.

### Korunacak tercihler

Sade ve az metinli arayüz. Müşteri ekranında işletme girişi yok. Koyu mürdüm, sıcak krem ve yoğun vişne renkleri beğenildi. Gizlilik ayrıntıları gerektiğinde açılıyor. Avlu kalıcı ürün adı olarak kesinleşmedi.

### Sıradaki görev

Önce mevcut kodu ve proje beynini incele. Kullanıcıya ait depo, alan adı, hizmet hesapları, işletme giriş sistemi ve hedef çalışma ortamı konusunda yalnızca gerçekten eksik olan bilgileri sor. Mevcut kodun hangi bölümlerinin korunacağını ve hangi platform bağımlılıklarının ayrılacağını planla. Kararlar netleşince kullanıcıya ait proje yapısında geliştirmeye devam et.

Üretim verisini silme, eski QR/takip anahtarlarını bozma veya uygulanmış migration'ları değiştirme. Hesap/kimlik geçişini açıkça planla. Ödeme, fiyat, push ve gelişmiş analiz bu aşamanın otomatik kapsamı değil.

---

Bağlantılı notlar: [[05 - Mimari]] · [[06 - Veri Modeli ve Erisim]] · [[09 - Gelistirme ve Dogrulama]] · [[13 - Acik Sorular ve Riskler]]
