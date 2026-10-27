import {test} from 'node:test';
import assert from 'node:assert/strict';
import {persistSubmission,validateSubmission,validateTransition} from '../app/lib/domain.ts';
const valid={message:' Müzik yüksek. ',category:'Ortam',token:'a'.repeat(64),shareTable:false,qrCode:'1'.repeat(32)};
test('message is trimmed and table sharing is explicit',()=>{assert.equal(validateSubmission(valid).message,'Müzik yüksek.');assert.equal(validateSubmission(valid).shareTable,false);assert.equal(validateSubmission(valid).qrCode,'1'.repeat(32));assert.throws(()=>validateSubmission({...valid,shareTable:undefined}));});
test('rejects invalid category, blank/long messages, forged tokens and honeypot',()=>{for(const bad of [{category:'unknown'},{message:' '},{message:'x'.repeat(501)},{token:'123'},{website:'spam'},{qrCode:null},{qrCode:''},{qrCode:'invalid'}])assert.throws(()=>validateSubmission({...valid,...bad}));});
test('only sequential transitions allowed; a customer-facing message is required',()=>{assert.deepEqual(validateTransition(0,1,' İlgileniyoruz. '),{status:1,reply:'İlgileniyoruz.'});assert.equal(validateTransition(1,2,'Çözüldü.').status,2);for(const [a,b] of [[0,2],[1,1],[2,1],[2,3]])assert.throws(()=>validateTransition(a,b,'Yanıt'));assert.throws(()=>validateTransition(0,1,''));assert.throws(()=>validateTransition(0,1,'x'.repeat(301)));});
test('persistSubmission handles new insert, idempotent replay, and concurrent token race',async()=>{
 const base={cafe_id:'cafe-1',message:'Müzik yüksek.',category:'Ortam',table_number:null};
 assert.equal(await persistSubmission(base,{findExisting:async()=>null,checkRateLimit:async()=>{},insertNew:async()=>true}),201);
 assert.equal(await persistSubmission(base,{findExisting:async()=>base,checkRateLimit:async()=>{throw new Error('rateLimit must not run on replay');},insertNew:async()=>false}),200);
 let calls=0;
 assert.equal(await persistSubmission(base,{findExisting:async()=>(calls++===0?null:base),checkRateLimit:async()=>{},insertNew:async()=>false}),200);
 for(const conflict of [
  {...base,message:'Farklı mesaj.'},
  {...base,category:'Hizmet'},
  {...base,table_number:4},
  {...base,cafe_id:'cafe-2'},
  null,
 ]){
  let checks=0;
  await assert.rejects(()=>persistSubmission(base,{findExisting:async()=>(checks++===0?null:conflict),checkRateLimit:async()=>{},insertNew:async()=>false}),error=>error?.status===409);
 }
});
