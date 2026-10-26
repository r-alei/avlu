---
type: page
status: prototype
tags: [avlu, sayfa, isletme]
---
# S05 — Ekip ve ayarlar

Üst: [[07 - Sayfa Haritasi]] · Konum: [[S03 - Isletme Bildirimleri]] içindeki ekip/ayar sekmesi.

**Ayrı bir URL yoktur.** Personel bu sekmeyi görmez.

## İşletme sahibi

Kafe adı, logo, buton/zemin rengi, ek şube kurulumu, ekip listesi ve davet oluşturma. Başka işletmelerin ayarlarını yönetemez.

## Şube yöneticisi

Yalnızca kendi şubesindeki ekip/davet kapsamı. Personel davet edebilir ve personel yetkisini kaldırabilir; kendine sahiplik veya başka şubeye erişim veremez.

## Ortak davranış

Davet rol/e-posta/şube bilgisiyle oluşturulur; kopyalanabilir bağlantı [[S08 - Davet Kabul]] ekranını açar. Otomatik e-posta gönderimi yoktur. Kullanılmamış davet iptal edilebilir. Son işletme sahibi kaldırılamaz.

Logo PNG/JPEG/WebP, en fazla 256 KB ve 2048×2048. Buton renginin beyaz yazı kontrastı doğrulanır. Yeni şube masa sayısıyla birlikte QR'larını oluşturur.

Kaynak: `app/ui/management.tsx`, `/api/team`, `/api/invitations`, marka/şube/logo API'leri. Yetki: [[06 - Veri Modeli ve Erisim]].
