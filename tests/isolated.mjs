import {spawn,spawnSync} from 'node:child_process';
import {createWriteStream} from 'node:fs';
import {mkdtemp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';

const projectRoot=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const rust=process.argv.includes('--rust');
const release=process.argv.includes('--release');
const temporaryRoot=await mkdtemp(path.join(tmpdir(),'avlu-phase0-'));
const databasePath=path.join(temporaryRoot,'avlu.sqlite');
const uploadsPath=path.join(temporaryRoot,'uploads');
const outputPath=path.join(temporaryRoot,'auth-ui');
const serverLogPath=path.join(temporaryRoot,'server.log');
const backupSentinelPath=path.join(temporaryRoot,'backup-sentinel');
await mkdir(uploadsPath,{recursive:true});
await mkdir(backupSentinelPath,{recursive:true});
await writeFile(path.join(backupSentinelPath,'sentinel.txt'),'unchanged');

const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const unitTestFiles=[
 'tests/domain.test.mjs',
 'tests/branding.test.mjs',
 'tests/legacy-backfill.test.mjs',
 'tests/auth-links.test.mjs',
 'tests/auth-form.test.mjs',
 'tests/auth-remember-me.test.mjs',
 'tests/session-auth.test.mjs',
 'tests/backup.test.mjs',
 'tests/backup-isolation.test.mjs',
 'tests/mailer.test.mjs',
 'tests/libsql.test.mjs',
 'tests/notify.test.mjs',
 'tests/email-limit.test.mjs',
];
const typeRuntimeArgs=Number(process.versions.node.split('.')[0])<26
 ?['--experimental-transform-types']
 :['--no-strip-types','--import','./tests/register-typescript.mjs'];
const results=[];
let server;
let serverLog;
let serverExited=false;

async function freePort(){
 const listener=createServer();
 await new Promise((resolve,reject)=>{
  listener.once('error',reject);
  listener.listen(0,'127.0.0.1',resolve);
 });
 const address=listener.address();
 const port=typeof address==='object'&&address?address.port:0;
 await new Promise((resolve,reject)=>listener.close(error=>error?reject(error):resolve()));
 if(!port)throw new Error('Could not allocate a loopback port');
 return port;
}

const port=await freePort();
const origin=`http://127.0.0.1:${port}`;
const env={
 ...process.env,
 AVLU_TEST_RUST:rust?"1":"0",
 AVLU_DB_PATH:databasePath,
 AVLU_UPLOADS_PATH:uploadsPath,
 AVLU_BACKUP_DIR:'',
 AVLU_BACKUP_TEST_DIR:backupSentinelPath,
 TEST_ORIGIN:origin,
 TEST_OUTPUT_DIR:outputPath,
 TURSO_DATABASE_URL:'',
 TURSO_AUTH_TOKEN:'',
 SMTP_HOST:'',
 SMTP_PORT:'',
 SMTP_USER:'',
 SMTP_PASS:'',
 MAIL_FROM:'',
 AUTH_ORIGIN:'',
 VERCEL:'',
 VERCEL_PROJECT_PRODUCTION_URL:'',
 AUTH_SECRET:'avlu-phase0-local-test-secret-not-for-production',
 RATE_LIMIT_SALT:'avlu-phase0-local-rate-limit-salt',
 ADMIN_EMAIL:'seedy@sites.test',
 PORT:String(port),
 HOST:'127.0.0.1',
 AVLU_STATIC_DIR:path.join(projectRoot,'dist'),
};

async function run(name,command,args){
 const display=[command,...args].join(' ');
 console.log(`\n> ${display}`);
 const startedAt=Date.now();
 const exitCode=await new Promise((resolve,reject)=>{
  const child=spawn(command,args,{cwd:projectRoot,env,stdio:'inherit',windowsHide:true});
  child.once('error',reject);
  child.once('exit',(code,signal)=>signal?reject(new Error(`${name} terminated by ${signal}`)):resolve(code??1));
 });
 results.push({name,command:display,exitCode,durationMs:Date.now()-startedAt});
 if(exitCode!==0)throw new Error(`${name} failed with exit code ${exitCode}`);
}

async function waitForServer(){
 const deadline=Date.now()+120000;
 let lastError;
 while(Date.now()<deadline){
   if(serverExited)throw new Error('Application server exited before becoming ready');
  try{
   const response=await fetch(origin+'/',{signal:AbortSignal.timeout(2000)});
   await response.arrayBuffer();
   if(response.ok)return;
   lastError=new Error(`Readiness returned HTTP ${response.status}`);
  }catch(error){lastError=error;}
  await delay(250);
 }
 throw new Error(`Application server did not become ready: ${lastError?.message||'timeout'}`);
}

async function stopServer(){
 if(!server)return;
 if(!serverExited){
  const exited=new Promise(resolve=>server.once('exit',resolve));
  if(process.platform==='win32')spawnSync('taskkill',['/pid',String(server.pid),'/t','/f'],{stdio:'ignore',windowsHide:true});
  else server.kill('SIGTERM');
  await Promise.race([exited,delay(10000)]);
  if(!serverExited){
   server.kill('SIGKILL');
   await Promise.race([exited,delay(2000)]);
  }
 }
 await new Promise(resolve=>serverLog.end(resolve));
}

try{
 console.log(`Isolated test origin: ${origin}`);
 await run('unit',process.execPath,[...typeRuntimeArgs,'--test',...unitTestFiles]);
 if(rust){
  await run('rust-build','cargo',['build',...(release?['--release']:[]),'--locked','--manifest-path','server/Cargo.toml']);
  await run('web-build',process.execPath,['node_modules/vite/bin/vite.js','build']);
 }
 serverLog=createWriteStream(serverLogPath,{flags:'w'});
 server=spawn(rust?path.join(projectRoot,'server','target',release?'release':'debug',process.platform==='win32'?'avlu-server.exe':'avlu-server'):process.execPath,rust?[]:['node_modules/next/dist/bin/next','dev','-H','127.0.0.1','-p',String(port)],{
  cwd:projectRoot,
  env,
  stdio:['ignore','pipe','pipe'],
  windowsHide:true,
 });
 server.stdout.pipe(serverLog,{end:false});
 server.stderr.pipe(serverLog,{end:false});
 server.once('exit',()=>{serverExited=true;});
 await waitForServer();
 console.log(`${rust?'Rust':'Next.js'} application server is ready.`);
 await run('api-flow',process.execPath,[...typeRuntimeArgs,'tests/api-flow.mjs']);
 await run('tenancy-api',process.execPath,[...typeRuntimeArgs,'tests/tenancy-api.mjs']);
 await run('plans-api',process.execPath,[...typeRuntimeArgs,'tests/plans-api.mjs']);
 await run('browser',process.execPath,[...typeRuntimeArgs,'tests/auth-ui.mjs']);
}catch(error){
 console.error(`\nIsolated test run failed: ${error instanceof Error?error.message:error}`);
 if(serverLogPath){
  try{
   const log=await readFile(serverLogPath,'utf8');
   console.error('\nLast server log lines:\n'+log.split(/\r?\n/).slice(-40).join('\n'));
  }catch{}
 }
 process.exitCode=1;
}finally{
 await stopServer();
 console.log('\nIsolated test results: '+JSON.stringify(results));
 await rm(temporaryRoot,{recursive:true,force:true,maxRetries:5,retryDelay:200});
 console.log('Temporary database, uploads and browser output removed.');
}
