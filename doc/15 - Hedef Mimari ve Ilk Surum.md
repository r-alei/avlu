---
type: architecture
status: proposed
updated: 2026-10-27
tags: [avlu, mimari, ilk-surum]
---
# Hedef mimari ve ilk sürüm

Üst: [[00 - Proje Beyni]] · Mevcut yapı: [[05 - Mimari]] · Plan: [[10 - Yol Haritasi]]

> Kullanıcının yönlendirmesi: Alan adı ve hizmet hesapları henüz yok. Önce mimari ve proje oturtulacak; gerekli hesapları kullanıcı daha sonra sağlayacak. Bu not teknik öneridir; sağlayıcı, ücretli hizmet veya veri geçişi onayı değildir.

## Doğrulanmış başlangıç

- Kullanıcıya ait `r-alei/avlu` özel GitHub deposu var. Yerel `main`, bu deponun `origin/main` dalını takip ediyor; ilk aktarım doğrulandı.
- Mevcut prototipin kodu, geçmişi ve proje beyni korundu. Bu aktarım canlı veritabanını veya dosya depolamasını taşımadı.
- Bu oturumda 7 birim testi ve TypeScript kontrolü geçti. Build, API ve tarayıcı kabulü yeniden çalıştırılmış sayılmaz.

## İlk sürümün sınırı — öneri

### Orantılı mimari ve güvenlik

Kullanıcının 2026-10-27 düzeltmesi: Ürün banka değildir; ne kolaylık için temel erişim kontrolleri atlanır ne de gereksiz kurumsal mimari kurulur. Tek uygulama + tek ilişkisel veritabanı + tek giriş yöntemi yeterli başlangıçtır.

- İlk sürüm, seçilen auth sisteminin kalıcı kullanıcı ID'sini üyeliklerde kullanabilir. Sırf ileride sağlayıcı değişebilir diye ikinci kullanıcı kimliği ve genel sağlayıcı eşleme tabloları zorunlu değildir.
- Korunacak gerçek eski hesap/veri varsa hedefli bir geçiş gerekir; yoksa hayali veri taşıma altyapısı yapılmaz. Mevcut veriler kullanıcı kararı olmadan silinmez.
- Oturum/giriş kütüphanesi, sunucuda işletme/şube yetki kontrolü, temel istek doğrulama/gönderim sınırı, HTTPS ve basit yedek/geri yükleme ilk ürünün olağan güvenlik tabanıdır. Bunlar banka düzeyinde ek süreç sayılmaz.
- MFA, SSO, çoklu kimlik sağlayıcısı, mikroservis, olay kuyruğu ve genel amaçlı repository/adapter çerçevesi somut ihtiyaç yokken eklenmez. Mevcut küçük kimlik yüzeyi yeterlidir.
- Deney klasörleri üretim mimarisi değildir. Yerel müşteri ve oturum uyumluluğu doğrulandığı için sıradaki iş yeni bir teknoloji denemesi değil, seçilecek adayla giriş/davet arayüzünü tamamlamaktır; yalnızca somut engel yeni deney gerektirir.
- Güvenlik açısından önemli kimlik/yetki değişiklikleri ayrıca incelenir; her küçük doküman veya görünüm değişikliği için ağır inceleme süreci kurulmaz. Mevcut hızlı testler korunur.
- Tekrarlanabilir kurulum ve tek anlaşılır yayın yolu hedeflenir. Başarılı yerel testler, beta framework'ün uzun vadeli bakım/yayın maliyetinin de kanıtlandığı anlamına gelmez; bu risk somut kurulum ihtiyacı üzerinden değerlendirilir.

Tek ürün, birden fazla bağımsız kafe ve şube. İlk sürümde kafeyi platform yöneticisi açar; işletme ekibi davetle katılır. Müşteri hesap açmaz.

**Tamamlanacak akış:** Kafe aç → sahip davetini kabul et → masa QR'ını aç → mesaj gönder → işletme müdahale etsin → müşteri yanıtı takip etsin.

