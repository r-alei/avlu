import {test} from 'node:test';
import assert from 'node:assert/strict';
import {validateSubmission,validateTransition} from '../app/lib/domain.ts';
const valid={message:' Müzik yüksek. ',category:'Ortam',token:'a'.repeat(64),shareTable:false,qrCode:null};
test('message is trimmed and table sharing is explicit',()=>{assert.equal(validateSubmission(valid).message,'Müzik yüksek.');assert.equal(validateSubmission(valid).shareTable,false);assert.throws(()=>validateSubmission({...valid,shareTable:undefined}));});
test('rejects invalid category, blank/long messages, forged tokens and honeypot',()=>{for(const bad of [{category:'unknown'},{message:' '},{message:'x'.repeat(501)},{token:'123'},{website:'spam'},{qrCode:'invalid'}])assert.throws(()=>validateSubmission({...valid,...bad}));});
test('only sequential transitions allowed; a customer-facing message is required',()=>{assert.deepEqual(validateTransition(0,1,' İlgileniyoruz. '),{status:1,reply:'İlgileniyoruz.'});assert.equal(validateTransition(1,2,'Çözüldü.').status,2);for(const [a,b] of [[0,2],[1,1],[2,1],[2,3]])assert.throws(()=>validateTransition(a,b,'Yanıt'));assert.throws(()=>validateTransition(0,1,''));assert.throws(()=>validateTransition(0,1,'x'.repeat(301)));});
