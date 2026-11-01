---
type: page
status: prototype
tags: [avlu, sayfa, erisim]
---
# S09 — Giriş ve erişim

Üst: [[07 - Sayfa Haritasi]]

Korumalı işletme/platform sayfaları, oturum yoksa giriş ekranı gösterir. Yetki yoksa ayrı erişim durumu gösterilir. Müşteri sayfasına işletme girişi bağlantısı eklenmez.

## Güncel Rust oturum sistemi

Uygulama varsayılan olarak Rust/Axum oturum sistemini kullanır; eski Next/Better Auth kaynakları referanstır.

- `/giris`: E-posta veya kullanıcı adı ve parola ile giriş.
- `/kayit`: Yeni hesap oluşturma (ad, benzersiz kullanıcı adı, e-posta; en az 6 karakter parola, e-posta doğrulaması zorunlu).
- `/eposta-dogrulama`: Doğrulama bağlantısını yeniden gönderme ve durum bildirimi.
- `/parola-sifirla`: Parola sıfırlama bağlantısı isteme ve geçerli tek kullanımlık token ile yeni parola belirleme (parola sıfırlandığında mevcut tüm aktif oturumlar otomatik düşürülür).
- `/cikis`: Açık kullanıcı onayı (POST) ile güvenli oturum kapatma.

Giriş yapmak tek başına işletme üyeliği vermez; her yönetim API'sinde işletme/şube üyeliği ve rol ayrıca denetlenir. Dönüş adresleri (`return_to`) URL normalizasyonu sonrasında da dış yönlendirmelere ve auth döngülerine karşı korunur.

Kaynak: `app/ui/auth-screen.tsx`, `app/lib/session-auth.ts`, `app/lib/auth-links.ts`, `app/lib/auth-form.ts`.
Çıkışlar: [[S03 - Isletme Bildirimleri]], [[S06 - Platform Yonetimi]], [[S08 - Davet Kabul]].

## Kullanıcı adıyla giriş — 2026-11-02

Yeni kayıtlarda ad, benzersiz kullanıcı adı, e-posta ve parola istenir. Kullanıcı adı 3–30 karakterdir; a–z, rakam, nokta ve alt çizgi kabul edilir. Baş/son boşluklar temizlenir; büyük/küçük harf fark etmez. Giriş alanı e-posta veya kullanıcı adı kabul eder. E-posta doğrulaması zorunlu kalır; doğrulama ve parola sıfırlama e-postayla yapılır. Kullanıcı adıyla doğrulanmamış girişten doğrulama ekranına geçildiğinde e-posta ayrıca girilir.

Rust `sign-in/username` ucu mevcut parola/oturum/doğrulama kontrollerini kullanır. `0006_auth_usernames.sql`, kullanıcı adlarını kullanıcıya bağlı ayrı tabloda tutar; eski hesaplara otomatik ad atanmaz ve e-posta girişleri korunur. Migration sunucu açılışında uygulanır. Legacy Next/Better Auth sunucusu kullanıcı adı akışına geçirilmedi; güncel varsayılan Rust'tır. Canlı yayın ve mevcut yerel hesap değişikliği yapılmadı.

## Eski hesapların kullanıcı adı geçişi — 2026-11-02

Kullanıcı adı olmayan mevcut hesaplar, başarılı e-posta/parola girişinden sonra kullanıcı adı seçme ekranı görür. “Şimdilik e-postayla devam et” ile atlanabilir; sonraki girişte tekrar sunulur. Kullanıcı adı rastgele atanmaz. Doğrulanmış oturumla `POST /api/auth/set-username` yalnız oturum sahibine ilk kullanıcı adını kaydeder; başka kullanıcı ID'si gönderilmesi hesabı değiştirmez. Benzersizlik transaction ve veritabanı kısıtıyla korunur. Aynı adla tekrar istek güvenlidir, kayıtlı adı değiştirme bu kapsamda yoktur. Hesap ID'si, parola, e-posta ve üyelikler korunur.
