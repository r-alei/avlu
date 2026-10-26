# Her kafe için müşteri geri bildirim platformu

Bu belge bir sonraki geliştirme aşamasını tanımlar. Mevcut sürüm tek kafeli pilottur; aşağıdaki çok işletmeli özellikler henüz uygulanmadı.

## Ürün sınırı

Müşteri QR okutur, isim vermeden bildirir, kendi bağlantısından durumu izler. İşletme sorunla ilgilenir ve yanıt verir. Müşteri ekranında işletme girişi bulunmaz. İşletmeler ayrı giriş adresinden panele ulaşır.

Her kafe için ayrı kod tabanı veya ayrı uygulama kurmayacağız. Ortak uygulamada bağımsız işletme alanları olacak. İlk hedef küçük bir pilot grubu; herkese açık işletme kaydı, ödeme entegrasyonu ve zincir kafe raporları daha sonraki aşama.

## İşletmenin kurulumu

Platform yöneticisi kafe adını, logosunu, şubesini, masa sayısını ve yetkili kişisini ekler. İşletme yöneticisi davetle hesabını bağlar. İşletmenin doğrulanmış e-posta ile ilk kurulum mekanizması davet/membership akışına dönüştürülür; her yeni kafe için ortam değişkeni eklenmez.

Her işletmeye müşteri sayfası `/k/{slug}` ve her masaya rastgele kodlu `/q/{code}` adresi verilir. Logo ve seçilmiş renkler işletmeye göre yüklenir. Renk alanları doğrulanmış değerlerle sınırlandırılır; rastgele HTML veya CSS kabul edilmez. QR ekranında yazdırılabilir masa kartları üretilir.

## Veri modeli

| Kayıt | İçerik |
| --- | --- |
| organizations | Kafe işletmesi, paket, hesap durumu |
| branches | İşletmeye ait şubeler |
| branding | Logo ve doğrulanmış tema renkleri |
| memberships | Kullanıcı kimliği, işletme, rol, şube kapsamı |
| invitations | Davet, hedef işletme, rol, süre, kullanıldı bilgisi |
| qr_links | Rastgele kod, şube, masa, aktiflik |
| feedback | İşletme/şube, mesaj, kategori, seçilirse masa, durum, takip özeti |
| feedback_events | Durum geçmişi, yetkili kullanıcı, yanıt, zaman |

Mevcut `admin_members.user_id` tek başına birincil anahtardır; bir kullanıcının birden çok işletmeye üyeliği için birleşik anahtarlı üyelik modeline geçilecek. Sabit `CAFE.id` yerine sunucuda çözümlenen şube bağlamı kullanılacak. Takip anahtarlarının tahmin edilemezliği ve yalnızca özetlerinin tutulması korunacak.

## Erişim ve yalıtım

İşletme sahibi kendi işletmesini ve tüm şubelerini yönetebilir. Şube yöneticisi kendi şubesindeki bildirimleri yönetir. Personel yalnızca yetkilendirildiği şubelerde bildirimlere müdahale eder. Platform yöneticisinin işletme oluşturma ve erişim yönetimi yetkileri müşteri mesajlarına sınırsız erişim anlamına gelmez; destek erişimi ayrıca tanımlanır ve kaydedilir.

Her yönetim API'si oturumu ve üyeliği sunucuda doğrular. İstemciden gelen işletme/şube kimliğine tek başına güvenilmez. Sorgular ve güncellemeler doğrulanmış işletme ve şube kapsamına bağlanır. QR kodundan çözülen işletme ile bildirimin işletmesi eşleşir. A işletmesinin kullanıcısının B işletmesinin mesajlarını okuması ve güncellemesi otomatik testlerle engellenir.

Müşteri sayfaları girişsiz, yönetim ekranları girişli olacak. Sites erişimi herkese açık yapılmadan önce yönetim API'lerinin uygulama düzeyindeki üyelik kontrolleri test edilecek. Kafe müşterisinin kimliği bildirim kaydına eklenmeyecek. Masa konumu ve mesaj ayrıntılarının kimliği belli edebileceği kısa açıklama korunacak.

## Operasyon

Her şubede bildirimleri takip eden bir sorumlu ve çalışma saatleri tanımlanır. Panelde yeni kayıt görünür ve isteğe bağlı sesli uyarı verir. Açık panel dışında uyarı için web push veya başka bir kanal ayrıca kurulur; açık olmayan bir panelin takip edildiği varsayılmaz. Mesai dışında bildirim alınıyorsa müşteriye müdahale beklentisi doğru anlatılır.

Ölçümler: bildirim adedi, konu dağılımı, ilk durum yanıtına kadar geçen süre, açık kayıtlar ve işletmenin çözüldü işaretleme süresi. İşletmenin çözüldü işareti müşterinin memnuniyetini doğrulamaz; müşteri teyidi daha sonra eklenebilir. Bildirim adedi tek başına şikâyet oranı değildir; oran için ziyaret sayısı gerekir.

Her işletmede kayıt saklama süresi ve yetkili erişimler belirlenir. Saklama süresi dolan mesajlar, takip kayıtları ve olay geçmişi için zamanlanmış silme mekanizması gerekir; mevcut pilotta otomatik silme bulunmuyor. Yedekleme, geri yükleme, kötüye kullanım sınırları ve pilotta gerekli aydınlatma metni gerçek kullanım öncesinde tamamlanır.

## Aşamalar ve kabul koşulları

1. **Çok işletmeli temel:** işletme/şube tabloları, üyelikler, tenant kapsamlı API'ler ve iki işletme arasında erişim yalıtım testleri.
2. **İşletme açılışı:** platform yöneticisi paneli, davetle katılım, logo/renk ayarı, değişken masa sayısı ve QR paketleri. Yeni işletme kod değişikliği olmadan açılabilmeli.
3. **Küçük gerçek pilot:** örneğin üç kafede iki hafta kullanım. Her şubede sorumlu atanmalı; bildirimin görülmesi ve çözüme dönüşmesi gözlenmeli. Bu süre öneridir, teslim taahhüdü değildir.
4. **Ticari sürüm:** pilot bulgularıyla paketler, şube başına abonelik ve ödeme akışı. Mesaj başına ücret, müşteri sesini sınırlayabileceği için ilk tercih olmayacak. Fiyat pilot görüşmeleri ve hizmet maliyetleri görülünce belirlenecek.

## Mevcut verilerin taşınması

Avlu için bir işletme ve şube oluşturulacak; mevcut QR, mesaj ve üyelikler bu kayıtlara taşınacak. Şema migration'ları yalnızca şema değişikliği yapacak; veri eşleme ayrı, tekrar çalıştırılabilir ve doğrulamalı bir taşıma adımı olacak. Uygulanmış migration dosyaları değiştirilmeyecek. Eski QR ve takip bağlantıları geçiş boyunca çalışmaya devam etmeli.

Bir sonraki somut geliştirme: çok işletmeli veri yapısı ve platform yöneticisinin yeni bir kafeyi açabildiği küçük kurulum ekranı.
