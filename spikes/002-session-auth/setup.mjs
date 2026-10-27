import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
import {randomBytes} from 'node:crypto';
import {Miniflare} from 'miniflare';
import {getMigrations} from 'better-auth/db/migration';
import {createSpikeAuth} from './auth.ts';

const root=fileURLToPath(new URL('../../',import.meta.url));
const local=fileURLToPath(new URL('./.runtime/state/v3/d1/',import.meta.url));
const mf=new Miniflare({modules:true,script:'export default {fetch(){return new Response("setup")}}',compatibilityDate:'2026-05-15',compatibilityFlags:['nodejs_compat'],d1Databases:{DB:'22222222-2222-4222-8222-222222222222'},d1Persist:local});
try{
 const database=await mf.getD1Database('DB');
 const existing=await database.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('feedback','data_migrations')").all();
 if(existing.results.length===0){
  for(const file of ['0000_happy_butterfly.sql','0001_windy_wallop.sql','0002_omniscient_blue_marvel.sql']){
   const sql=await readFile(path.join(root,'drizzle',file),'utf8');
   for(const statement of sql.split(';').filter(value=>value.trim()))await database.prepare(statement).run();
  }
 }else{
  assert.equal(existing.results.length,2,'Partial app schema: inspect the isolated spike DB, do not replay migrations blindly');
  const authTables=await database.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('auth_users','auth_sessions','auth_accounts','auth_verifications')").all();
  if(authTables.results.length===0){
   const sql=await readFile(path.join(root,'drizzle','0002_omniscient_blue_marvel.sql'),'utf8');
   for(const statement of sql.split(';').filter(value=>value.trim()))await database.prepare(statement).run();
  }
 }
 await database.prepare('CREATE TABLE IF NOT EXISTS spike_mail (email TEXT PRIMARY KEY NOT NULL,url TEXT NOT NULL,created_at INTEGER NOT NULL)').run();
 const auth=createSpikeAuth(database,randomBytes(48).toString('hex'));
 const migration=await getMigrations(auth.options);
 assert.equal(migration.toBeCreated.length,0,'Auth SQL migration must create all Better Auth tables');
 assert.equal(migration.toBeAdded.length,0,'Auth SQL migration must include all Better Auth columns');
 const tables=await database.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name IN ('auth_users','auth_sessions','auth_accounts','auth_verifications','spike_mail','feedback','memberships')").all();
 assert.equal(tables.results.length,7);
 console.log('PASS: isolated application/auth schemas and private local email sink provisioned. No remote resources used.');
}finally{await mf.dispose();}
