import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,readdir} from 'node:fs/promises';
import path from 'node:path';
import {sqliteDatabasePath} from '../app/lib/runtime.ts';

test('isolated runtime keeps backups disabled after dotenv loading and instrumentation',async()=>{
 const dir=process.env.AVLU_BACKUP_TEST_DIR;
 assert.ok(dir,'isolated runner must provide a sentinel backup directory');
 const sentinel=path.join(dir,'sentinel.txt');
 const before=(await readdir(dir)).sort();
 assert.deepEqual(before,['sentinel.txt']);
 assert.equal(process.env.AVLU_BACKUP_DIR,'');
 sqliteDatabasePath();
 assert.equal(process.env.AVLU_BACKUP_DIR,'','dotenv must not re-enable backups');
 process.env.NEXT_RUNTIME='nodejs';
 const {register}=await import('../instrumentation.ts');
 await register();
 await new Promise(resolve=>setTimeout(resolve,250));
 assert.deepEqual((await readdir(dir)).sort(),before);
 assert.equal(await readFile(sentinel,'utf8'),'unchanged');
});
