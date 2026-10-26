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

## Sonraki ürün kararı

Nihai giriş yöntemi seçilmedi. Bağımsız hesap/giriş, davet kabulü ve mevcut kimliklerin eşlenmesi [[11 - Urun Sahipligi ve Gecis]] kapsamında planlanacak. Bu sayfayı yeni sohbette sadece görünüm değiştirerek “bağımsızlaştırma” olarak değerlendirme.

Çıkışlar: [[S03 - Isletme Bildirimleri]], [[S06 - Platform Yonetimi]], [[S08 - Davet Kabul]].
