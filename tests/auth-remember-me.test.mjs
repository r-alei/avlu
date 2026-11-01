import {test} from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {createDatabase} from '../app/lib/runtime.ts';
import {createSessionAuth} from '../app/lib/session-auth.ts';

function cookie(response,name){
 const value=response.headers.getSetCookie().find(entry=>entry.startsWith(name+'='));
 assert.ok(value,`missing ${name} cookie`);
 return value;
}

async function signIn(auth,origin,email,password,rememberMe){
 const response=await auth.handler(new Request(`${origin}/api/auth/sign-in/email`,{
  method:'POST',
  headers:{Origin:origin,'Content-Type':'application/json'},
  body:JSON.stringify({email,password,...(rememberMe===undefined?{}:{rememberMe})}),
 }));
 assert.equal(response.status,200);
 return {response,body:await response.json()};
}

function milliseconds(value){
 const numeric=Number(value);
 return Number.isFinite(numeric)?numeric:Date.parse(String(value));
}

function sessionDuration(sqlite,token){
 const row=sqlite.prepare('SELECT createdAt,expiresAt FROM auth_sessions WHERE token=?').get(token);
 assert.ok(row);
 return milliseconds(row.expiresAt)-milliseconds(row.createdAt);
}

test('default sign-in and rememberMe=false have distinct cookie and database lifetimes',async()=>{
 const sqlite=new DatabaseSync(':memory:');
 try{
  sqlite.exec('PRAGMA foreign_keys = ON;');
  const database=createDatabase(sqlite);
  for(const file of ['0000_happy_butterfly.sql','0001_windy_wallop.sql','0002_omniscient_blue_marvel.sql','0003_stored_files.sql','0004_auth_limits.sql','0006_auth_usernames.sql','0007_shared_username.sql']){
   const sql=await readFile(path.resolve('drizzle',file),'utf8');
   for(const statement of sql.split(';').filter(value=>value.trim()))await database.prepare(statement).run();
  }
  const origin='http://127.0.0.1:5173';
  const email='remember-me@example.test';
  const password=randomBytes(24).toString('hex');
  const auth=createSessionAuth({database,baseURL:origin,secret:randomBytes(32).toString('hex'),sendVerificationEmail:async()=>{}});
  const signUp=await auth.handler(new Request(`${origin}/api/auth/sign-up/email`,{
   method:'POST',
   headers:{Origin:origin,'Content-Type':'application/json'},
   body:JSON.stringify({name:'Remember Me',email,password}),
  }));
  assert.equal(signUp.status,200);
  sqlite.prepare('UPDATE auth_users SET emailVerified=1 WHERE email=?').run(email);

  const standard=await signIn(auth,origin,email,password,undefined);
  const persistent=cookie(standard.response,'avlu.session_token');
  assert.match(persistent,/Max-Age=3600/i);
  assert.match(persistent,/HttpOnly/i);
  assert.match(persistent,/SameSite=Lax/i);
  assert.equal(standard.response.headers.getSetCookie().some(value=>value.startsWith('avlu.dont_remember=')),false);
  const standardDuration=sessionDuration(sqlite,standard.body.token);
  assert.ok(Math.abs(standardDuration-3600000)<1000,String(standardDuration));

  const transient=await signIn(auth,origin,email,password,false);
  const browserSession=cookie(transient.response,'avlu.session_token');
  assert.doesNotMatch(browserSession,/Max-Age|Expires/i);
  assert.match(browserSession,/HttpOnly/i);
  assert.match(browserSession,/SameSite=Lax/i);
  const dontRemember=cookie(transient.response,'avlu.dont_remember');
  assert.doesNotMatch(dontRemember,/Max-Age|Expires/i);
  assert.match(dontRemember,/HttpOnly/i);
  assert.match(dontRemember,/SameSite=Lax/i);
  const transientDuration=sessionDuration(sqlite,transient.body.token);
  assert.ok(Math.abs(transientDuration-86400000)<1000,String(transientDuration));
 }finally{
  sqlite.close();
 }
});