Korunacaklar: sade müşteri formu, isteğe bağlı masa paylaşımı, özel takip bağlantısı, işletme/şube yalıtımı, sahip/yönetici/personel rolleri, marka ve QR yönetimi. Mevcut adresler ve API sözleşmeleri gereksiz yere değiştirilmez.

İlk sürüm dışında: ödeme, paketler, herkese açık işletme kaydı, gelişmiş raporlar, yerel mobil uygulama, mikroservisler. Kapalı panel uyarıları pilot öncesi ayrı karar kapısıdır; tamamlanmış özellik gibi sunulmaz.

## Yapı önerisi: modüler monolit

Tek depo ve başlangıçta tek uygulama yayını. Müşteri, işletme ve platform ekranları ayrı erişim alanları olarak kalır; ayrı backend projeleri açılmaz. Kodda sınırlar kurulur, her işlem için genel amaçlı soyutlama yazılmaz.

| Parça | Sorumluluk | İlk adım |
| --- | --- | --- |
| Arayüz | Müşteri, takip, işletme, platform ekranları | Mevcut React/TypeScript bileşenlerini koru |
| Uygulama işlemleri | Bildirim, davet, ekip, marka ve QR akışları | HTTP, kimlik ve depolama bağımlılıklarını görünür kıl |
| Alan kuralları | Doğrulama, roller, durum geçişleri | `app/lib/domain.ts` kurallarını ve testlerini koru |
| Kimlik adaptörü | Doğrulanmış kullanıcı ve oturum | Sites kimliğini iş rollerinden ayır |
| Veri erişimi | Şube kapsamlı sorgular ve atomik işlemler | Önce envanter; hedef SQL sistemi kararlaştırılmadan toplu yeniden yazma yok |
| Dosya depolama | Logo yükleme ve sunma | Mevcut dosya doğrulamalarını koru; depolama bağlantısını ayır |
| Çalıştırma/yayın | Yerel kurulum, yapılandırma, migration | Sites'e özel geliştirme ve yayın araçlarını ayrı değerlendir |

Yeni klasör ağacı şimdiden dayatılmaz. Değişiklikler komşu kodun düzenini koruyarak küçük adımlarla yapılır.

## Kimlik ve yetki sözleşmesi

- Müşteri mesajı ve özel takip akışı oturum gerektirmez; yönetim ekranları oturum gerektirir.
- İlk sürümde tek auth sisteminin kullanıcı ID'si kalıcı üyelik anahtarı olarak kullanılabilir; e-posta kimlik anahtarı yapılmaz. Ayrı iç kullanıcı/sağlayıcı eşleme katmanı yalnızca gerçek taşıma veya çoklu giriş ihtiyacı varsa eklenir.
- Kimlik adaptörü en az kalıcı kullanıcı kimliği, e-posta ve e-postanın doğrulanma durumunu güvenilir sunucu bağlamından sağlar. İstemcinin gönderdiği kimlik başlıklarına bağımsız yayında güvenilmez.
- Giriş yapmak üyelik vermez. Mevcut işletme/şube üyeliği ve rol kontrolleri her yönetim işleminde devam eder.
- Davet kabulü doğrulanmış e-posta eşleşmesi, süre, iptal ve tek kullanım denetimlerini korur. E-posta tek başına mevcut hesapları sessizce birleştirmek için kullanılmaz.
- İlk giriş deneyimi önerisi: e-posta doğrulamalı davet katılımı. Şifre, e-posta kodu/bağlantısı veya harici sağlayıcı seçimi küçük bir teknik denemeden sonra yapılır; özel şifreleme veya sıfırdan kimlik protokolü yazılmaz.
- Eski Site kullanıcı kimlikleri için açık ve denetlenebilir eşleme planı gerekir. Eski sahiplikler otomatik olarak yeni e-postalara devredilmez.

## Altyapı kararı nasıl verilecek?

Mevcut Workers/D1/R2 altyapısını kullanıcının hesabında sürdürmek ilk değerlendirilecek adaydır; seçilmiş hedef değildir. Vinext, Sites eklentileri ve yerel giriş taklidi ayrı bağımlılıklardır. Cloudflare kullanmaya devam etmek Sites'e bağlı kalmayı gerektiren bir ürün kararı değildir; bağımsız çalıştırılabilirlik deneyle doğrulanmalıdır.

