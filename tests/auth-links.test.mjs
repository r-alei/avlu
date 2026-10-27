import {test} from 'node:test';
import assert from 'node:assert/strict';
import {safeReturnPath,signInPath,signOutPath} from '../app/lib/auth-links.ts';

test('authentication links preserve a local branch destination including its fragment',()=>{
 const returnTo='/isletme?sube=branch-123#ekip';
 assert.equal(new URL(signInPath(returnTo),'https://app.test').searchParams.get('return_to'),returnTo);
 assert.equal(new URL(signOutPath(returnTo),'https://app.test').searchParams.get('return_to'),returnTo);
});

test('authentication links reject external destinations and authentication loops',()=>{
 for(const unsafe of ['https://evil.test','//evil.test','/\\evil.test','/a/..//example.org','/..//example.org','/a/..\\example.org','javascript:alert(1)','invalid','/signin-with-chatgpt','/signout-with-chatgpt?return_to=/isletme','/callback#token','/giris','/kayit?return_to=/isletme','/eposta-dogrulama','/parola-sifirla','/parola-sifirla?return_to=/isletme','/cikis']){
  assert.equal(safeReturnPath(unsafe),'/',unsafe);
  for(const link of [signInPath,signOutPath]){
   assert.equal(new URL(link(unsafe),'https://app.test').searchParams.get('return_to'),'/',unsafe);
  }
 }
 assert.equal(new URL(signOutPath(),'https://app.test').searchParams.get('return_to'),'/');
});
