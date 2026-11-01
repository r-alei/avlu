import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {chromium} from 'playwright';

const base=process.env.TEST_ORIGIN||'http://127.0.0.1:5173';
const dbPath=process.env.AVLU_DB_PATH||'data/avlu.sqlite';
const suffix=randomBytes(6).toString('hex');
const email='ui-'+suffix+'@example.test';
let password=randomBytes(24).toString('hex');
const nextPassword=randomBytes(24).toString('hex');
const token=randomBytes(32).toString('hex');
const qrCode=randomBytes(16).toString('hex');
const branch='ui-branch-'+suffix,organization='ui-org-'+suffix;
const output=path.resolve(process.env.TEST_OUTPUT_DIR||'outputs/auth-ui');
const errors=[];
let verificationURL='',resetURL='',browser,page;
const redact=value=>String(value).replaceAll(password,'[password]').replaceAll(nextPassword,'[password]').replaceAll(token,'[invite]').replaceAll(verificationURL||'__unused__','[verification-url]').replaceAll(resetURL||'__unused__','[reset-url]').replace(/[A-Za-z0-9_-]{32,}/g,'[redacted]');
const quote=value=>"'"+String(value).replaceAll("'","''")+"'";
function sql(command){
 const db=new DatabaseSync(dbPath);
 try{
  db.exec('PRAGMA busy_timeout = 5000;');
  if(/^\s*SELECT\b/i.test(command))return db.prepare(command).all().map(r=>({...r}));
  db.exec(command);
  return [];
 }finally{db.close();}
}
try{
 const ready=await fetch(base+'/',{signal:AbortSignal.timeout(10000)});
 assert.equal(ready.status,200);
 browser=await chromium.launch({headless:true,...(process.platform==='win32'?{channel:'msedge'}:{})});
 const context=await browser.newContext({viewport:{width:390,height:844}});
 page=await context.newPage();
 page.setDefaultTimeout(8000);
 page.on('pageerror',error=>errors.push(redact(error.message)));
 for(const [route,title] of [['giris','Giriş yap'],['kayit','Hesap oluştur'],['eposta-dogrulama','E-postanı doğrula'],['parola-sifirla','Parola sıfırla'],['cikis','Çıkış yap']]) {
  for(const query of ['return_to=/isletme&return_to=/','email=first%40example.test&email=second%40example.test','return_to=/isletme&return_to=/&email=first%40example.test&email=second%40example.test']) {
   const response=await page.goto(base+'/'+route+'?'+query);
   assert.equal(response.status(),200,'Repeated query parameters must render '+route);
   await page.getByRole('heading',{level:1,name:title,exact:true}).waitFor();
   const emailInput=page.getByLabel(/^(E-posta|E-posta veya kullanıcı adı)$/);
   if(route==='cikis') assert.equal(await emailInput.count(),0,'Logout has no email field');
   else assert.equal(await emailInput.inputValue(),'','Repeated email values must not prefill '+route);
   assert.deepEqual(errors,[],'Repeated query parameters must not cause browser errors on '+route);
  }
 }
 console.log('PASS: repeated return_to and email parameters render all four auth routes without prefilled email or uncaught browser errors.');
 await page.goto(base+'/giris');
 await page.getByRole('heading',{name:'Giriş yap',exact:true}).waitFor();
 await mkdir(output,{recursive:true});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Mobile horizontal overflow');
 await page.getByLabel(/^(E-posta|E-posta veya kullanıcı adı)$/).focus();
 await page.keyboard.press('Tab');
 assert.ok(await page.getByLabel('Parola',{exact:true}).evaluate(element=>document.activeElement===element),'Keyboard order: email -> password');
 await page.screenshot({path:path.join(output,'login-mobile.png'),fullPage:true});
 console.log('PASS: real mobile login rendering, keyboard order and no horizontal overflow.');

 const now=Date.now();
 sql(`INSERT INTO organizations (id,name,slug,created_at) VALUES (${quote(organization)},'UI Test Cafe',${quote('ui-'+suffix)},${now}); INSERT INTO branches (id,organization_id,name,slug,table_count,created_at) VALUES (${quote(branch)},${quote(organization)},'Merkez','merkez',1,${now}); INSERT INTO branding (organization_id,primary_color,background_color,updated_at) VALUES (${quote(organization)},'#a52d51','#3f1d31',${now}); INSERT INTO organization_plans (organization_id,plan,plan_until,updated_at) VALUES (${quote(organization)},'premium',NULL,${now}); INSERT INTO qr_links (code,cafe_id,table_number,created_at) VALUES (${quote(qrCode)},${quote(branch)},1,${now}); INSERT INTO invitations (id,token_hash,organization_id,scope,role,email,created_by,created_at,expires_at) VALUES (${quote('ui-invite-'+suffix)},${quote(createHash('sha256').update(token).digest('hex'))},${quote(organization)},'*','owner',${quote(email)},'ui-test-fixture',${now},${now+3600000});`);
 await page.goto(base+'/davet#'+token);
 await page.getByRole('link',{name:'E-posta ile giriş yap',exact:true}).click();
 await page.waitForURL(url=>url.pathname==='/giris');
 await page.getByRole('link',{name:'Hesap oluştur',exact:true}).click();
 await page.waitForURL(url=>url.pathname==='/kayit');
 await page.getByLabel('Ad',{exact:true}).fill('Deneme Kullanıcısı');
 await page.getByLabel('Kullanıcı adı',{exact:true}).fill('ui_'+suffix);
 await page.getByLabel(/^(E-posta|E-posta veya kullanıcı adı)$/).fill(email);
 await page.getByLabel('Parola',{exact:true}).fill(password);
 await page.getByRole('button',{name:'Hesap oluştur',exact:true}).click();
 await page.waitForURL(url=>url.pathname==='/eposta-dogrulama');
 await page.getByRole('link',{name:'Girişe dön',exact:true}).click();
 await page.getByLabel('Parola',{exact:true}).fill(password);
 await page.getByRole('button',{name:'Giriş yap',exact:true}).click();
 await page.getByRole('alert').filter({hasText:'Önce e-posta adresini doğrula.'}).waitFor();
 await page.getByRole('link',{name:'E-postanı doğrula',exact:true}).click();
 await page.getByRole('button',{name:'Bağlantıyı yeniden gönder',exact:true}).click();
 await page.getByRole('status').filter({hasText:'E-postanı kontrol et.'}).waitFor();
 const cooldownButton=page.getByRole('button',{name:/Tekrar göndermek için \d+ sn/});
 await cooldownButton.waitFor();
 assert.ok(await cooldownButton.isDisabled(),'resend button must wait before the next email');
 const mail=sql('SELECT url FROM local_mail WHERE email='+quote(email));
 assert.equal(mail.length,1);
 verificationURL=mail[0].url;
 assert.equal(new URL(verificationURL).origin,base);
 await page.goto(verificationURL);
 await page.waitForURL(url=>url.pathname==='/giris');
 await page.getByRole('status').filter({hasText:'E-posta adresin doğrulandı.'}).waitFor();
 await page.getByLabel(/^(E-posta|E-posta veya kullanıcı adı)$/).fill(email);
 await page.getByLabel('Parola',{exact:true}).fill(randomBytes(24).toString('hex'));
 await page.getByRole('button',{name:'Giriş yap',exact:true}).click();
 await page.getByRole('alert').filter({hasText:'E-posta, kullanıcı adı veya parola hatalı.'}).waitFor();
 await page.getByLabel('E-posta veya kullanıcı adı',{exact:true}).fill('UI_'+suffix);
 await page.getByLabel('Parola',{exact:true}).fill(password);
 await page.getByRole('button',{name:'Giriş yap',exact:true}).click();
 await page.waitForURL(url=>url.pathname==='/davet');
 await page.getByRole('button',{name:'Daveti kabul et',exact:true}).click();
 await page.waitForURL(url=>url.pathname==='/isletme'&&url.searchParams.get('sube')===branch);
 await page.getByRole('heading',{name:/\/ Bildirimler$/}).waitFor();
 await page.getByRole('heading',{name:'Henüz bir bildirim yok.',exact:true}).waitFor();
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('avlu.invite')),null);
 await page.setViewportSize({width:1280,height:900});
 await page.screenshot({path:path.join(output,'invited-cafe-panel.png'),fullPage:true});
 console.log('PASS: invitation -> signup -> unverified rejection -> resend -> verification -> login -> invitation acceptance -> cafe panel.');

 await page.getByRole('link',{name:'Çıkış yap',exact:true}).click();
 await page.waitForURL(url=>url.pathname==='/cikis');
 assert.equal((await context.request.get(base+'/api/admin/feedback?branchId='+branch)).status(),200,'GET logout screen must not change session');
 await page.getByRole('button',{name:'Çıkış yap',exact:true}).click();
 await page.waitForURL(url=>url.pathname==='/isletme');
 await page.getByRole('heading',{name:'İşletme girişi',exact:true}).waitFor();
 assert.equal((await context.request.get(base+'/api/admin/feedback?branchId='+branch)).status(),401);
 console.log('PASS: explicit logout and subsequent protected API denial.');

 await page.goto(base+'/parola-sifirla?error=INVALID_TOKEN');
 await page.getByRole('alert').filter({hasText:'Sıfırlama bağlantısı geçersiz veya süresi dolmuş.'}).waitFor();
 await page.goto(base+'/giris');
 await page.getByRole('link',{name:'Parolamı unuttum',exact:true}).click();
 await page.waitForURL(url=>url.pathname==='/parola-sifirla');
 await page.getByRole('heading',{name:'Parola sıfırla',exact:true}).waitFor();
 await page.getByLabel(/^(E-posta|E-posta veya kullanıcı adı)$/).fill(email);
 await page.getByRole('button',{name:'Sıfırlama bağlantısı gönder',exact:true}).click();
 await page.getByRole('status').filter({hasText:'Sıfırlama bağlantısı için e-postanı kontrol et.'}).waitFor();
 const resetMail=sql('SELECT url FROM local_mail WHERE email='+quote(email));
 assert.equal(resetMail.length,1);
 resetURL=resetMail[0].url;
 assert.equal(new URL(resetURL).origin,base);
 await page.goto(resetURL);
 await page.waitForURL(url=>url.pathname==='/parola-sifirla'&&Boolean(url.searchParams.get('token')));
 await page.getByRole('heading',{name:'Yeni parola belirle',exact:true}).waitFor();
 await page.getByLabel('Parola',{exact:true}).fill(nextPassword);
 await page.getByRole('button',{name:'Parolayı güncelle',exact:true}).click();
 await page.waitForURL(url=>url.pathname==='/giris');
 await page.getByRole('status').filter({hasText:'Parolan güncellendi. Giriş yapabilirsin.'}).waitFor();
 await page.getByLabel(/^(E-posta|E-posta veya kullanıcı adı)$/).fill(email);
 await page.getByLabel('Parola',{exact:true}).fill(nextPassword);
 await page.getByRole('button',{name:'Giriş yap',exact:true}).click();
 await page.waitForURL(url=>url.pathname==='/isletme');
 await page.getByRole('heading',{name:/\/ Bildirimler$/}).waitFor();
 password=nextPassword;
 console.log('PASS: password reset request -> callback token -> password update -> login with new password.');

 for(const unsafeReturn of ['https://foreign.test','/a/..//example.org']){
  await page.goto(base+'/giris?return_to='+encodeURIComponent(unsafeReturn));
  assert.equal(new URL(await page.getByRole('link',{name:'Hesap oluştur',exact:true}).getAttribute('href'),base).searchParams.get('return_to'),'/');
  await page.getByLabel(/^(E-posta|E-posta veya kullanıcı adı)$/).fill(email);
  await page.getByLabel('Parola',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Giriş yap',exact:true}).click();
  await page.waitForURL(url=>url.origin===base&&url.pathname==='/');
  await page.getByRole('heading',{level:1,name:/Küçük bir not/}).waitFor();
  await page.goto(base+'/cikis?return_to='+encodeURIComponent(unsafeReturn));
  assert.equal(await page.getByRole('link',{name:'Vazgeç',exact:true}).getAttribute('href'),'/');
  await page.getByRole('button',{name:'Çıkış yap',exact:true}).click();
  await page.waitForURL(url=>url.origin===base&&url.pathname==='/');
  await page.getByRole('heading',{level:1,name:/Küçük bir not/}).waitFor();
 }
 assert.equal((await page.goto(base+'/k/ui-'+suffix+'/merkez')).status(),404,'Predictable branch slug URLs must return 404');
 const missingQrResponse=await fetch(base+'/api/feedback',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({branchId:branch,shareTable:false,category:'Genel',message:'[UI TEST] QR olmadan mesaj',token:randomBytes(32).toString('hex')})});
 assert.equal(missingQrResponse.status,404,'Feedback without a valid 32-hex qrCode must be rejected with 404');
 await page.goto(base+'/q/'+qrCode);
 await page.getByRole('heading',{level:1,name:/Söylemek istediğiniz/}).waitFor();
 const customerAccessLinks=await page.locator('a[href]').evaluateAll(links=>links.map(link=>new URL(link.href).pathname).filter(path=>/^\/(?:giris|kayit|eposta-dogrulama|parola-sifirla|cikis|davet|isletme|yonetim|platform)(?:\/|$)/.test(path)));
 assert.deepEqual(customerAccessLinks,[],'Customer screen must not link to auth, business or platform routes');
 const conflictToken=randomBytes(32).toString('hex');
 const raceToken=randomBytes(32).toString('hex');
 const raceResponses=await Promise.all([
  fetch(base+'/api/feedback',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({branchId:branch,qrCode,shareTable:false,category:'Genel',message:'[UI TEST] Yarış mesajı A',token:raceToken})}),
  fetch(base+'/api/feedback',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({branchId:branch,qrCode,shareTable:false,category:'Genel',message:'[UI TEST] Yarış mesajı B',token:raceToken})}),
 ]);
 assert.deepEqual(raceResponses.map(r=>r.status).sort(),[201,409],'Concurrent different payloads with the same token must return 201 and 409');
 const seedResponse=await fetch(base+'/api/feedback',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({branchId:branch,qrCode,shareTable:false,category:'Genel',message:'[UI TEST] Kaydedilen ilk mesaj.',token:conflictToken})});
 assert.equal(seedResponse.status,201);
 await page.goto(base+'/q/'+qrCode);
 await page.evaluate(([branchId,savedToken])=>sessionStorage.setItem('avlu.pending.'+branchId,savedToken),[branch,conflictToken]);
 await page.getByLabel('Mesajınız',{exact:true}).fill('[UI TEST] Değiştirilmiş yeni mesaj.');
 await page.getByRole('button',{name:/Ekibe ilet/}).click();
 await page.getByRole('alert').filter({hasText:'Bu gönderim anahtarı daha önce kullanıldı.'}).waitFor();
 assert.equal(await page.evaluate(branchId=>sessionStorage.getItem('avlu.pending.'+branchId),branch),conflictToken,'409 must not blindly reset pending token');
 assert.equal(await page.getByRole('link',{name:'Mevcut bildirimi takip et',exact:true}).getAttribute('href'),'/takip#'+conflictToken);
 await page.getByRole('link',{name:'Mevcut bildirimi takip et',exact:true}).click();
 await page.waitForURL(url=>url.pathname==='/takip'&&url.hash==='#'+conflictToken);
 await page.getByText('[UI TEST] Kaydedilen ilk mesaj.',{exact:true}).waitFor();
 assert.equal(await page.evaluate(branchId=>sessionStorage.getItem('avlu.pending.'+branchId),branch),null);
 await page.goto(base+'/q/'+qrCode);
 await page.evaluate(([branchId,savedToken])=>sessionStorage.setItem('avlu.pending.'+branchId,savedToken),[branch,conflictToken]);
 await page.getByLabel('Mesajınız',{exact:true}).fill('[UI TEST] Değiştirilmiş yeni mesaj.');
 await page.getByRole('button',{name:/Ekibe ilet/}).click();
 await page.getByRole('alert').filter({hasText:'Bu gönderim anahtarı daha önce kullanıldı.'}).waitFor();
 await page.getByRole('button',{name:'Yeni bildirim başlat',exact:true}).click();
 const rotatedToken=await page.evaluate(branchId=>sessionStorage.getItem('avlu.pending.'+branchId),branch);
 assert.ok(rotatedToken&&rotatedToken!==conflictToken,'Explicit new submission must rotate pending token');
 assert.equal(await page.evaluate(()=>sessionStorage.getItem('avlu.last-token')),conflictToken,'Previous token stays in last-token');
 await page.getByRole('button',{name:/Ekibe ilet/}).click();
 await page.waitForURL(url=>url.pathname==='/takip'&&url.hash==='#'+rotatedToken);
 await page.getByRole('heading',{name:'Mesajınız iletildi.',exact:true}).waitFor();
 const statusLogin=await context.request.post(base+'/api/auth/sign-in/email',{headers:{Origin:base},data:{email,password}});
 assert.equal(statusLogin.status(),200,'Status test login');
 await page.setViewportSize({width:390,height:844});
 await page.goto(base+'/isletme?sube='+encodeURIComponent(branch));
 await page.getByRole('heading',{level:1,name:/\/ Bildirimler$/}).waitFor();
 await page.locator('.message-row').filter({hasText:'[UI TEST] Değiştirilmiş yeni mesaj.'}).click();
 const card=page.locator('.feedback-card').filter({hasText:'[UI TEST] Değiştirilmiş yeni mesaj.'});
 const detail=page.getByRole('region',{name:'Bildirim',exact:true});
 await detail.waitFor();
 await detail.getByRole('button',{name:'İlgileniyorum',exact:true}).click();
 const toast=page.getByRole('status').filter({hasText:'İlgileniliyor olarak işaretlendi.'});await toast.waitFor();
 const toastBox=await toast.boundingBox();const viewportSize=page.viewportSize();
 assert.ok(Math.abs(toastBox.y+toastBox.height/2-viewportSize.height/2)<40&&Math.abs(toastBox.x+toastBox.width/2-viewportSize.width/2)<40,'Status notice appears in the middle of the screen');
 await detail.getByRole('button',{name:'Çözüm bildir',exact:true}).waitFor();
 await detail.getByRole('button',{name:'Çözüm bildir',exact:true}).click();
 const sheet=page.getByRole('region',{name:'Sorun çözüldü mü?',exact:true});
 await sheet.waitFor();
 await page.keyboard.press('Escape');
 await detail.waitFor();
 await detail.getByRole('button',{name:'Çözüm bildir',exact:true}).click();
 await sheet.getByLabel('Çözüm mesajı',{exact:true}).fill('Ekibimiz sorunu giderdi. Teşekkür ederiz.');
 await sheet.getByRole('button',{name:'Çözüldü olarak bildir',exact:true}).click();
 await sheet.waitFor({state:'hidden'});
 const success=page.getByRole('dialog',{name:'Çözüm iletildi.',exact:true});
 await success.waitFor();
 assert.equal(await page.getByRole('region',{name:'Bildirim',exact:true}).count(),0,'Resolution closes the detail');
 assert.ok(await success.getByRole('button',{name:'Tamam',exact:true}).isVisible());
 await success.waitFor({state:'hidden'});
 assert.equal(await page.getByRole('dialog').count(),0,'Success closes automatically without another click');
 const tracked=(await (await context.request.get(base+'/api/feedback',{headers:{'x-feedback-token':rotatedToken}})).json()).item;
 assert.equal(tracked.status,2);assert.equal(tracked.reply,'Ekibimiz sorunu giderdi. Teşekkür ederiz.');
 await card.locator('.message-row').focus();await page.keyboard.press('Enter');
 await detail.waitFor();
 assert.equal(await detail.getByRole('button',{name:'Çözüm bildir',exact:true}).count(),0,'Resolved item has no update action');
 await page.keyboard.press('Escape');
 console.log('PASS: split reading pane, progress, cancel, resolution, auto-close and customer tracking.');
 const pagingNow=Date.now()+10000;
 for(let index=0;index<14;index++)sql('INSERT INTO feedback (id,cafe_id,token_hash,category,message,table_number,status,reply,created_at,updated_at) VALUES ('+[quote('paging-'+branch+'-'+index),quote(branch),quote('paging-token-'+branch+'-'+index),quote('Genel'),quote('[PAGING TEST] Bildirim '+index),'NULL',index===13?1:0,quote(''),index===12?1:pagingNow-index,index===12?1:pagingNow-index].join(',')+');');
 await page.reload();
 await page.locator('.message-row').filter({hasText:'[PAGING TEST] Bildirim 0'}).waitFor();
 const total=(await (await context.request.get(base+'/api/admin/feedback?branchId='+encodeURIComponent(branch))).json()).items.length;
 assert.ok(total>6);assert.equal(await page.locator('.feedback-card').count(),total,'Every message is listed; no pagination');
 assert.equal(await page.getByRole('navigation',{name:'Bildirim sayfaları'}).count(),0,'Pagination is removed');
 assert.equal(await page.locator('.stat-grid,.feedback-card .tag,.feedback-card .status-label').count(),0,'No counter or category chips');
 const filters=page.getByRole('group',{name:'Bildirim filtresi'});
 await filters.getByRole('button',{name:/^Çözülen/}).click();
 assert.ok((await page.locator('.feedback-card').evaluateAll(cards=>cards.map(card=>card.dataset.status))).every(status=>status==='2'),'Resolved filter shows only resolved messages');
 await filters.getByRole('button',{name:/^Çözülmemiş/}).click();
 assert.ok((await page.locator('.feedback-card').evaluateAll(cards=>cards.map(card=>card.dataset.status))).every(status=>status!=='2'),'Unresolved filter hides resolved messages');
 await filters.getByRole('button',{name:/^Okunmamış/}).click();
 assert.ok(await page.locator('.feedback-card[data-unread]').count()>0&&await page.locator('.feedback-card:not([data-unread])').count()===0,'Unread filter shows only unread messages');
 await filters.getByRole('button',{name:/^Tümü/}).click();
 await page.locator('.message-row').filter({hasText:'[PAGING TEST] Bildirim 0'}).waitFor();
 for(const viewport of [{width:390,height:844},{width:360,height:667},{width:1280,height:900},{width:1280,height:720}]){
   await page.setViewportSize(viewport);
   const fit=await filters.evaluate(group=>{const box=group.getBoundingClientRect();return [...group.querySelectorAll('button')].every(button=>{const r=button.getBoundingClientRect();const range=document.createRange();range.selectNodeContents(button.firstChild);const text=range.getBoundingClientRect();return r.left>=box.left-1&&r.right<=box.right+1&&text.left>=r.left&&text.right<=r.right;});});
   assert.ok(fit,'All four filters fit at '+viewport.width+'px');
   const scroll=await page.locator('.inbox-grid').evaluate(list=>({overflow:getComputedStyle(list).overflowY,scrollable:list.scrollHeight>list.clientHeight}));
   assert.equal(scroll.overflow,'auto');
   const layout=await page.locator('.feedback-card').evaluateAll(cards=>cards.map(card=>card.getBoundingClientRect().x));
   assert.ok(layout.every(x=>Math.abs(x-layout[0])<1),'Single column');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollHeight<=innerHeight+1),'Only the list scrolls, not the page');
 }
 await page.locator('.feedback-card').last().scrollIntoViewIfNeeded();
 assert.ok(await page.locator('.feedback-card').last().isVisible(),'The last message is reachable by scrolling');
 const textStyle=await page.locator('.message-preview').first().evaluate(e=>({size:getComputedStyle(e).fontSize,color:getComputedStyle(e).color}));
 assert.equal(textStyle.size,'15px');
 assert.equal(await page.locator('.new-signal').first().evaluate(e=>getComputedStyle(e).animationName),'new-note-pulse');
 await page.emulateMedia({reducedMotion:'reduce'});
 assert.equal(await page.locator('.new-signal').first().evaluate(e=>getComputedStyle(e).animationName),'none');
 await page.emulateMedia({reducedMotion:'no-preference'});
 const allStatuses=await page.locator('.feedback-card').evaluateAll(cards=>cards.map(card=>Number(card.dataset.status)));
 const allMessages=await page.locator('.message-preview').allTextContents();
 assert.ok(allStatuses.every((status,index)=>index===0||status>=allStatuses[index-1]),'Pending messages stay above progress and resolved messages');
 assert.ok(allMessages.indexOf('[PAGING TEST] Bildirim 12')<allMessages.indexOf('[PAGING TEST] Bildirim 13'),'Old pending precedes newer in-progress');
 console.log('PASS: full scrollable list on four viewports, filters fit, pending-first order, removed clutter and reduced-motion support.');
 assert.equal(await page.getByRole('button',{name:'Bildirimleri yenile'}).count(),0,'Manual refresh is removed');
 const logoutStyle=await page.getByRole('link',{name:'Çıkış yap',exact:true}).evaluate(e=>({border:getComputedStyle(e).borderTopWidth,height:e.getBoundingClientRect().height}));
 assert.equal(logoutStyle.border,'1px');assert.ok(logoutStyle.height>=36,'Logout has a proper button target');
 if(process.env.AVLU_TEST_RUST==='1'){
   await page.getByRole('button',{name:'Masa QR kodları',exact:true}).click();
   await page.getByLabel('Toplam masa sayısı',{exact:true}).fill('16');
   await page.getByRole('button',{name:'QR kodlarını güncelle',exact:true}).click();
   await page.getByRole('status').filter({hasText:'Masa QR kodları hazır.'}).waitFor();
   assert.equal(await page.locator('.qr-card').count(),16,'The QR page grows past twelve tables');
   assert.equal(await page.locator('.qr-artwork-template').count(),16,'Each table uses the selected artwork');
   assert.equal(await page.locator('.qr-artwork-table').first().textContent(),'MASA 01');
   assert.equal(await page.locator('.qr-artwork-table').last().textContent(),'MASA 16','The artwork table number matches the real table');
   assert.equal(await page.locator('.qr-artwork-code').count(),16,'Each artwork contains its real QR image');
   const qrsBefore=await context.request.get(base+'/api/admin/qr?branchId='+branch);const qrData=await qrsBefore.json();
   assert.equal(qrData.tableCount,16);assert.equal(qrData.items[0].code,qrCode,'Existing printed QR is preserved');
   for(const tableCount of [15,201,0,16.5])assert.equal((await context.request.post(base+'/api/admin/qr?branchId='+branch,{headers:{Origin:base},data:{tableCount}})).status(),400,'Reject invalid count or removal of existing tables');
   assert.equal((await context.request.post(base+'/api/admin/qr?branchId='+branch,{headers:{Origin:base},data:{tableCount:16}})).status(),200);
   const again=await context.request.get(base+'/api/admin/qr?branchId='+branch);assert.deepEqual((await again.json()).items,qrData.items,'Repeated generation keeps the same codes');
   sql(`UPDATE memberships SET role='staff' WHERE user_id IN (SELECT id FROM auth_users WHERE email=${quote(email)}) AND organization_id=${quote(organization)}`);
   assert.equal((await context.request.post(base+'/api/admin/qr?branchId='+branch,{headers:{Origin:base},data:{tableCount:17}})).status(),403,'Staff cannot add tables');
   console.log('PASS: increasing tables past twelve preserves QR links; invalid counts, repeat requests and staff access checked.');
 }


 if(process.env.AVLU_TEST_RUST==='1') {
   sql(`DELETE FROM auth_usernames WHERE user_id IN (SELECT id FROM auth_users WHERE email=${quote(email)})`);
   for(const skip of [true,false]) {
     await page.goto(base+'/cikis');
     await page.getByRole('button',{name:'Çıkış yap',exact:true}).click();
     await page.waitForURL(url=>url.pathname==='/isletme');
     await page.goto(base+'/giris');
     await page.getByLabel('E-posta veya kullanıcı adı',{exact:true}).fill(email);
     await page.getByLabel('Parola',{exact:true}).fill(password);
     await page.getByRole('button',{name:'Giriş yap',exact:true}).click();
     await page.getByRole('heading',{name:'Kullanıcı adını seç',exact:true}).waitFor();
     assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Username setup has no horizontal overflow');
     if(skip) await page.getByRole('link',{name:'Şimdilik e-postayla devam et',exact:true}).click();
     else {
       await page.getByLabel('Kullanıcı adı',{exact:true}).fill('legacy_'+suffix);
       await page.getByRole('button',{name:'Kaydet ve devam et',exact:true}).click();
     }
     await page.waitForURL(url=>url.pathname==='/isletme');
     await page.getByRole('heading',{name:/\/ Bildirimler$/}).waitFor();
   }
   await page.goto(base+'/cikis');
   await page.getByRole('button',{name:'Çıkış yap',exact:true}).click();
   await page.waitForURL(url=>url.pathname==='/isletme');
   await page.goto(base+'/giris');
   await page.getByLabel('E-posta veya kullanıcı adı',{exact:true}).fill('LEGACY_'+suffix);
   await page.getByLabel('Parola',{exact:true}).fill(password);
   await page.getByRole('button',{name:'Giriş yap',exact:true}).click();
   await page.waitForURL(url=>url.pathname==='/isletme');
   await page.getByRole('heading',{name:/\/ Bildirimler$/}).waitFor();
   console.log('PASS: legacy email login, optional username setup, preserved cafe access and subsequent username login.');
 }
 assert.deepEqual(errors,[],'Uncaught browser JavaScript errors');
 await writeFile(path.join(output,'report.json'),JSON.stringify({passed:true,browser:'Chromium/Edge',scope:['repeated query parameters','mobile form','keyboard order','signup','verification-required','resend','verified login','wrong password','invite continuity','logout','redirect safety','customer access-link absence','submission 409 recovery','concurrent token conflict','direct status selection','status color distinction'],pageErrors:errors,screenshots:['login-mobile.png','invited-cafe-panel.png'],limitations:['verification delivery is private local sink, not real email','no production migration or account transfer']},null,2));
 console.log('PASS: unsafe destination stays on-site; customer 409 recovery and concurrent token race verified; no uncaught browser errors.');
} catch(error){
 const alerts=await page?.locator('[role="alert"]').allTextContents().catch(()=>[]);
 console.error('At URL:', redact(page?.url?.()||'unknown'), 'Alerts:', alerts, redact(error instanceof Error?error.message:error));
 process.exitCode=1;
} finally {
 try{sql(`DELETE FROM feedback_events WHERE feedback_id IN (SELECT id FROM feedback WHERE cafe_id=${quote(branch)}); DELETE FROM feedback WHERE cafe_id=${quote(branch)}; DELETE FROM qr_links WHERE cafe_id=${quote(branch)}; DELETE FROM invitations WHERE organization_id=${quote(organization)}; DELETE FROM memberships WHERE organization_id=${quote(organization)}; DELETE FROM organization_plans WHERE organization_id=${quote(organization)}; DELETE FROM branding WHERE organization_id=${quote(organization)}; DELETE FROM branches WHERE id=${quote(branch)}; DELETE FROM organizations WHERE id=${quote(organization)}; DELETE FROM auth_users WHERE email=${quote(email)}; DELETE FROM local_mail WHERE email=${quote(email)};`);}catch{}
 await browser?.close();
}
