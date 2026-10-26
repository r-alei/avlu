# Avlu — proje durumu ve sonraki adımlar

> Güncel yön ve öncelikler [Obsidian proje beyninde](<doc/00 - Proje Beyni.md>) tutulur. Kullanıcı hazır site teslimi yerine kendi ürününü geliştirmek istiyor. Bu dosyanın aşağıdaki bölümleri prototip geçmişidir; sonraki ilk adım [ürün sahipliği ve geçiş kararıdır](<doc/11 - Urun Sahipligi ve Gecis.md>).

## Amaç

Kafede yaşadığı olumsuzluğu yüz yüze söylemekten çekinen müşterinin, QR üzerinden isim vermeden ekibe ulaşmasını sağlamak. İşletmenin müşteri ayrılmadan sorunu çözmesine yardımcı olmak.

Akış: QR → kısa mesaj → işletmenin müdahalesi → müşterinin durum takibi.

## Uygulanan kapsam

- Aynı uygulamada birden fazla işletme ve şube; ayrı marka, masa QR'ları ve ekip üyelikleri.
- `/yonetim` platform panelinden yeni kafe, ilk şube, masa sayısı, tema renkleri ve sahip daveti oluşturma.
- PNG/JPEG/WebP logo yükleme; 256 KB / 2048×2048 sınırı, R2 depolama ve güvenli görüntü sunumu.
- İşletme sahipleri için ek şube, marka ayarları, ekip davetleri ve erişim yönetimi.
- İşletme sahibi, şube yöneticisi ve personel rolleri; kullanıcı başına farklı kafelerde farklı yetkiler.
- Yedi günlük, tek kullanımlık, doğrulanmış e-postaya bağlı davetler; otomatik e-posta gönderilmez, bağlantı kopyalanır.
- Platform yöneticisi kafe ve erişim yönetir. Müşteri mesajı erişimi ayrıca işletme/şube üyeliği gerektirir.
- `/k/{isletme}/{sube}` müşteri adresleri, `/q/{rastgeleKod}` masa adresleri ve eski bağlantılarla uyumluluk.
- Mesajlarda masa paylaşımı isteğe bağlı; takip anahtarlarının yalnızca özeti kaydedilir.
- İlk pilotun Avlu / Moda kayıtları için ayrı, tekrar çalıştırılabilir veri geçişi; eski mesajlar, QR'lar ve takip bağlantıları değiştirilmez.

## Korunacak ürün tercihleri

Arayüz sade ve az metinli kalır. Müşteri ekranında işletme girişi bulunmaz. Varsayılan tasarım koyu mürdüm zemin, sıcak krem kart ve vişne butonlardır; işletme temasına göre uyarlanır. Gizlilik ayrıntıları isteğe bağlı açılır. “Avlu” şimdilik ürün/pilot adıdır; kalıcı marka seçimi ayrı bir karardır.

İşletmenin çözüldü işareti müşteri memnuniyet teyidi anlamına gelmez. Bildirim sayısı ziyaret sayısı bilinmeden şikâyet oranı olarak sunulmaz.

## Test ve erişim durumu

Yerel uçtan uca testler birden fazla kafe/şube oluşturmayı, 200 masa QR'ını, veri yalıtımını, farklı rolleri, davet e-posta/süre/iptal/eşzamanlı kabulünü, R2 logo yüklemesini ve eski akışı doğrular. Alan kuralları, tema kontrastı ve eski veri geçişi için ek testler vardır. Komutlar README.md içindedir.

Yayın özel tutulur. Uygulamada davet üretmek Sites erişim listesini değiştirmez; özel pilotta davetlilerin ayrıca Site erişimi olmalıdır. Gerçek müşterilerin girişsiz kullanımı için herkese açık yayın ayrıca değerlendirilir. Bu geliştirmede erişim kitlesi değiştirilmemiştir.

Gerçek tarayıcıdaki mobil görünüm ve klavye etkileşimi, bu oturumda tarayıcı/masaüstü kontrol altyapısı kullanılamadığı için ayrıca doğrulanmalıdır.

## Sonraki aşamalar

1. Gerçek tarayıcı ve mobil cihazda kurulum, davet, QR ve müşteri takip kabul kontrolü.
2. Özel pilot davetlilerine gerekli Site erişimi; ardından ayrıca ele alınacak herkese açık müşteri yayını.
3. Örneğin üç kafede küçük pilot. Her şubede bildirim takibinden sorumlu kişi ve çalışma akışı belirlenir.
4. İlk yanıt süresi, açık kayıtlar, konu dağılımı ve işletmenin çözüm bildirme süresi ölçülür.
5. Pilot öncesinde işletmeye uygun kısa aydınlatma metni, saklama süresi, otomatik silme ve yedekten geri yükleme süreçleri netleştirilir.
6. Kapalı panel için push bildirimleri ayrı geliştirilir. Mevcut ekran yenilemesi kapalı paneli uyaramaz.
7. Ticari varsayım şube başına aylık aboneliktir. Fiyat, ödeme entegrasyonu ve gelişmiş raporlar pilot sonrasında ele alınır.

Güncel kurulum, veri modeli, API sözleşmeleri ve operasyon sınırları README.md içindedir.
