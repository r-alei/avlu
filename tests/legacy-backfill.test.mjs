import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {backfillLegacy} from '../app/lib/legacy-backfill.ts';
test('legacy backfill preserves every existing QR, message and token and never restores revoked access',async()=>{
 const sqlite=new DatabaseSync(':memory:');
 for(const path of ['drizzle/0000_happy_butterfly.sql','drizzle/0001_windy_wallop.sql','drizzle/0005_organization_plans.sql'])sqlite.exec(readFileSync(path,'utf8'));
 sqlite.exec("INSERT INTO admin_members VALUES ('old-owner','avlu-moda',10); INSERT INTO qr_links VALUES ('original-qr','avlu-moda',17,10); INSERT INTO feedback VALUES ('original-message','avlu-moda','original-hash','Ortam','Mesaj',NULL,0,'',10,10);");
 function prepare(sql){let args=[];return {bind(...values){args=values;return this;},async first(){return sqlite.prepare(sql).get(...args)||null;},async run(){sqlite.prepare(sql).run(...args);}};}
 const d1={prepare,async batch(statements){sqlite.exec('BEGIN');try{for(const statement of statements)await statement.run();sqlite.exec('COMMIT');}catch(e){sqlite.exec('ROLLBACK');throw e;}}};
 await backfillLegacy(d1);await backfillLegacy(d1);
 assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM organizations').get().n,1);
 assert.equal(sqlite.prepare('SELECT table_count AS n FROM branches').get().n,17);
 assert.equal(sqlite.prepare('SELECT code FROM qr_links').get().code,'original-qr');
 assert.equal(sqlite.prepare('SELECT token_hash FROM feedback').get().token_hash,'original-hash');
 assert.equal(sqlite.prepare('SELECT role FROM memberships').get().role,'owner');
 assert.equal(sqlite.prepare("SELECT plan FROM organization_plans WHERE organization_id='org-avlu'").get().plan,'premium','The pilot business keeps premium');
 sqlite.exec('DELETE FROM memberships');await backfillLegacy(d1);assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM memberships').get().n,0);
 sqlite.close();
});
