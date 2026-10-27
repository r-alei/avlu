import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {localAuthSession} from './local-auth-cookie.mjs';
const base=process.env.TEST_ORIGIN||'http://127.0.0.1:5173';
assert.ok(['localhost','127.0.0.1'].includes(new URL(base).hostname),'Test only runs against a loopback development server');
const {cookie}=await localAuthSession(base);
async function call(path,{admin=false,method='GET',body,token,origin=base}={}){
 const response=await fetch(base+path,{method,headers:{...(admin?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json',Origin:origin}:{}),...(token?{'x-feedback-token':token}:{})},body:body?JSON.stringify(body):undefined});
 const text=await response.text();let data;try{data=JSON.parse(text);}catch{data={error:text};}return {status:response.status,data};
}
assert.equal((await call('/api/admin/feedback')).status,401);
assert.equal((await call('/api/admin/qr')).status,401);
assert.equal((await call('/api/admin/qr',{method:'POST',body:{}})).status,401);
assert.equal((await call('/api/context?qr=invalid')).status,404);
assert.equal((await call('/api/feedback')).status,404);
assert.equal((await call('/api/admin/qr',{admin:true,method:'POST',body:{}})).status,200);
const qr=(await call('/api/admin/qr',{admin:true})).data.items;
assert.equal(qr.length,12);assert.equal(new Set(qr.map(q=>q.tableNumber)).size,12);
await call('/api/admin/qr',{admin:true,method:'POST',body:{}});
assert.equal((await call('/api/admin/qr',{admin:true})).data.items.length,12);
const token=randomBytes(32).toString('hex');
const body={category:'Ortam',message:'[API TEST] Müzik seviyesi yüksek.',token,qrCode:qr[0].code,shareTable:false};
assert.equal((await call('/api/feedback',{method:'POST',body,origin:'https://foreign.test'})).status,403);
assert.equal((await call('/api/feedback',{method:'POST',body:{...body,message:' '}})).status,400);
assert.equal((await call('/api/feedback',{method:'POST',body})).status,201);
assert.equal((await call('/api/feedback',{method:'POST',body})).status,200);
const tracked=(await call('/api/feedback',{token})).data.item;
assert.equal(tracked.tableNumber,null);assert.equal(tracked.status,0);assert.ok(!('tokenHash' in tracked));
const listed=(await call('/api/admin/feedback',{admin:true})).data.items;
assert.equal(listed.filter(i=>i.id===tracked.id).length,1);
assert.equal((await call('/api/admin/feedback',{method:'PATCH',body:{id:tracked.id,status:1,reply:'Yanıt'}})).status,401);
assert.equal((await call('/api/admin/feedback',{admin:true,method:'PATCH',body:{id:tracked.id,status:2,reply:'Yanıt'}})).status,409);
assert.equal((await call('/api/admin/feedback',{admin:true,method:'PATCH',body:{id:tracked.id,status:1,reply:'İlgileniyoruz.'}})).status,200);
assert.equal((await call('/api/feedback',{token})).data.item.status,1);
assert.equal((await call('/api/admin/feedback',{admin:true,method:'PATCH',body:{id:tracked.id,status:1,reply:'Eski ekran'}})).status,409);
assert.equal((await call('/api/admin/feedback',{admin:true,method:'PATCH',body:{id:tracked.id,status:2,reply:'Müzik seviyesi ayarlandı.'}})).status,200);
assert.equal((await call('/api/feedback',{token})).data.item.reply,'Müzik seviyesi ayarlandı.');
const token2=randomBytes(32).toString('hex');
assert.equal((await call('/api/feedback',{method:'POST',body:{...body,token:token2,message:'[API TEST] Masa paylaşımı.',shareTable:true}})).status,201);
assert.equal((await call('/api/feedback',{token:token2})).data.item.tableNumber,qr[0].tableNumber);
const raceToken=randomBytes(32).toString('hex');
const raceResults=await Promise.all([
 call('/api/feedback',{method:'POST',body:{...body,token:raceToken,message:'[API TEST] İlk eşzamanlı mesaj.'}}),
 call('/api/feedback',{method:'POST',body:{...body,token:raceToken,message:'[API TEST] İkinci farklı mesaj.'}}),
]);
assert.deepEqual(raceResults.map(r=>r.status).sort(),[201,409]);
console.log('PASS: anonymous isolation, admin access, QR idempotency, submission retry, concurrent token conflict, table opt-in, cross-site rejection, sequential updates and customer tracking.');
