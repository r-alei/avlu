import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';

// Bound each request so a stalled production stream fails with a useful error.
const fetch=(input,options={})=>globalThis.fetch(input,{...options,signal:AbortSignal.timeout(15000)});

const origin=new URL(process.env.SPIKE_ORIGIN||'http://127.0.0.1:5174');
assert.ok(['localhost','127.0.0.1'].includes(origin.hostname),'Local spike only');
assert.equal(origin.pathname,'/');
const base=origin.origin;
const deadline=Date.now()+60000;
for(;;){
 try{
  const response=await fetch(base+'/api/context');
  assert.equal(response.status,200);
  break;
 }catch(error){
  if(Date.now()>=deadline)throw error;
  await new Promise(resolve=>setTimeout(resolve,1000));
 }
}

const forgedHeaders={
 'oai-authenticated-user-id':'local_seedy',
 'oai-authenticated-user-email':'seedy@sites.test',
 'oai-authenticated-user-full-name':'Forged',
 'oai-authenticated-user-full-name-encoding':'percent-encoded-utf-8',
 Cookie:'__sites_local_auth=1',
};
for(const path of ['/api/admin/feedback','/api/admin/qr','/api/platform/organizations','/api/team?organizationId=org-avlu']){
 for(const headers of [{},forgedHeaders]){
  const response=await fetch(base+path,{headers});
  assert.equal(response.status,401,path+' must remain anonymous');
 }
}
const invitation=await fetch(base+'/api/invitations',{
 method:'PATCH',
 headers:{...forgedHeaders,Origin:base,'Content-Type':'application/json'},
 body:JSON.stringify({token:'a'.repeat(64)}),
});
assert.equal(invitation.status,401);
const signIn=await fetch(base+'/signin-with-chatgpt?return_to=/yonetim',{redirect:'manual'});
assert.equal(signIn.status,404);
assert.equal(signIn.headers.get('set-cookie'),null);
console.log('PASS: management rejects spoofed identity headers and legacy cookies; no mock login route.');

const assets=new Set();
for(const path of ['/','/k/avlu/moda','/q/'+'1'.repeat(32),'/takip']){
 const response=await fetch(base+path);
 assert.equal(response.status,200,path);
 const html=await response.text();
 assert.ok(!html.includes('İşletme girişi'),path);
 for(const match of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"?]+\.(?:css|js))"/g))assets.add(match[1]);
}
for(const extension of ['css','js']){
 const asset=[...assets].find(value=>value.endsWith('.'+extension));
 assert.ok(asset,'Production '+extension+' asset must be referenced by HTML');
 const response=await fetch(base+asset);
 assert.equal(response.status,200,asset);
 assert.ok(!response.headers.get('content-type')?.includes('text/html'),asset);
 await response.arrayBuffer();
}
const qr=await fetch(base+'/api/context?qr='+'1'.repeat(32));
assert.equal(qr.status,200);
const context=await qr.json();
assert.equal(context.tableNumber,1);
assert.equal(context.cafe.id,'avlu-moda');
const token=randomBytes(32).toString('hex');
const body={category:'Genel',message:'[INDEPENDENT SPIKE] Anonymous customer flow.',token,branchId:'avlu-moda',qrCode:'1'.repeat(32),shareTable:false};
const send=()=>fetch(base+'/api/feedback',{method:'POST',headers:{Origin:base,'Content-Type':'application/json'},body:JSON.stringify(body)});
assert.equal((await send()).status,201);
assert.equal((await send()).status,200);
const response=await fetch(base+'/api/feedback',{headers:{'x-feedback-token':token}});
assert.equal(response.status,200);
const tracked=await response.json();
assert.equal(tracked.item.message,body.message);
assert.equal(tracked.item.tableNumber,null);
assert.equal(tracked.item.status,0);
assert.equal(tracked.cafe.id,'avlu-moda');
assert.equal((await fetch(base+'/api/feedback',{headers:{'x-feedback-token':randomBytes(32).toString('hex')}})).status,404);
console.log('PASS: customer pages, QR context, persisted submission, idempotent retry and private tracking without Sites plugins.');
