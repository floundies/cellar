// Exercise real Worker, assets, D1 and R2 bindings on three disposable local installations.
// Copy only source and the dependency link. Never load an existing .dev.vars or database.
import {cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {once} from 'node:events';
import {createServer} from 'node:net';
import {setTimeout as delay} from 'node:timers/promises';
import assert from 'node:assert/strict';

const env=Object.fromEntries(Object.entries(process.env).filter(([k])=>/^(PATH|HOME|USER|TMPDIR|TEMP|TMP|SystemRoot|COMSPEC|LANG|NODE_EXTRA_CA_CERTS)$/i.test(k)));
Object.assign(env,{CI:'true',WRANGLER_SEND_METRICS:'false',X_LOCAL_EXPLORER:'false',X_LOCAL_OBSERVABILITY:'false'});
const roots=[],workers=new Set();
const fixture='Sample vineyard';
async function instance(){
  const cwd=mkdtempSync(join(tmpdir(),'cellar-test-'));
  roots.push(cwd);
  for(const f of ['app','lib','public','scripts','drizzle','worker','package.json','postcss.config.mjs','tsconfig.json','vite.config.ts','index.html','wrangler.jsonc'])
    cpSync(f,join(cwd,f),{recursive:true});
  symlinkSync(resolve('node_modules'),join(cwd,'node_modules'),'junction');
  const setup=()=>{
    const p=spawnSync(process.execPath,['scripts/setup.mjs'],{cwd,env,encoding:'utf8',timeout:90000});
    if(p.status!==0)throw Error('Local setup failed. '+(p.stderr+p.stdout).replace(/[a-f0-9]{64}/gi,'[redacted]').slice(-1000));
  };
  setup();
  const key=readFileSync(join(cwd,'.dev.vars'),'utf8').trim().split('=')[1];
  setup();
  if(!readFileSync(join(cwd,'.dev.vars'),'utf8').includes(key))throw Error('Setup replaced owner key');
  return {cwd,key};
}
async function serve({cwd}){
  const socket=createServer();
  socket.listen(0,'127.0.0.1');await once(socket,'listening');
  const port=socket.address().port;
  await new Promise(resolve=>socket.close(resolve));
  const base='http://127.0.0.1:'+port;
  const child=spawn(process.execPath,['node_modules/wrangler/bin/wrangler.js','dev','--local','--config','wrangler.jsonc','--ip','127.0.0.1','--port',String(port),'--inspector-port','0','--show-interactive-dev-session=false'],{cwd,env:{...env,WRANGLER_LOG_PATH:join(cwd,'work/logs')},stdio:['ignore','pipe','pipe']});
  workers.add(child);
  let log='';
  const append=b=>{log=(log+b).slice(-1300)};
  child.stdout.on('data',append);child.stderr.on('data',append);
  const request=(path,cookie='',body,origin=base,extra={})=>fetch(base+path,{redirect:'manual',method:body===undefined?'GET':'POST',
    headers:{...extra,Cookie:cookie,'oai-authenticated-user-id':'fake','oai-authenticated-user-email':['fake','example.test'].join('@'),...(body===undefined?{}:{Origin:origin,'Content-Type':typeof body==='string'?'application/x-www-form-urlencoded':'application/json'})},
    body:typeof body==='string'||Buffer.isBuffer(body)?body:JSON.stringify(body),signal:AbortSignal.timeout(5000)});
  for(let i=0;i<140&&child.exitCode===null;i++){
    try{const r=await request('/');await r.text();return request}catch{await delay(150)}
  }
  throw Error('Local Worker did not start. '+log.replace(/[a-f0-9]{64}/gi,'[redacted]'));
}
async function login(request,key){
  const res=await request('/signin','','key='+key);
  assert.equal(res.status,303);
  const cookie=res.headers.get('set-cookie');
  assert(cookie.includes('HttpOnly')&&cookie.includes('SameSite=Strict'));
  return cookie.split(';')[0];
}
async function stop(){
  for(const w of workers){
    if(w.exitCode===null&&!w.signalCode){const done=once(w,'exit');w.kill('SIGTERM');await done}
    workers.delete(w);
  }
}
try{
  const one=await instance();
  const a=await serve(one);
  assert.match(await (await a('/')).text(),/Owner key/);
  assert.equal((await a('/cdn-cgi/local/explorer/api')).status,401);
  for(const path of ['/api/cellar','/api/backup','/api/backup?eligibility','/api/photo/example','/api/assets','/api/voice'])
    for(const body of [undefined,{}])assert.equal((await a(path,'',body)).status,401);
  assert.equal((await a('/signin','','key=wrong')).status,401);
  const opening='/brand/cellar-doors.mp4';
  assert.equal((await a(opening)).status,401);
  const owner=await login(a,one.key);
  const probe=await a(opening,owner,undefined,undefined,{Range:'bytes=0-1'});
  assert.equal(probe.status,206,'Safari video range request');
  assert.equal(probe.headers.get('Content-Type'),'video/mp4');
  assert.equal((await probe.arrayBuffer()).byteLength,2);
  assert.equal((await a('/api/cellar',owner,{},'https://invalid.example')).status,403);
  const page=await a('/',owner);
  assert.equal(page.status,200);
  const markup=await page.text();
  assert(markup.includes('id="root"')&&!markup.includes(one.key));
  const js=markup.match(/src="(\/assets\/[^"]+\.js)"/)[1];
  const bundle=await a(js,owner);
  assert.equal(bundle.status,200);
  assert(!(await bundle.text()).includes(one.key));
  const initial=await (await a('/api/cellar',owner)).json();
  assert.deepEqual([initial.wines?.length,initial.units?.length,initial.settings?.daily,initial.settings?.monthly,initial.aiConfigured],[0,0,0,0,false]);
  assert.equal(initial.restoreReason,null);
  for(const [daily,monthly] of [[.25,2],[0,2],[.25,0]]){
    const denied=await a('/api/cellar',owner,{action:'settings',daily,monthly});
    assert.equal(denied.status,400);
    assert.match((await denied.json()).error,/API key/);
  }
  const off=await (await a('/api/cellar',owner)).json();
  assert.deepEqual([off.settings.daily,off.settings.monthly,off.usage.month],[0,0,0]);
  assert.equal((await a('/api/cellar',owner,{action:'settings',daily:0,monthly:0})).status,200);
  const action=async body=>assert.equal((await a('/api/cellar',owner,body)).status,200);
  await action({action:'import',wines:[{name:fixture,vintage:2020,quantity:1}]});
  await action({action:'initializeStorage'});
  const current=await (await a('/api/cellar',owner)).json();
  assert.equal(current.wines[0].name,fixture);
  await action({action:'placeBottle',wineId:current.wines[0].id,to:{unit_id:'rack-main',shelf:1,slot:1}});
  const png=readFileSync('public/apple-touch-icon.png');
  const upload=await a('/api/assets',owner,png);
  assert.equal(upload.status,200);
  const {key}=await upload.json();
  const imagePath='/api/photo/'+key;
  assert.equal((await a(imagePath)).status,401);
  const photo=await a(imagePath,owner);
  assert.equal(photo.status,200);
  assert(Buffer.from(await photo.arrayBuffer()).equals(png));
  const backup=await (await a('/api/backup',owner)).json();
  assert.equal(backup.tables.placements.length,1);
  assert(!('owner_sessions' in backup.tables));
  assert(!JSON.stringify(backup).includes(one.key));
  const deletion={action:'deleteUnit',id:'rack-main',storageRevision:current.storageRevision,confirmed:true,placements:[[1,1,current.wines[0].id]]};
  assert.equal((await a('/api/cellar','',deletion)).status,401);
  assert.equal((await a('/api/cellar',owner,{...deletion,placements:[]})).status,400);
  await action(deletion);
  const fridgeOnly=await (await a('/api/cellar',owner)).json();
  assert.deepEqual(fridgeOnly.units.map(u=>u.kind),['fridge']);
  assert.equal(fridgeOnly.placements.length,0);
  assert.equal(fridgeOnly.wines[0].quantity,1);
  assert.equal((await a('/signout',owner,'')).status,303);
  assert.equal((await a('/api/cellar',owner)).status,401);
  const renewed=await login(a,one.key);
  await stop();
  const two=await instance();
  assert(one.key!==two.key);
  const b=await serve(two);
  assert.equal((await b('/api/cellar',renewed)).status,401);
  assert.equal((await b('/signin','','key='+one.key)).status,401);
  const other=await login(b,two.key);
  assert.equal((await (await b('/api/cellar',other)).json()).wines.length,0);
  assert.equal((await b(imagePath,other)).status,404);
  const eligibility=async()=> (await (await b('/api/backup?eligibility',other)).json()).blocker;
  const attempt=async()=> (await b('/api/backup',other,{backup,confirmed:true})).status;
  assert.equal(await eligibility(),null);
  assert.equal((await b('/api/cellar',other,{action:'saveUnit',unit:{name:'Trial',kind:'rack',shelves:2,slots:2}})).status,200);
  const emptyRack=await (await b('/api/cellar',other)).json();
  assert.match(emptyRack.restoreReason,/empty rack/);
  assert.equal(await eligibility(),emptyRack.restoreReason);
  assert.equal(await attempt(),400);
  assert.equal((await b('/api/cellar',other,{action:'deleteUnit',id:emptyRack.units[0].id,
    storageRevision:emptyRack.storageRevision,placements:[],confirmed:true})).status,200);
  assert.equal(await eligibility(),null);
  assert.equal(await attempt(),200);
  assert.equal((await (await b('/api/backup',other)).json()).tables.storage_unit_edits.length,backup.tables.storage_unit_edits.length+2);
  assert.match(await eligibility(),/empty cellar/);
  assert.equal(await attempt(),400);
  console.log('Passed missing-key spending denial, eligibility, restore after rack deletion and occupied rejection.');
  assert.equal((await (await b('/api/cellar',other)).json()).wines[0].name,fixture);
  await stop();
  writeFileSync(join(two.cwd,'.dev.vars'),'CELLAR_OWNER_KEY=\n');
  const unconfigured=await serve(two);
  assert.equal((await unconfigured('/api/cellar',other)).status,503);
  await stop();
  const third=await instance();
  const c=await serve(third);
  const firstLogin=await login(c,third.key);
  const setup={action:'finishSetup',setup:{
    requestId:crypto.randomUUID(),revision:0,previousTastes:null,tastes:{body:'full'},
    newUnits:[{kind:'fridge',name:'Kitchen',shelves:4,slots:3,temperature:50}],
    wine:{name:'First bottle',producer:'',vintage:null,type:'White'},spot:{index:0,shelf:2,slot:3}
  }};
  assert.equal((await c('/api/cellar','',setup)).status,401);
  assert.equal((await c('/api/cellar',firstLogin,setup,'https://invalid.example')).status,403);
  assert.equal((await c('/api/cellar',firstLogin,setup)).status,200);
  assert.equal((await c('/api/cellar',firstLogin,setup)).status,200);
  const onboarded=await (await c('/api/cellar',firstLogin)).json();
  assert.deepEqual([onboarded.wines.length,onboarded.wines[0].quantity,onboarded.units.length,onboarded.placements.length],[1,1,1,1]);
  assert.deepEqual([onboarded.placements[0].shelf,onboarded.placements[0].slot,onboarded.tasteProfile.preferences.body],[2,3,'full']);
  assert.deepEqual([onboarded.settings.daily,onboarded.settings.monthly,onboarded.aiConfigured],[0,0,false]);
  assert.equal(onboarded.settings.onboarding_id,setup.setup.requestId);
  console.log('Passed authenticated first-run setup, exact placement, taste and duplicate submit checks.');
  console.log('Passed two independent installations, repeat setup, login, origin checks, logout, inventory, storage, isolated photos, backup and restore, and missing-key denial.');
}finally{
  await stop();
  for(const root of roots)rmSync(root,{recursive:true,force:true,maxRetries:3});
}
