---
type: log
updated: 2026-10-26
tags: [avlu, gunluk]
---
# Çalışma günlüğü

Üst: [[00 - Proje Beyni]]

## 2026-10-26 — Proje beyni ve devir

- Yerel kod, şema, sayfalar ve mevcut dokümanlar incelendi.
- Kullanıcının kendi ürününe sahip olma yönü, eski prototip/yayın yaklaşımından ayrıldı.
- `doc` bağımsız Obsidian kasası olarak hazırlandı.
- Amaç, kararlar, mevcut durum, mimari, veri, API, yol haritası ve açık sorular birbirine bağlandı.
- Uygulama sayfaları ayrı notlara ve görsel akış haritasına eşlendi.
- [[12 - Devir Metni]] yeni sohbet için kopyalanabilir şekilde yazıldı.
- Bu çalışma uygulama kodunu veya yayındaki Site erişimini değiştirmez. Commit/push/yeni yayın yapılması bu çalışmanın kapsamında değildir.

Günlükteki tamamlanma bilgisi, proje beyni dosyalarının oluşturulmasını anlatır; üretim kabul testi yerine geçmez.

## 2026-10-27 — Kaynak sahipliği ve yerel temel

- Kullanıcıya ait `r-alei/avlu` özel deposuna ilk aktarım ve yerel/uzak commit eşleşmesi doğrulandı (`68eb7ee`).
- Hedef mimari ve ilk sürüm önerisi ayrı commit'e alındı (`da9890a`). Alan adı/hesaplar daha sonra kullanıcı tarafından sağlanacak.
- Node 24.18.1 ve npm 11.11.0 ile mevcut bağımlılıklar üzerinde üretim derlemesi geçti.
- Yerel sunucuda müşteri, takip, giriş ekranları ve bağlam API'si HTTP 200 döndü.
- Eski akış ve çok işletmeli API scriptleri geçti. İkinci script kendi test kafelerini temizledi; ilk script yerel `[API TEST]` kayıtları bırakır. Üretim verisine dokunulmadı.
- Tekrarlanabilir `check`, `typecheck`, `test`, `test:api` komutları eklendi. API testleri veri yazdığı için `check` dışında tutuldu.
- Temiz bağımlılık kurulumu, hedef üretim kimliği ve gerçek mobil/tarayıcı kabulü bu tur tamamlanmış sayılmaz.
