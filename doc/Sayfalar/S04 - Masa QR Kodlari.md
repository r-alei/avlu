---
type: page
status: prototype
tags: [avlu, sayfa, isletme]
---
# S04 — Masa QR kodları

Üst: [[07 - Sayfa Haritasi]] · Konum: [[S03 - Isletme Bildirimleri]] içindeki QR sekmesi.

**Ayrı bir URL yoktur.** İşletme sahibi ve şube yöneticisine açıktır; personel QR API'sine erişemez.

## Ekran ve işlemler

Şubenin masa kartları, kafe/şube adı, QR görüntüsü, PNG indirme, masa bağlantısı kopyalama, müşteri ekranını açma ve yazdırma.

QR sayısı şube kurulumundan gelir; mevcut sınır 1–200 masadır. Yeni link `/q/{kod}` biçimindedir. Tekrar üretim, var olan masa kodlarını değiştirmeden eksikleri tamamlar.

## Kontroller

Her kod doğru [[S01 - Musteri Bildirimi]] ve masayı açmalı. QR yalnızca hangi masadan gelindiğini önerir; müşteri paylaşmayı seçmezse masa bildirime kaydedilmez. Eski `/?qr=...` bağlantıları korunur.

Kaynak: `app/ui/admin.tsx`, `app/lib/qr.ts`, `/api/admin/qr`.
