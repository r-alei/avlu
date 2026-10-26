# Avlu — müşterinin sesi

Tek kafe pilotu: anonim bildirim, gizli bağlantıyla takip, yetkili işletme paneli ve 12 masaya özel indirilebilir/yazdırılabilir QR kodları.

## Yerel geliştirme

Node 22.13+ gereklidir. Sites bağımlılık kurulum yardımcısını kullanın. `.dev.vars` dosyasına yerel deneme için `ADMIN_EMAIL="seedy@sites.test"` ve rastgele `RATE_LIMIT_SALT` ekleyin; dosya ignore edilir. `npm run dev` başlatır. `/` müşteri, `/takip#<token>` takip, `/isletme` yönetim ekranıdır. `/signin-with-chatgpt?return_to=/isletme` sadece yerel geliştirmede test hesabıyla giriş yapar; bu giriş üretim build'ine dahil edilmez.

Şema değişince `npm run db:generate` kullanılır. İlk build sonrasında SQL dosyalarını sırayla yerel D1'e uygulayın:

```
node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js d1 execute DB --local --config dist/server/wrangler.json --persist-to .wrangler/state --file drizzle/0000_*.sql
```

Wildcard yerine gerçek dosya adını kullanın. Uygulanmış migration'ları tekrar çalıştırmayın. Sites yayımlamada hosted migration'ları uygular; yerel veritabanı ayrı kalır.

## Erişim ve veriler

İlk yayın owner-private Sites erişimi kullanır. Bu nedenle yayındaki müşteri ekranı da platform girişi ister. Gerçek müşterilerin girişsiz QR kullanımı için Site erişiminin açıkça public yapılması gerekir. İşletme API'leri ayrıca sunucuda yetki kontrolü uygular; site public olduğunda da işletme mesajları kamuya açılmaz.

`ADMIN_EMAIL`, platformca doğrulanan e-postası eşleşen ilk yöneticinin Site kullanıcı kimliğini üyelik tablosuna kaydeder. Sonraki erişimler sabit kullanıcı kimliğiyle doğrulanır. D1 sorguları şube kimliğiyle sınırlanır. Bu sürüm tek şubelidir; şube ve personel yönetimi arayüzü içermez.

Müşterinin ismi/e-postası uygulama veritabanına kaydedilmez. Sites ve barındırma katmanının erişim kayıtları ayrı bir konudur. Takip anahtarı URL fragment'inde taşınır, API'ye header olarak gönderilir ve D1'de yalnızca SHA-256 özeti tutulur. Bağlantıya sahip kişi bildirimi görebilir. Anahtar loglanmamalıdır. Aynı token ile yeniden gönderim ikinci kaydı engeller.

Bildirimlerde 500 karakter, isteklerde 8 KB sınır vardır. Honeypot, aynı origin kontrolü ve IP'nin kısa ömürlü tuzlanmış özetine dayanan gönderim sınırı uygulanır. IP yoksa ortak sınırlayıcı kullanılır. Masa numarası yalnızca müşteri seçerse kaydedilir; seçilmemiş masa QR kodu bildirime kaydedilmez. Sabit QR kişinin fiziksel olarak kafede bulunduğunu kanıtlamaz.

Panel ve takip ekranı 5 saniyede bir güncellenir. Yönetim paneli son 500 bildirimi gösterir. Durum değişiklikleri atomik karşılaştırmayla korunur; yönetici kimliği ve değişiklik geçmişi ayrı tabloda tutulur. İçerik HTML olarak yorumlanmaz.

Bu pilot CAPTCHA, push/SMS, otomatik silme, personel atama ve çok işletmeli üyelik yönetimi içermez. Gerçek müşteri pilotu öncesinde işletme adı, veri saklama süresi ve kısa aydınlatma metni işletmeyle netleştirilmelidir.

## Kontroller

`node --experimental-transform-types --test tests/domain.test.mjs` temel alan kurallarını doğrular. TypeScript, production build ve yerel uçtan uca API testi ayrıca çalıştırılır.
