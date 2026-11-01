import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {localAuthSession,localSql as sql} from './local-auth-cookie.mjs';
import {PLATFORM_PATH} from '../app/lib/platform-path.ts';
const base=process.env.TEST_ORIGIN||'http://127.0.0.1:5173';
assert.ok(['localhost','127.0.0.1'].includes(new URL(base).hostname),'Local test only');
const {cookie,userId}=await localAuthSession(base),suffix=randomBytes(5).toString('hex'),orgs=[];
const quote=s=>"'"+String(s).replaceAll("'","''")+"'";
async function call(path,{admin=true,method='GET',body,token,headers={}}={}){const r=await fetch(base+path,{method,headers:{...(admin?{Cookie:cookie}:{}),...(body?{'Content-Type':'application/json',Origin:base}:{}),...(token?{'x-feedback-token':token}:{}),...headers},body:body?JSON.stringify(body):undefined});const text=await r.text();let data;try{data=JSON.parse(text);}catch{data={error:text};}return {status:r.status,data};}
async function expected(path,options,status=200){const r=await call(path,options);assert.equal(r.status,status,path+': '+JSON.stringify(r.data));return r.data;}
async function create(name,count=3){const result=await expected('/api/platform/organizations',{method:'POST',body:{name,slug:'test-'+name.toLowerCase()+'-'+suffix,branchName:'Merkez',branchSlug:'merkez',tableCount:count,email:'seedy@sites.test',primaryColor:'#a52d51',backgroundColor:'#3f1d31'}},201);orgs.push(result.organizationId);return result;}
async function invite(org,role,branch,email='seedy@sites.test'){return expected('/api/invitations',{method:'POST',body:{organizationId:org,role,branchId:branch,email}},201);}
async function accept(token,status=200){return expected('/api/invitations',{method:'PATCH',body:{token}},status);}
try{
 // The platform panel hides itself: anonymous callers see 404, not 401.
 await expected('/api/platform/organizations',{admin:false},404);
 assert.equal((await fetch(base+PLATFORM_PATH)).status,404);
 assert.equal((await fetch(base+PLATFORM_PATH,{headers:{Cookie:cookie}})).status,200);
 const a=await create('Alpha',3),b=await create('Beta',5),c=await create('Gamma',200);
 await expected('/api/admin/feedback?branchId='+c.branchId,{},403); // even a platform administrator has no implicit message membership
 await expected('/api/admin/qr?branchId='+a.branchId,{},403);
 await accept(a.invite.token);await accept(a.invite.token,410);
 const qrA=(await expected('/api/admin/qr?branchId='+a.branchId)).items;assert.equal(qrA.length,3);
 assert.equal((await expected('/api/context?qr='+qrA[0].code,{admin:false})).cafe.name,'Alpha');
 const customer=await fetch(base+a.customerPath);assert.equal(customer.status,200);const html=await customer.text();assert.ok(html.includes('Alpha'));assert.ok(!html.includes('İşletme girişi'));
 assert.equal((await fetch(base+'/k/test-alpha-'+suffix+'/merkez')).status,404);
 assert.equal((await fetch(base+'/q/'+qrA[0].code)).status,200);
 const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a6BEAAAAASUVORK5CYII=','base64');
 const upload=await fetch(base+'/api/logo/'+a.organizationId,{method:'POST',headers:{Cookie:cookie,Origin:base,'Content-Type':'image/png'},body:png});assert.equal(upload.status,200,await upload.clone().text());
 const logoURL=(await upload.json()).logoUrl;const download=await fetch(base+logoURL);assert.equal(download.headers.get('content-type'),'image/png');assert.deepEqual(Buffer.from(await download.arrayBuffer()),png);
 const svg=await fetch(base+'/api/logo/'+a.organizationId,{method:'POST',headers:{Cookie:cookie,Origin:base,'Content-Type':'image/svg+xml'},body:'<svg><script>alert(1)</script></svg>'});assert.equal(svg.status,400);
 await expected('/api/platform/organizations',{method:'PATCH',body:{organizationId:a.organizationId,name:'Alpha',primaryColor:'#244c70',backgroundColor:'#ffffff'}});
 const branded=(await expected('/api/context?qr='+qrA[0].code,{admin:false})).cafe;assert.equal(branded.primaryColor,'#244c70');assert.equal(branded.backgroundColor,'#ffffff');assert.ok(branded.logoUrl);
 await expected('/api/platform/organizations',{method:'PATCH',body:{organizationId:a.organizationId,name:'Alpha',primaryColor:'#ffffff',backgroundColor:'#ffffff'}},400);
 const tokenA=randomBytes(32).toString('hex');const bodyA={category:'Ortam',message:'[TENANCY TEST] Alpha',token:tokenA,qrCode:qrA[0].code,branchId:a.branchId,shareTable:false};
 await expected('/api/feedback',{admin:false,method:'POST',body:bodyA},201);
 await expected('/api/feedback',{admin:false,method:'POST',body:bodyA});
 await expected('/api/feedback',{admin:false,method:'POST',body:{...bodyA,branchId:b.branchId}},400);
 await expected('/api/feedback',{admin:false,method:'POST',body:{...bodyA,qrCode:null}},404);
 const tracked=(await expected('/api/feedback',{admin:false,token:tokenA}));assert.equal(tracked.cafe.id,a.branchId);assert.equal(tracked.item.tableNumber,null);assert.equal(tracked.cafe.name,'Alpha');
 const staffB=await invite(b.organizationId,'staff',b.branchId);await accept(staffB.token);
 await expected('/api/admin/feedback?branchId='+b.branchId);
 await expected('/api/admin/qr?branchId='+b.branchId,{},403);
 await expected('/api/invitations',{method:'POST',body:{organizationId:b.organizationId,role:'manager',branchId:a.branchId,email:'someone@sites.test'}},400);
 await expected('/api/admin/feedback?branchId='+b.branchId,{method:'PATCH',body:{id:tracked.item.id,status:1,reply:'Forged update'}},404);
 const ownItems=(await expected('/api/admin/feedback?branchId='+a.branchId)).items;assert.equal(ownItems.filter(i=>i.id===tracked.item.id).length,1);
 const otherItems=(await expected('/api/admin/feedback?branchId='+b.branchId)).items;assert.ok(!otherItems.some(i=>i.id===tracked.item.id));
 const fakeBranch=await expected('/api/platform/branches',{method:'POST',body:{organizationId:b.organizationId,name:'İkinci',slug:'ikinci',tableCount:2}},201);
 await expected('/api/admin/feedback?branchId='+fakeBranch.id,{},403);
 const manager=await invite(b.organizationId,'manager',fakeBranch.id);await accept(manager.token);
 assert.equal((await expected('/api/admin/qr?branchId='+fakeBranch.id)).items.length,2);
 const wrong=await invite(c.organizationId,'owner',null,'wrong@sites.test');await accept(wrong.token,403);
 const expired=await invite(c.organizationId,'owner');sql('UPDATE invitations SET expires_at=1 WHERE id='+quote(expired.id));await accept(expired.token,410);
 const revoked=await invite(c.organizationId,'owner');await expected('/api/team?organizationId='+c.organizationId,{method:'DELETE',body:{inviteId:revoked.id}});await accept(revoked.token,410);
 const raced=await invite(c.organizationId,'owner');const attempts=await Promise.all([call('/api/invitations',{method:'PATCH',body:{token:raced.token}}),call('/api/invitations',{method:'PATCH',body:{token:raced.token}})]);assert.deepEqual(attempts.map(r=>r.status).sort(),[200,410]);
 assert.equal((await expected('/api/admin/qr?branchId='+c.branchId)).items.length,200);
 await expected('/api/team?organizationId='+a.organizationId,{method:'DELETE',body:{userId,scope:'*'}},409);
 await expected('/api/admin/feedback?branchId='+a.branchId,{method:'PATCH',body:{id:tracked.item.id,status:1,reply:'İlgileniyoruz.'}});
 await expected('/api/admin/feedback?branchId='+a.branchId,{method:'PATCH',body:{id:tracked.item.id,status:2,reply:'Çözüldü.'}});
 assert.equal((await expected('/api/feedback',{admin:false,token:tokenA})).item.status,2);
 // Drop the platform role locally to test real tenant roles without an admin override.
 sql("DELETE FROM platform_admins WHERE user_id="+quote(userId));
 // ADMIN_EMAIL bootstrap only runs if table is empty; reserve a different platform account.
 sql("INSERT INTO platform_admins (user_id,created_at) VALUES ('test-platform-holder',1)");
 await expected('/api/platform/organizations',{},404);
 assert.equal((await fetch(base+PLATFORM_PATH,{headers:{Cookie:cookie}})).status,404);
 const deniedLogo=await fetch(base+'/api/logo/'+b.organizationId,{method:'POST',headers:{Cookie:cookie,Origin:base,'Content-Type':'image/png'},body:png});assert.equal(deniedLogo.status,403);
 await expected('/api/platform/branches',{method:'POST',body:{organizationId:b.organizationId,name:'Yetkisiz',slug:'yetkisiz',tableCount:2}},403);
 const ownBranch=await expected('/api/platform/branches',{method:'POST',body:{organizationId:a.organizationId,name:'Sahibin şubesi',slug:'sahip-subesi',tableCount:1}},201);assert.equal((await expected('/api/admin/qr?branchId='+ownBranch.id)).items.length,1);
 await expected('/api/invitations',{method:'POST',body:{organizationId:b.organizationId,role:'owner',email:'other@sites.test'}},403);
 await expected('/api/invitations',{method:'POST',body:{organizationId:b.organizationId,role:'staff',branchId:b.branchId,email:'other@sites.test'}},403);
 const staffInvite=await invite(b.organizationId,'staff',fakeBranch.id,'other@sites.test');assert.ok(staffInvite.token);
 await expected('/api/team?organizationId='+b.organizationId+'&branchId='+fakeBranch.id,{method:'DELETE',body:{userId,scope:fakeBranch.id}},409);
 await accept(staffInvite.token,403);
 await expected('/api/admin/feedback?branchId='+c.branchId); // explicit owner membership still works without a platform role
 sql("INSERT OR IGNORE INTO platform_admins (user_id,created_at) VALUES ("+quote(userId)+",1)");
 const keptInvite=await invite(b.organizationId,'staff',fakeBranch.id);sql("UPDATE invitations SET created_by='other-user' WHERE id="+quote(keptInvite.id));
 await expected('/api/team?organizationId='+b.organizationId+'&branchId='+fakeBranch.id,{method:'DELETE',body:{userId,scope:fakeBranch.id}});
 await accept(staffInvite.token,410);
 const teamB=await expected('/api/team?organizationId='+b.organizationId);
 assert.ok(teamB.invites.find(i=>i.id===staffInvite.id)?.revokedAt);
 assert.equal(teamB.invites.find(i=>i.id===keptInvite.id)?.revokedAt,null);
 assert.equal(teamB.invites.find(i=>i.id===b.invite.id)?.revokedAt,null);
 assert.equal(teamB.invites.find(i=>i.id===manager.id)?.revokedAt,null);
 await accept(keptInvite.token);
 console.log('PASS: multi-cafe setup, 200-table QR generation, membership isolation, mixed roles, invite email/expiry/revocation/race, CSRF-safe identity, customer branding and legacy-compatible tracking.');
}finally{
 if(orgs.length){const ids=orgs.map(quote).join(',');sql(`DELETE FROM feedback_events WHERE feedback_id IN (SELECT id FROM feedback WHERE cafe_id IN (SELECT id FROM branches WHERE organization_id IN (${ids}))); DELETE FROM feedback WHERE cafe_id IN (SELECT id FROM branches WHERE organization_id IN (${ids})); DELETE FROM qr_links WHERE cafe_id IN (SELECT id FROM branches WHERE organization_id IN (${ids})); DELETE FROM invitations WHERE organization_id IN (${ids}); DELETE FROM memberships WHERE organization_id IN (${ids}); DELETE FROM organization_plans WHERE organization_id IN (${ids}); DELETE FROM branding WHERE organization_id IN (${ids}); DELETE FROM branches WHERE organization_id IN (${ids}); DELETE FROM organizations WHERE id IN (${ids});`);}
 sql("DELETE FROM platform_admins WHERE user_id='test-platform-holder'; INSERT OR IGNORE INTO platform_admins (user_id,created_at) VALUES ("+quote(userId)+",1)");
}
