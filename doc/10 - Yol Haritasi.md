---
type: roadmap
updated: 2026-10-26
tags: [avlu, yol-haritasi]
---
# Yol haritası

Üst: [[00 - Proje Beyni]]

Öncelik, prototipi tekrar tekrar yayınlamak yerine kullanıcıya ait bir ürünün temelini kurmaktır.

## A — Sahiplik ve hedef yapı

- [ ] Ürünün ilk müşterisini ve ilk sürüm sınırını kullanıcıyla netleştir.
- [x] Kullanıcıya ait depo, alan adı ve hizmet hesaplarının mevcut durumunu öğren: `r-alei/avlu` özel deposuna aktarım doğrulandı; alan adı/hizmet hesapları henüz yok, kullanıcı mimari netleştikten sonra sağlayacak.
- [ ] Mevcut yığını koruma veya taşıma kararını gerekçeleriyle kaydet.
- [ ] İşletme giriş sistemini ve müşteri tarafının girişsiz kullanımını netleştir.

**Çıkış koşulu:** Hesap sahipliği, kaynak depo, kimlik sistemi ve çalıştırma/yayın yöntemi belli. Henüz seçilmeyen sağlayıcılar seçilmiş gibi yazılmıyor. Alan adı ve hizmet hesabı edinimi, yerel geliştirmeyi bloke etmez; A aşamasındaki açık kararlar sürerken P1 yapılabilir. Önerilen iş paketleri: [[15 - Hedef Mimari ve Ilk Surum]].

## B — Bağımsız ürün geliştirmesi

- [ ] Onaylanan depoda tekrar üretilebilir yerel kurulum.
- [ ] Prototipin iş kurallarını ve sade arayüzünü koruyarak gerekli altyapı ayrıştırması.
- [ ] Kimlikler, işletme üyelikleri, QR ve takip bağlantıları için geçiş planı.
- [ ] Hedef ortamda erişim yalıtımı ve uçtan uca testler.
- [ ] Mobil ve klavye kabul kontrolü.

**Çıkış koşulu:** Kullanıcıya ait hesaplarla çalışan ürün; mevcut pilot verileri için kayıpsız geçiş veya açıkça onaylanmış sıfırdan başlama kararı.

## C — Gerçek kafe pilotu

- [ ] Az sayıda kafe ve şube sorumlusu belirle.
- [ ] Masa kartlarını hazırla; girişsiz müşteri akışını dene.
- [ ] Veri saklama, kısa aydınlatma ve yedek süreçlerini kararlaştır.
- [ ] İlk yanıt ve açık kayıt sürelerini gözlemle.

Üç kafe / iki hafta önceki bir öneridir; kesin kapsam veya teslim tarihi değildir.

## D — Ticari sürüm

- [ ] Pilot bulgularına göre paket ve fiyat.
- [ ] Abonelik/ödeme, kapalı panel uyarıları ve gerekli raporlar.
- [ ] Destek, işletme açılışı ve hesap kapatma süreci.

Fiyat, ödeme sağlayıcısı ve satış modeli henüz onaylanmadı. İlk hipotez şube başına aboneliktir.

İlk sonraki iş: [[11 - Urun Sahipligi ve Gecis]]. Yeni sohbet: [[12 - Devir Metni]].
