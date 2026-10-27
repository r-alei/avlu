---
type: page
status: prototype
tags: [avlu, sayfa, erisim]
---
# S09 — Giriş ve erişim

Üst: [[07 - Sayfa Haritasi]]

Korumalı işletme/platform sayfaları, oturum yoksa giriş ekranı gösterir. Yetki yoksa ayrı erişim durumu gösterilir. Müşteri sayfasına işletme girişi bağlantısı eklenmez.

## Mevcut prototip

İşletme girişi Sites/ChatGPT üzerinden yapılır. `/signin-with-chatgpt` ve `/signout-with-chatgpt` yollarını platform yönetir. Yerel geliştirmede test hesabı taklidi bulunur; bu gerçek üretim kimliği değildir.

Giriş yapmak işletme üyeliği anlamına gelmez. Üyelik ve rol sunucuda ayrıca kontrol edilir. Kullanıcı kimlikleri mevcut Site'ye özgüdür.

## Bağımsız oturum profilinde çalışan ekranlar

`/giris`, `/kayit`, `/eposta-dogrulama` ve onay isteyen `/cikis` ortak sade arayüzle çalışır. Doğrulama zorunludur; kayıt olmak tek başına işletme erişimi sağlamaz. Davet dönüş yolu kayıt/doğrulama boyunca korunur. Hatalar Türkçedir; sağlayıcının ham iç hata metni gösterilmez. Çıkış ancak kullanıcı düğmeye bastığında POST ile gerçekleşir.

Bu ekranlar ayrı yerel oturum build'inde gerçek Better Auth API'sine bağlandı. Normal Sites build'inde mevcut giriş korunur; e-posta yolları o ortamda etkin olmadığını açıklar. `AVLU_AUTH_MODE` yalnızca build zamanı arayüz seçer; tek başına sunucu kimliğini değiştirmez.

Edge/Chromium mobil boyut ve davetten panele kadar akış geçti. Gerçek mail, parola kurtarma, kalıcı anahtar/HTTPS ve üretim migration'ı halen açık. Ayrı sağlayıcı eşleme katmanı MVP zorunluluğu değil; [[15 - Hedef Mimari ve Ilk Surum]] içindeki sade kapsam geçerli.

Çıkışlar: [[S03 - Isletme Bildirimleri]], [[S06 - Platform Yonetimi]], [[S08 - Davet Kabul]].
