---
type: decisions
updated: 2026-10-31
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
| Gökyüzü tasarımı seçildi (2026-10-31) | Açık mavi zemin, krem yüzeyler, koyu mürekkep yazı ve limon yeşili vurgu; haoqi.design referansındaki ferah his. Önceki mürdüm/vişne paletinin yerini alır |
| Parolalar kısa kullanılabilsin | Alt sınır 6 karakter; 6–8 karakter kabul edilir, uzun parolalar da kullanılabilir |
| Onaylanan önizlemenin oranları da korunmalı | Sadece paleti değiştirmek yeterli değil. Müşteri ekranı tek dar sütun, sade kelime logosu, küçük metin kategorileri, 88px mesaj alanı ve 44px ana eylem kullanır. Gereksiz kategori ikonları, ikinci büyük başlık, sürekli sayaç ve gösterişli panel süsleri kullanılmaz |
| Bildirim açılınca durum doğrudan seçilebilsin | Ayrıntıda Yeni / İlgileniliyor / Çözüldü seçimleri; sonraki duruma tıklamak kaydeder ve müşteri takip ekranını günceller. Durumlar turuncu / mavi / yeşil ile güçlü biçimde ayrılır |
| Ana sayfa standart tanıtım kalıbında olmasın | haoqi.design referansının geniş ızgaralı sahnesi, büyük kabartma tipografi ve serbest yerleşimi Avlu'nun müşteri notu → ekip yanıtı hikâyesine uyarlanır; denenebilir örnek akış kullanılır |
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

## Altyapı ve iş modeli kararları (2026-10-28)

| Karar | Gerekçe |
| --- | --- |
| Satışla açılan abonelik; kafeyi yalnızca platform yöneticisi kurar | İlk müşteriler elle kazanılacak; ödeme altyapısı yokken self-servis kayıt anlamsız |
| Tek giriş, rol belirler ne görüleceğini | "Üç giriş noktası" karışıklığının çözümü |
| Platform paneli rastgele adreste (`PLATFORM_PATH`) + yetkisize 404 | Repetion ile tutarlı; asıl koruma rol kontrolüdür |
| Barındırma: Render + kalıcı disk + SQLite | Kullanıcının VPS'i yok; kod değişmeden çalışır; Supabase'e geçiş atomik SQL kurallarının yeniden yazılması demek |
| E-posta: SMTP; önce Gmail uygulama şifresi, satışta alan adı + Resend/Brevo | Kullanıcının göndericisi yok; SMTP ile sağlayıcı değişimi yalnızca ortam değişkeni değişikliği |

Ayrıntı: [[18 - Is Modeli ve Altyapi Kararlari]].

## Prototip tercihleri; kalıcı karar değildir

Avlu adı henüz kesinleşmedi. (Sites yayını, ChatGPT ile giriş ve Vinext/Workers/D1/R2 kaldırıldı.)

Şube başına aylık abonelik bir ticari hipotezdir. Fiyat ve paketler kararlaştırılmadı.

## Değişiklik kaydı

2026-10-31 ana sayfa ve durum seçimi: Kullanıcı, gelen probleme tıklayınca İlgileniliyor durumunun seçilebilmesini ve belirgin renk farklarını istedi. Ayrıntıda doğrudan durum seçimleri eklendi; ayrı kaydet adımı kaldırıldı. Gerçek tarayıcı testinde İlgileniliyor ve Çözüldü seçimlerinin müşterinin takip ekranına ulaşması doğrulandı. Ana sayfanın eski tanıtım blokları kaldırılıp büyük “söyle.” tipografisi, müşteri/ekip notları ve etkileşimli örnek akışla yeni yapı kuruldu. Örnek akış gerçek bildirim göndermez.

2026-10-31 düzeltmesi: Kullanıcı uygulamanın ilk Gökyüzü önerisinden ikon, düğme ve yerleşim oranlarında saptığını belirtti. Müşteri formu eski customer-card stillerinden ayrılarak önizleme geometrisiyle yeniden kuruldu. Kahve simgesi/kategori ikonları ve yinelenen büyük başlık kaldırıldı. Beş konu, üç temel seçenek + Diğer seçicisinde korunur. Masa paylaşımı ve gizlilik ikincil ölçekte tutulur. Yönetim sayaçları büyük kartlar yerine sakin bir satıra indirildi; ana sayfa süsleri azaltıldı.

