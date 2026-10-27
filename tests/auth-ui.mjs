import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {mkdir,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {chromium} from 'playwright';

const base=process.env.TEST_ORIGIN||'http://127.0.0.1:5173';
const isSpike=new URL(base).port==='5175';
const dbPath=process.env.AVLU_DB_PATH||'.wrangler/state/v3/d1/miniflare-D1DatabaseObject/faaf2b0445ab934c3aac48ddf0cdfade8f9bac050be98993748742cdd2cb05fb.sqlite';
const suffix=randomBytes(6).toString('hex');
const email='ui-'+suffix+'@example.test';
let password=randomBytes(24).toString('hex');
const nextPassword=randomBytes(24).toString('hex');
const token=randomBytes(32).toString('hex');
const qrCode=randomBytes(16).toString('hex');
const branch='ui-branch-'+suffix,organization='ui-org-'+suffix;
const output=path.resolve('outputs/auth-ui');
const errors=[];
let verificationURL='',resetURL='',browser,page;
const redact=value=>String(value).replaceAll(password,'[password]').replaceAll(nextPassword,'[password]').replaceAll(token,'[invite]').replaceAll(verificationURL||'__unused__','[verification-url]').replaceAll(resetURL||'__unused__','[reset-url]').replace(/[A-Za-z0-9_-]{32,}/g,'[redacted]');
const quote=value=>"'"+String(value).replaceAll("'","''")+"'";
function sql(command){
 if(isSpike){
  const result=spawnSync(process.execPath,['--import','./scripts/sites-env.mjs','./node_modules/wrangler/bin/wrangler.js','d1','execute','DB','--local','--config','spikes/002-session-auth/sql-tools.wrangler.json','--persist-to','spikes/002-session-auth/.runtime/state','--json','--command',command],{encoding:'utf8',timeout:30000,windowsHide:true});
  assert.equal(result.status,0,'Isolated fixture command failed; output withheld');
  return JSON.parse(result.stdout).flatMap(item=>item.results||[]);
 }
 const db=new DatabaseSync(dbPath);
 try{
  db.exec('PRAGMA busy_timeout = 5000;');
  if(/^\s*SELECT\b/i.test(command))return db.prepare(command).all().map(r=>({...r}));
  db.exec(command);
  return [];
 }finally{db.close();}
}
try{
 if(isSpike){
  const marker=await fetch(base+'/__spike/runtime',{signal:AbortSignal.timeout(10000)});
  assert.equal(marker.status,200);
  assert.equal((await marker.json()).spike,'avlu-session-auth-002');
 }else{
  const ready=await fetch(base+'/',{signal:AbortSignal.timeout(10000)});
  assert.equal(ready.status,200);
 }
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
   const emailInput=page.getByLabel('E-posta',{exact:true});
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
 await page.getByLabel('E-posta',{exact:true}).focus();
 await page.keyboard.press('Tab');
 assert.ok(await page.getByLabel('Parola',{exact:true}).evaluate(element=>document.activeElement===element),'Keyboard order: email -> password');
 await page.screenshot({path:path.join(output,'login-mobile.png'),fullPage:true});
 console.log('PASS: real mobile login rendering, keyboard order and no horizontal overflow.');

 const now=Date.now();
 sql(`INSERT INTO organizations (id,name,slug,created_at) VALUES (${quote(organization)},'UI Test Cafe',${quote('ui-'+suffix)},${now}); INSERT INTO branches (id,organization_id,name,slug,table_count,created_at) VALUES (${quote(branch)},${quote(organization)},'Merkez','merkez',1,${now}); INSERT INTO branding (organization_id,primary_color,background_color,updated_at) VALUES (${quote(organization)},'#a52d51','#3f1d31',${now}); INSERT INTO qr_links (code,cafe_id,table_number,created_at) VALUES (${quote(qrCode)},${quote(branch)},1,${now}); INSERT INTO invitations (id,token_hash,organization_id,scope,role,email,created_by,created_at,expires_at) VALUES (${quote('ui-invite-'+suffix)},${quote(createHash('sha256').update(token).digest('hex'))},${quote(organization)},'*','owner',${quote(email)},'ui-test-fixture',${now},${now+3600000});`);
 await page.goto(base+'/davet#'+token);
 await page.getByRole('link',{name:'E-posta ile giriş yap',exact:true}).click();
 await page.waitForURL(url=>url.pathname==='/giris');
 await page.getByRole('link',{name:'Hesap oluştur',exact:true}).click();
 await page.waitForURL(url=>url.pathname==='/kayit');
 await page.getByLabel('Ad',{exact:true}).fill('Deneme Kullanıcısı');
 await page.getByLabel('E-posta',{exact:true}).fill(email);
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
 const mail=sql('SELECT url FROM spike_mail WHERE email='+quote(email));
 assert.equal(mail.length,1);
 verificationURL=mail[0].url;
 assert.equal(new URL(verificationURL).origin,base);
 await page.goto(verificationURL);
 await page.waitForURL(url=>url.pathname==='/giris');
 await page.getByRole('status').filter({hasText:'E-posta adresin doğrulandı.'}).waitFor();
 await page.getByLabel('E-posta',{exact:true}).fill(email);
 await page.getByLabel('Parola',{exact:true}).fill(randomBytes(24).toString('hex'));
 await page.getByRole('button',{name:'Giriş yap',exact:true}).click();
 await page.getByRole('alert').filter({hasText:'E-posta veya parola hatalı.'}).waitFor();
 await page.getByLabel('Parola',{exact:true}).fill(password);
 await page.getByRole('button',{name:'Giriş yap',exact:true}).click();
 await page.waitForURL(url=>url.pathname==='/davet');
 await page.getByRole('button',{name:'Daveti kabul et',exact:true}).click();
 await page.waitForURL(url=>url.pathname==='/isletme'&&url.searchParams.get('sube')===branch);
 await page.getByRole('heading',{name:'Bildirimler',exact:true}).waitFor();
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
 await page.getByLabel('E-posta',{exact:true}).fill(email);
 await page.getByRole('button',{name:'Sıfırlama bağlantısı gönder',exact:true}).click();
 await page.getByRole('status').filter({hasText:'Sıfırlama bağlantısı için e-postanı kontrol et.'}).waitFor();
 const resetMail=sql('SELECT url FROM spike_mail WHERE email='+quote(email));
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
 await page.getByLabel('E-posta',{exact:true}).fill(email);
 await page.getByLabel('Parola',{exact:true}).fill(nextPassword);
 await page.getByRole('button',{name:'Giriş yap',exact:true}).click();
 await page.waitForURL(url=>url.pathname==='/isletme');
 await page.getByRole('heading',{name:'Bildirimler',exact:true}).waitFor();
 password=nextPassword;
 console.log('PASS: password reset request -> callback token -> password update -> login with new password.');

 for(const unsafeReturn of ['https://foreign.test','/a/..//example.org']){
  await page.goto(base+'/giris?return_to='+encodeURIComponent(unsafeReturn));
  assert.equal(new URL(await page.getByRole('link',{name:'Hesap oluştur',exact:true}).getAttribute('href'),base).searchParams.get('return_to'),'/');
  await page.getByLabel('E-posta',{exact:true}).fill(email);
  await page.getByLabel('Parola',{exact:true}).fill(password);
  await page.getByRole('button',{name:'Giriş yap',exact:true}).click();
  await page.waitForURL(url=>url.origin===base&&url.pathname==='/');
  await page.getByRole('heading',{level:1,name:/Masadan ekibe/}).waitFor();
  await page.goto(base+'/cikis?return_to='+encodeURIComponent(unsafeReturn));
  assert.equal(await page.getByRole('link',{name:'Vazgeç',exact:true}).getAttribute('href'),'/');
  await page.getByRole('button',{name:'Çıkış yap',exact:true}).click();
  await page.waitForURL(url=>url.origin===base&&url.pathname==='/');
  await page.getByRole('heading',{level:1,name:/Masadan ekibe/}).waitFor();
 }
 assert.equal((await page.goto(base+'/k/ui-'+suffix+'/merkez')).status(),404,'Predictable branch slug URLs must return 404');
 const missingQrResponse=await fetch(base+'/api/feedback',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify({branchId:branch,shareTable:false,category:'Genel',message:'[UI TEST] QR olmadan mesaj',token:randomBytes(32).toString('hex')})});
 assert.equal(missingQrResponse.status,404,'Feedback without a valid 32-hex qrCode must be rejected with 404');
 await page.goto(base+'/q/'+qrCode);
 await page.getByRole('heading',{name:'Sizi dinliyoruz.',exact:true}).waitFor();
 const customerAccessLinks=await page.locator('a[href]').evaluateAll(links=>links.map(link=>new URL(link.href).pathname).filter(path=>/^\/(?:giris|kayit|eposta-dogrulama|parola-sifirla|cikis|davet|signin-with-chatgpt|signout-with-chatgpt|callback|isletme|yonetim|platform)(?:\/|$)/.test(path)));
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
 await page.getByRole('heading',{name:'İletildi.',exact:true}).waitFor();
 assert.deepEqual(errors,[],'Uncaught browser JavaScript errors');
 await writeFile(path.join(output,'report.json'),JSON.stringify({passed:true,browser:'Chromium/Edge',scope:['repeated query parameters','mobile form','keyboard order','signup','verification-required','resend','verified login','wrong password','invite continuity','logout','redirect safety','customer access-link absence','submission 409 recovery','concurrent token conflict'],pageErrors:errors,screenshots:['login-mobile.png','invited-cafe-panel.png'],limitations:['verification delivery is private local sink, not real email','no production migration or account transfer']},null,2));
 console.log('PASS: unsafe destination stays on-site; customer 409 recovery and concurrent token race verified; no uncaught browser errors.');
} catch(error){
 const alerts=await page?.locator('[role="alert"]').allTextContents().catch(()=>[]);
 console.error('At URL:', redact(page?.url?.()||'unknown'), 'Alerts:', alerts, redact(error instanceof Error?error.message:error));
 process.exitCode=1;
} finally {
 if(!isSpike){
  try{sql(`DELETE FROM feedback_events WHERE feedback_id IN (SELECT id FROM feedback WHERE cafe_id=${quote(branch)}); DELETE FROM feedback WHERE cafe_id=${quote(branch)}; DELETE FROM qr_links WHERE cafe_id=${quote(branch)}; DELETE FROM invitations WHERE organization_id=${quote(organization)}; DELETE FROM memberships WHERE organization_id=${quote(organization)}; DELETE FROM branding WHERE organization_id=${quote(organization)}; DELETE FROM branches WHERE id=${quote(branch)}; DELETE FROM organizations WHERE id=${quote(organization)}; DELETE FROM auth_users WHERE email=${quote(email)}; DELETE FROM spike_mail WHERE email=${quote(email)};`);}catch{}
 }
 await browser?.close();
}
