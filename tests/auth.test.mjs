import {test} from 'node:test';
import assert from 'node:assert/strict';
import {sitesUser} from '../app/lib/sites-user.ts';

const identityHeaders={
 'oai-authenticated-user-id':'site-user-123',
 'oai-authenticated-user-email':'Owner@sites.test',
 'oai-authenticated-user-full-name':encodeURIComponent('Çağrı İşletmeci'),
 'oai-authenticated-user-full-name-encoding':'percent-encoded-utf-8',
};

test('Sites adapter preserves existing user IDs and email when mapping the application user',()=>{
 assert.deepEqual(sitesUser(new Headers(identityHeaders)),{
  userId:'site-user-123',
  email:'Owner@sites.test',
  displayName:'Çağrı İşletmeci',
  fullName:'Çağrı İşletmeci',
 });
});

test('Sites adapter falls back to email for malformed name encoding',()=>{
 const user=sitesUser(new Headers({...identityHeaders,'oai-authenticated-user-full-name':'%invalid'}));
 assert.equal(user.displayName,'Owner@sites.test');
 assert.equal(user.fullName,null);
});

test('Sites adapter requires both identity headers',()=>{
 for(const missing of ['oai-authenticated-user-id','oai-authenticated-user-email']){
  const headers=new Headers(identityHeaders);
  headers.delete(missing);
  assert.equal(sitesUser(headers),null);
  headers.set(missing,'');
  assert.equal(sitesUser(headers),null);
 }
 assert.equal(sitesUser(new Headers()),null);
});

test('Sites adapter does not decode names without the agreed encoding marker',()=>{
 const headers=new Headers(identityHeaders);
 headers.delete('oai-authenticated-user-full-name-encoding');
 assert.equal(sitesUser(headers).fullName,null);
 assert.equal(sitesUser(headers).displayName,'Owner@sites.test');
});
