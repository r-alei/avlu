---
type: page
status: prototype
tags: [avlu, sayfa, erisim]
---
# S09 — Giriş ve erişim

Üst: [[07 - Sayfa Haritasi]]

Korumalı işletme/platform sayfaları, oturum yoksa giriş ekranı gösterir. Yetki yoksa ayrı erişim durumu gösterilir. Müşteri sayfasına işletme girişi bağlantısı eklenmez.

## Kendi E-posta ve Parola Oturum Sistemimiz

ChatGPT/Sites girişi kaldırılmıştır. Uygulama varsayılan olarak Better Auth 1.7.14 tabanlı kendi oturum sistemimizi kullanır:

- `/giris`: E-posta ve parola ile giriş.
- `/kayit`: Yeni hesap oluşturma (en az 12 karakter parola, e-posta doğrulaması zorunlu).
- `/eposta-dogrulama`: Doğrulama bağlantısını yeniden gönderme ve durum bildirimi.
- `/parola-sifirla`: Parola sıfırlama bağlantısı isteme ve geçerli tek kullanımlık token ile yeni parola belirleme (parola sıfırlandığında mevcut tüm aktif oturumlar otomatik düşürülür).
- `/cikis`: Açık kullanıcı onayı (POST) ile güvenli oturum kapatma.

Giriş yapmak tek başına işletme üyeliği vermez; her yönetim API'sinde işletme/şube üyeliği ve rol ayrıca denetlenir. Dönüş adresleri (`return_to`) URL normalizasyonu sonrasında da dış yönlendirmelere ve auth döngülerine karşı korunur.

Kaynak: `app/ui/auth-screen.tsx`, `app/lib/session-auth.ts`, `app/lib/auth-links.ts`, `app/lib/auth-form.ts`.
Çıkışlar: [[S03 - Isletme Bildirimleri]], [[S06 - Platform Yonetimi]], [[S08 - Davet Kabul]].
