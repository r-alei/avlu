import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';

const base='http://127.0.0.1:5175';
const suffix=randomBytes(6).toString('hex');
const password=randomBytes(24).toString('hex');
const deadline=Date.now()+60000;
const fetch=(input,options={})=>globalThis.fetch(input,{...options,signal:AbortSignal.timeout(20000)});
for(;;){
 try{
  const response=await fetch(base+'/__spike/runtime');
  assert.equal(response.status,200);
  assert.equal((await response.json()).spike,'avlu-session-auth-002');
  break;
 }catch(error){if(Date.now()>deadline)throw error;await new Promise(resolve=>setTimeout(resolve,1000));}
}
// Marker is checked before any HTTP or SQL mutation. This script cannot select
// an arbitrary loopback database/server through an environment override.
const quote=value=>"'"+String(value).replaceAll("'","''")+"'";
function sql(command){
 const result=spawnSync(process.execPath,['--import','./scripts/sites-env.mjs','./node_modules/wrangler/bin/wrangler.js','d1','execute','DB','--local','--config','spikes/002-session-auth/sql-tools.wrangler.json','--persist-to','spikes/002-session-auth/.runtime/state','--json','--command',command],{encoding:'utf8',windowsHide:true,timeout:30000});
 assert.equal(result.status,0,'Isolated local DB command failed (output withheld to protect test verification links)');
 return JSON.parse(result.stdout).flatMap(item=>item.results||[]);
}
async function call(path,{method='GET',body,cookie,headers={}}={}){
 const response=await fetch(base+path,{method,redirect:'manual',headers:{...(cookie?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json',Origin:base}:{}),...headers},body:body?JSON.stringify(body):undefined});
 const text=await response.text();
 let data=null;
 if(text){try{data=JSON.parse(text);}catch{data={error:text.replace(/[A-Za-z0-9_-]{20,}/g,'[redacted]').slice(0,400)};}}
 return {response,data};
}
async function expected(path,options={},status=200){
 const result=await call(path,options);
 assert.equal(result.response.status,status,path+' status; error='+JSON.stringify(result.data?.error||result.data?.message||null));
 return result;
}
const forged={'oai-authenticated-user-id':'local_seedy','oai-authenticated-user-email':'seedy@sites.test',Cookie:'__sites_local_auth=1'};
await expected('/api/platform/organizations',{headers:forged},401);
assert.equal((await expected('/api/auth/get-session',{headers:forged})).data,null);

async function register(label){
 const email=label+'-'+suffix+'@example.test';
 const {data}=await expected('/api/auth/sign-up/email',{method:'POST',body:{email,password,name:label,callbackURL:'/isletme'}});
 assert.ok(data.user.id);
 await expected('/api/auth/sign-in/email',{method:'POST',body:{email,password}},403);
 return {email,id:data.user.id};
}
async function verify(user){
 const rows=sql('SELECT url FROM spike_mail WHERE email='+quote(user.email));
 assert.equal(rows.length,1,'Verification callback must write to the private test sink');
 const url=new URL(rows[0].url);
 assert.equal(url.origin,base);
 assert.equal(url.pathname,'/api/auth/verify-email');
 const result=await fetch(url,{redirect:'manual'});
 assert.equal(result.status,302,'Verification should redirect to the requested local page');
 await result.arrayBuffer();
 assert.equal(Number(sql('SELECT emailVerified FROM auth_users WHERE id='+quote(user.id))[0].emailVerified),1);
}
async function login(user){
 const {response}=await expected('/api/auth/sign-in/email',{method:'POST',body:{email:user.email,password}});
 const cookies=response.headers.getSetCookie();
 assert.ok(cookies.some(value=>/httponly/i.test(value)&&/samesite=lax/i.test(value)),'Session cookie flags');
 const cookie=cookies.map(value=>value.split(';')[0]).join('; ');
 assert.equal((await expected('/api/auth/get-session',{cookie})).data.user.id,user.id);
 return cookie;
}
const a=await register('owner-a'),b=await register('owner-b');
await verify(a);await verify(b);
const cookieA=await login(a),cookieB=await login(b);
await expected('/api/auth/sign-in/email',{method:'POST',body:{email:a.email,password:randomBytes(24).toString('hex')}},401);
await expected('/api/platform/organizations',{cookie:cookieA.replace('=','=x')},401);
await expected('/api/auth/sign-in/email',{method:'POST',body:{email:a.email,password},headers:{Origin:'https://foreign.test'}},403);
console.log('PASS: actual password sign-up, required email verification, private test delivery, signed sessions, cookie flags and foreign-origin denial.');

// Explicit fixture grants the newly generated test account the operator role;
// no real account or previous Sites identity is linked or upgraded.
sql('INSERT INTO platform_admins (user_id,created_at) VALUES ('+quote(a.id)+','+Date.now()+')');
async function cafe(name,email){
 return (await expected('/api/platform/organizations',{method:'POST',cookie:cookieA,body:{name,slug:name+'-'+suffix,branchName:'Merkez',branchSlug:'merkez',tableCount:2,email,primaryColor:'#a52d51',backgroundColor:'#3f1d31'}},201)).data;
}
const orgA=await cafe('session-alpha',a.email),orgB=await cafe('session-beta',b.email);
await expected('/api/admin/feedback?branchId='+orgA.branchId,{cookie:cookieA},403);
await expected('/api/invitations',{method:'PATCH',body:{token:orgA.invite.token}},401);
await expected('/api/invitations',{method:'PATCH',cookie:cookieB,body:{token:orgA.invite.token}},403);
await expected('/api/invitations',{method:'PATCH',cookie:cookieA,body:{token:orgA.invite.token}});
await expected('/api/invitations',{method:'PATCH',cookie:cookieA,body:{token:orgA.invite.token}},410);
await expected('/api/invitations',{method:'PATCH',cookie:cookieB,body:{token:orgB.invite.token}});
await expected('/api/admin/feedback?branchId='+orgA.branchId,{cookie:cookieB},403);
await expected('/api/admin/feedback?branchId='+orgB.branchId,{cookie:cookieA},403);
const {data:qr}=await expected('/api/admin/qr?branchId='+orgA.branchId,{cookie:cookieA,headers:{'oai-authenticated-user-id':b.id,'oai-authenticated-user-email':b.email}});
assert.equal(qr.items.length,2);
console.log('PASS: real sessions use existing cafe/davet/membership APIs; wrong-account/reused invites and cross-cafe reads are denied.');

const token=randomBytes(32).toString('hex');
await expected('/api/feedback',{method:'POST',body:{branchId:orgA.branchId,qrCode:qr.items[0].code,shareTable:false,category:'Genel',message:'[SESSION AUTH SPIKE] Customer issue.',token}},201);
const tracking=()=>expected('/api/feedback',{headers:{'x-feedback-token':token}});
const feedback=(await tracking()).data.item;
assert.equal(feedback.tableNumber,null);
await expected('/api/admin/feedback?branchId='+orgA.branchId,{method:'PATCH',cookie:cookieA,body:{id:feedback.id,status:1,reply:'İlgileniyoruz.'}});
await expected('/api/admin/feedback?branchId='+orgA.branchId,{method:'PATCH',cookie:cookieA,body:{id:feedback.id,status:2,reply:'Sorun giderildi.'}});
assert.equal((await tracking()).data.item.status,2);
assert.equal((await tracking()).data.item.reply,'Sorun giderildi.');
assert.equal((await fetch(base+'/isletme?sube='+orgA.branchId,{headers:{Cookie:cookieA}})).status,200);
console.log('PASS: anonymous customer message -> authenticated cafe response -> private customer tracking.');

sql('UPDATE auth_users SET emailVerified=0 WHERE id='+quote(b.id));
await expected('/api/admin/feedback?branchId='+orgB.branchId,{cookie:cookieB},401);
sql('UPDATE auth_users SET emailVerified=1 WHERE id='+quote(b.id));
await expected('/api/admin/feedback?branchId='+orgB.branchId,{cookie:cookieB});
sql('UPDATE auth_sessions SET expiresAt=1 WHERE userId='+quote(b.id));
await expected('/api/admin/feedback?branchId='+orgB.branchId,{cookie:cookieB},401);
await expected('/api/auth/sign-out',{method:'POST',cookie:cookieA,body:{}});
await expected('/api/admin/feedback?branchId='+orgA.branchId,{cookie:cookieA},401);
console.log('PASS: expired sessions and replayed signed-out cookies lose access. No real email delivery or production account migration was performed.');
