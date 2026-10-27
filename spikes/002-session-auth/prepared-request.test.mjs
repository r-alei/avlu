import {test} from 'node:test';
import assert from 'node:assert/strict';
import {preparedRequest} from './prepared-request.ts';

test('session spike drains the incoming body before an authentication gate can reject it',async()=>{
 const incoming=new Request('http://127.0.0.1/api/invitations',{method:'PATCH',headers:{'oai-authenticated-user-id':'forged'},body:'{"token":"test"}'});
 const clean=await preparedRequest(incoming);
 assert.equal(incoming.bodyUsed,true);
 assert.equal(clean.headers.get('oai-authenticated-user-id'),null);
 assert.equal(await clean.text(),'{"token":"test"}');
});

test('session spike rejects oversized bodies without forwarding a partial payload',async()=>{
 const incoming=new Request('http://127.0.0.1/api/auth/sign-up/email',{method:'POST',body:'123456789'});
 assert.equal(await preparedRequest(incoming,8),null);
});
