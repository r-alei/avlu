---
type: page
status: prototype
tags: [avlu, sayfa, platform]
---
# S07 — Yeni kafe kurulumu

Üst: [[07 - Sayfa Haritasi]] · Konum: [[S06 - Platform Yonetimi]] içinde açılan form.

**Ayrı bir URL yoktur.** Kafeler şimdilik platform yöneticisi tarafından açılır; herkese açık kayıt yoktur.

## Girdiler

Kafe adı/adres kimliği, ilk şube adı/adres kimliği, masa sayısı, sahip e-postası, buton rengi, zemin rengi ve isteğe bağlı logo.

## Çıktılar

İşletme + ilk şube + marka ayarları + masa QR'ları + sahip daveti. Müşteri adresi `/k/{isletme}/{sube}` olur. Kafe açmak kod değişikliği gerektirmez.

Ana kayıtlar bir veritabanı işlemiyle oluşturulur. Logo ayrı yüklenir; logo hatası kafenin kaydını silmez. Tekrar kafe oluşturmak yerine mevcut kayıttan logo düzeltilebilir.

## Kabul koşulları

Adres çakışması, geçersiz e-posta/renk/masa sayısı ve logo sınırları anlaşılır hata vermeli. Davet yalnızca sahibin hedef hesabında kabul edilebilmeli. Kafe başarıyla açılınca [[S08 - Davet Kabul]] ile katılım sağlanmalı.

Kaynak: `app/ui/platform.tsx`, `/api/platform/organizations`, `/api/logo/{organizationId}`.