Alternatif çalışma ortamı/veritabanına ancak bağımsız kurulum, kimlik uyumluluğu veya işletim ihtiyacı somut gerekçe oluşturursa geçilir. Bu karar öncesinde güncel resmi belgeler ve küçük yerel deneme kullanılır. Fiyat veya sağlayıcı özelliği bu notta varsayılmaz.

Alan adı yerel ürün geliştirmesinin ön koşulu değildir. Gerçek e-posta teslimatı, üretim sağlayıcısı, canlı yedek ve yayın doğrulaması ilgili hesaplar gelmeden tamamlandı sayılmaz. Yerel test kimliği üretim oturumu yerine geçmez.

## Geliştirme paketleri ve kabul kapıları

### P1 — Tekrar kurulabilir yerel temel

Bağımlılık/çalıştırma envanteri, mevcut yerel açılış ve üretim build denemesi, gerekli ortam değişkenlerinin yalnızca adları, yerel migration adımları ve başlangıç testleri. Mevcut sırlar okunmaz veya dokümana kopyalanmaz.

**Çıkış:** Temiz kurulum için açık komutlar ve bağımlılık listesi; build ve testlerin gerçek sonuçları; platforma bağımlı kalan noktalar listesi. Henüz olmayan bağımsız build varmış gibi sunulmaz.

### P2 — Kimlik sınırı ve bağımsız çalışma denemesi

Sağlayıcıdan bağımsız kullanıcı sözleşmesi; mevcut kimlik kaynağı için geçiş adaptörü; yetki/davet testleri. Ardından aday oturum ve çalışma ortamı küçük, ayrı bir denemede doğrulanır. Eski giriş yolu bir anda kaldırılmaz.

**Çıkış:** Kimliksiz, yanlış işletmeli ve süresi bitmiş oturumlar reddedilir; doğru üyelik çalışır. Yerel taklit üretimde kapalıdır. Bağımsız üretim girişi sağlayıcıyla gerçekten denenmeden bitmiş sayılmaz.

### P3 — İlk sürüm uçtan uca kabulü

Kafe kurulumu, davet, QR, müşteri mesajı, işletme yanıtı ve takip. İki işletmeyle veri yalıtımı, eşzamanlı müdahale, hatalı/aşımı olan istekler, mobil görünüm ve klavye kontrolü.

**Çıkış:** Tek bir demo ekranı değil, bütün akış için test kanıtı. Gerçek telefon kontrolü ayrıca kaydedilir.

### P4 — Pilot hazırlığı ve kullanıcı hesaplarına kurulum

Hedef altyapıyı kesinleştir; hesaplar/alan adı için gerekli listeyi kullanıcıya ver; veri ve kimlik geçiş kararını al; canlı giriş, migration, yedek/geri yükleme, saklama/silme ve ekibin bildirim takip yöntemini doğrula.

**Çıkış:** Girişsiz gerçek müşteri akışı ve yetkili işletme paneli; izlenebilir hata kaydı; geri dönüş planı; belirlenmiş şube sorumlusu. Mevcut yayın kendiliğinden kapatılmaz veya herkese açılmaz.

## Açık kararlar

- İlk pilot kafe/şube ve bildirime bakacak sorumlu.
- İşletme giriş deneyimi ve teknik sağlayıcısı.
- Eski prototip verisini/kimliklerini taşıma veya açıkça onaylanmış temiz başlangıç.
- Saklama süresi ve panel kapalıyken uyarı yaklaşımı.

**Güncel sonraki iş:** P1 ve P2'nin yerel kanıtları [[16 - Bagimsiz Calisma Denemesi]] ve [[17 - Oturum ve Davet Denemesi]] içinde. Yeni bir soyutlama/deney turu yerine tek giriş yöntemiyle kayıt, giriş ve davet ekranını tamamla. Bunun için alan adı satın almak henüz ön koşul değildir. Korunacak gerçek eski hesap/veri varsa taşıma kapsamını ayrıca netleştir; bu not silme veya yeni yayın yetkisi vermez.
