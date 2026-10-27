import {test} from 'node:test';
import assert from 'node:assert/strict';
import {anonymousRequest} from './anonymous-request.ts';

test('independent spike strips all trusted Sites identity headers',()=>{
 const request=new Request('http://localhost/isletme',{headers:{
  'oai-authenticated-user-id':'forged-admin',
  'oai-authenticated-user-email':'owner@example.test',
  'oai-authenticated-user-custom-claim':'forged',
  'x-request-id':'keep-this',
 }});
 const clean=anonymousRequest(request);
 assert.deepEqual([...clean.headers.keys()].filter(name=>name.startsWith('oai-authenticated-user-')),[]);
 assert.equal(clean.headers.get('x-request-id'),'keep-this');
 assert.equal(request.headers.get('oai-authenticated-user-id'),'forged-admin');
});

test('independent spike preserves the customer POST body and origin',async()=>{
 const request=new Request('http://localhost/api/feedback',{
  method:'POST',headers:{Origin:'http://localhost','Content-Type':'application/json'},body:JSON.stringify({message:'test'}),
 });
 const clean=anonymousRequest(request);
 assert.equal(clean.method,'POST');
 assert.equal(clean.url,request.url);
 assert.equal(clean.headers.get('origin'),'http://localhost');
 assert.deepEqual(await clean.json(),{message:'test'});
});
