import {test} from 'node:test';
import assert from 'node:assert/strict';
import * as authForm from '../app/lib/auth-form.ts';
const {authErrorMessage} = authForm;

test('single query values preserve strings and reject arrays or missing values',()=>{
 assert.equal(typeof authForm.singleQueryValue,'function');
 const {singleQueryValue} = authForm;
 for(const value of ['/isletme','person@example.test','','  unchanged  ']) {
  assert.equal(singleQueryValue(value),value);
 }
 for(const value of [undefined,[],['/isletme'],['/isletme','/'],['first@example.test','second@example.test'],['same@example.test','same@example.test']]) {
  assert.equal(singleQueryValue(value),undefined);
 }
});

test('auth forms translate expected provider errors without exposing server internals',()=>{
 assert.equal(authErrorMessage({code:'INVALID_EMAIL_OR_PASSWORD'}),'E-posta, kullanıcı adı veya parola hatalı.');
 assert.equal(authErrorMessage({code:'EMAIL_NOT_VERIFIED'}),'Önce e-posta adresini doğrula.');
 assert.equal(authErrorMessage({code:'INVALID_TOKEN'}),'Sıfırlama bağlantısı geçersiz veya süresi dolmuş.');
 assert.equal(authErrorMessage({code:'PASSWORD_TOO_SHORT'}),'Parola en az 6 karakter olmalı.');
 assert.equal(authErrorMessage({message:'SQL failed: private internal detail'}),'İşlem tamamlanamadı. Tekrar dene.');
 assert.equal(authErrorMessage(null),'İşlem tamamlanamadı. Tekrar dene.');
 assert.match(authErrorMessage({error:'Bu isteğe izin verilmiyor.'},403),/Bu adresten girişe izin verilmiyor/);
 assert.equal(authErrorMessage({error:'private internal detail'},403),'İşlem tamamlanamadı. Tekrar dene.');
});
