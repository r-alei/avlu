import assert from 'node:assert/strict';
import {localAuthSession,localSql as sql} from './local-auth-cookie.mjs';
const base=process.env.TEST_ORIGIN||'http://127.0.0.1:5173';
assert.ok(['localhost','127.0.0.1'].includes(new URL(base).hostname),'Local test only');
// The Next reference keeps a fixed table count on QR refresh; only the Rust server resizes it.
const rust=process.env.AVLU_TEST_RUST==='1';
const {cookie}=await localAuthSession(base);
const quote=s=>"'"+String(s).replaceAll("'","''")+"'";
async function call(path,{auth=true,method='GET',body}={}){const r=await fetch(base+path,{method,headers:{...(auth?{Cookie:cookie}:{}),...(body!==undefined?{'Content-Type':'application/json',Origin:base}:{})},body:body!==undefined?JSON.stringify(body):undefined});const text=await r.text();let data;try{data=JSON.parse(text);}catch{data={error:text};}return {status:r.status,data};}
async function expected(path,options,status=200){const r=await call(path,options);assert.equal(r.status,status,path+' '+(options?.method||'GET')+': '+JSON.stringify(r.data));return r.data;}
const feedbackIds=async branch=>(await expected('/api/admin/feedback?branchId='+branch)).items.map(item=>item.id);
let org;
try{
 // Self-serve: a verified account opens one free business, within the free table limit.
 await expected('/api/organizations',{method:'POST',body:{name:'Plan Kafesi',branchName:'Merkez',tableCount:11}},400);
 const created=await expected('/api/organizations',{method:'POST',body:{name:'Plan Kafesi',branchName:'Merkez',tableCount:6}},201);
 org=created.organizationId;const branch=created.branchId;
 await expected('/api/organizations',{method:'POST',body:{name:'İkinci Kafe',branchName:'Merkez',tableCount:3}},409);
 if(rust){const cafe=(await expected('/api/bootstrap')).branches.find(b=>b.id===branch);assert.equal(cafe.plan,'free');assert.equal(cafe.role,'owner');assert.equal(cafe.organizationSlug,'plan-kafesi');}
 assert.equal((await expected('/api/admin/qr?branchId='+branch)).items.length,6,'Free business gets its QR codes');
 // Free limits are enforced by the server, not only hidden in the panel.
 if(rust)await expected('/api/admin/qr?branchId='+branch,{method:'POST',body:{tableCount:11}},403);
 await expected('/api/platform/branches',{method:'POST',body:{organizationId:org,name:'İkinci',slug:'ikinci',tableCount:3}},403);
 await expected('/api/invitations',{method:'POST',body:{organizationId:org,role:'staff',branchId:branch,email:'one@example.test'}},201);
 await expected('/api/invitations',{method:'POST',body:{organizationId:org,role:'staff',branchId:branch,email:'two@example.test'}},403);
 await expected('/api/platform/organizations',{method:'PATCH',body:{organizationId:org,name:'Plan Kafesi 2',primaryColor:'#162620',backgroundColor:'#c5e3ef'}});
 await expected('/api/platform/organizations',{method:'PATCH',body:{organizationId:org,name:'Plan Kafesi 2',primaryColor:'#a52d51',backgroundColor:'#3f1d31'}},403);
 const logo=await fetch(base+'/api/logo/'+org,{method:'POST',headers:{Cookie:cookie,Origin:base,'Content-Type':'image/png'},body:new Uint8Array([137,80,78,71,13,10,26,10])});
 assert.equal(logo.status,403,'Free plan cannot upload a logo');
 // History: free plans see 30 days; older messages come back after an upgrade.
 const now=Date.now(),old=now-40*86400000;
 sql(`INSERT INTO feedback (id,cafe_id,token_hash,category,message,table_number,status,reply,created_at,updated_at) VALUES ('plan-old',${quote(branch)},'plan-old-token','Genel','[PLAN TEST] eski',NULL,0,'',${old},${old}),('plan-new',${quote(branch)},'plan-new-token','Genel','[PLAN TEST] yeni',NULL,0,'',${now},${now})`);
 assert.deepEqual(await feedbackIds(branch),['plan-new']);
 // Only the platform panel grants plans, and it stays hidden from everyone else.
 await expected('/api/platform/plan',{auth:false,method:'PATCH',body:{organizationId:org,plan:'premium'}},404);
 await expected('/api/platform/plan',{method:'PATCH',body:{organizationId:org,plan:'gold'}},400);
 await expected('/api/platform/plan',{method:'PATCH',body:{organizationId:org,plan:'premium',planUntil:null}});
 const listed=(await expected('/api/platform/organizations')).organizations.find(o=>o.id===org);
 assert.equal(listed.plan,'premium');assert.equal(listed.storedPlan,'premium');assert.equal(listed.planUntil,null);
 assert.deepEqual(await feedbackIds(branch),['plan-new','plan-old']);
 await expected('/api/platform/branches',{method:'POST',body:{organizationId:org,name:'İkinci',slug:'ikinci',tableCount:30}},201);
 await expected('/api/invitations',{method:'POST',body:{organizationId:org,role:'staff',branchId:branch,email:'two@example.test'}},201);
 await expected('/api/platform/organizations',{method:'PATCH',body:{organizationId:org,name:'Plan Kafesi 2',primaryColor:'#a52d51',backgroundColor:'#3f1d31'}});
 if(rust)await expected('/api/admin/qr?branchId='+branch,{method:'POST',body:{tableCount:11}});
 // An expired premium falls back to free without anyone touching it.
 await expected('/api/platform/plan',{method:'PATCH',body:{organizationId:org,plan:'premium',planUntil:Date.now()-1000}});
 const expired=(await expected('/api/platform/organizations')).organizations.find(o=>o.id===org);
 assert.equal(expired.plan,'free');assert.equal(expired.storedPlan,'premium');
 await expected('/api/platform/organizations',{method:'PATCH',body:{organizationId:org,name:'Plan Kafesi 2',primaryColor:'#162620',backgroundColor:'#c5e3ef'}},403);
 assert.deepEqual(await feedbackIds(branch),['plan-new']);
 // While the owner still has a free business, a second free one is refused.
 await expected('/api/organizations',{method:'POST',body:{name:'Üçüncü Kafe',branchName:'Merkez',tableCount:3}},409);
 console.log('PASS: self-serve free business, table/branch/team/branding/history limits, hidden manual plan grants, upgrade and expiry.');
}finally{
 if(org){const id=quote(org);sql(`DELETE FROM feedback WHERE cafe_id IN (SELECT id FROM branches WHERE organization_id=${id}); DELETE FROM qr_links WHERE cafe_id IN (SELECT id FROM branches WHERE organization_id=${id}); DELETE FROM invitations WHERE organization_id=${id}; DELETE FROM memberships WHERE organization_id=${id}; DELETE FROM branches WHERE organization_id=${id}; DELETE FROM organization_plans WHERE organization_id=${id}; DELETE FROM branding WHERE organization_id=${id}; DELETE FROM organizations WHERE id=${id};`);}
}
