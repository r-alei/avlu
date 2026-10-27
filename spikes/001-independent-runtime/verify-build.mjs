import assert from 'node:assert/strict';
import {readFile,access} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import path from 'node:path';

const output=fileURLToPath(new URL('./.runtime/dist/',import.meta.url));
const server=path.join(output,'server');
const config=JSON.parse(await readFile(path.join(server,'wrangler.json'),'utf8'));
assert.equal(config.name,'avlu-independent-spike');
assert.equal(path.resolve(server,config.assets.directory),path.join(output,'client'),'Spike client assets must not share the default dist/client directory');
assert.equal(config.d1_databases[0].database_id,'11111111-1111-4111-8111-111111111111');
assert.ok(!config.services?.some(service=>service.binding==='CONNECTORS'));
await access(path.join(server,'index.js'));
await access(path.join(server,'ssr','index.js'));
await access(path.join(output,'client','.vite','manifest.json'));
console.log('PASS: isolated server/client artifacts, spike DB and no connector service binding.');