2026-10-31: Kullanıcı renk önizlemelerinde ilk seçenek olan Gökyüzü'nü seçti ("1. çok iyi"). Tema ana sayfa, giriş, müşteri ve yönetim ekranlarına uygulandı. Eski varsayılan marka renkleri bir kez güncellenir; işletmeye özel seçilmiş renkler korunur. Müşteri ekranı ve ana başlıkta "Bir küçük not. Bir iyi değişim." kullanılır. Mobil/masaüstü gerçek ekranlar kontrol edildi.

2026-10-28: Kullanıcı mimarinin amacına uygun olup olmadığını sordu ("herkes üye olabiliyorsa ben ne işe yarıyorum?"). Cevap: kafe oluşturma yalnızca platform yöneticisine açık; sorun tanıtım sayfasının self-servis izlenimi vermesiydi, düzeltildi. Kullanıcı Supabase'i düşünüyordu çünkü VPS'i yok; Render önerildi ve kabul edildi. E-posta göndericisi olmadığı için önce Gmail SMTP, sonra alan adlı gönderici kararlaştırıldı. [[18 - Is Modeli ve Altyapi Kararlari]]

2026-10-27: Kullanıcı, doğru mimari ile pratik geliştirme arasında denge istedi. İlk sürümde tek uygulama/veritabanı, tek giriş yöntemi ve auth sisteminin kullanıcı ID'si yeterlidir. Ayrı sağlayıcı eşleme katmanı ancak gerçek veri taşıma veya çoklu giriş ihtiyacı doğarsa yapılır. Sonraki öncelik yeni deneyler değil çalışan akışı arayüzle ürünleştirmektir.

2026-10-26: Kullanıcı “bir site yaptırmak” ile “kendi projesini geliştirip siteleştirmek” arasındaki farkı açıkça belirtti. Bundan sonraki teknik yön [[11 - Urun Sahipligi ve Gecis]] üzerinden değerlendirilir. Eski yayınları sürdürme varsayımıyla hareket edilmez.

## Kullanıcı adıyla giriş — 2026-11-02

Yeni kayıtlarda ad, benzersiz kullanıcı adı, e-posta ve parola istenir. Kullanıcı adı 3–30 karakterdir; a–z, rakam, nokta ve alt çizgi kabul edilir. Baş/son boşluklar temizlenir; büyük/küçük harf fark etmez. Giriş alanı e-posta veya kullanıcı adı kabul eder. E-posta doğrulaması zorunlu kalır; doğrulama ve parola sıfırlama e-postayla yapılır. Kullanıcı adıyla doğrulanmamış girişten doğrulama ekranına geçildiğinde e-posta ayrıca girilir.

Rust `sign-in/username` ucu mevcut parola/oturum/doğrulama kontrollerini kullanır. `0006_auth_usernames.sql`, kullanıcı adlarını kullanıcıya bağlı ayrı tabloda tutar; eski hesaplara otomatik ad atanmaz ve e-posta girişleri korunur. Migration sunucu açılışında uygulanır. Legacy Next/Better Auth sunucusu kullanıcı adı akışına geçirilmedi; güncel varsayılan Rust'tır. Canlı yayın ve mevcut yerel hesap değişikliği yapılmadı.

## Eski hesapların kullanıcı adı geçişi — 2026-11-02

Kullanıcı adı olmayan mevcut hesaplar, başarılı e-posta/parola girişinden sonra kullanıcı adı seçme ekranı görür. “Şimdilik e-postayla devam et” ile atlanabilir; sonraki girişte tekrar sunulur. Kullanıcı adı rastgele atanmaz. Doğrulanmış oturumla `POST /api/auth/set-username` yalnız oturum sahibine ilk kullanıcı adını kaydeder; başka kullanıcı ID'si gönderilmesi hesabı değiştirmez. Benzersizlik transaction ve veritabanı kısıtıyla korunur. Aynı adla tekrar istek güvenlidir, kayıtlı adı değiştirme bu kapsamda yoktur. Hesap ID'si, parola, e-posta ve üyelikler korunur.
