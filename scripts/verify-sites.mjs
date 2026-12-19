// Offline test of the actual private Worker bundle with simulated Sites identity.
import {cpSync,mkdirSync,mkdtempSync,readFileSync,readdirSync,rmSync,symlinkSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {registerHooks} from 'node:module';
import {DatabaseSync} from 'node:sqlite';
import assert from 'node:assert/strict';

const cwd=mkdtempSync(join(tmpdir(),'cellar-sites-'));
const run=(script,input)=>{
  const result=spawnSync(process.execPath,['scripts/'+script+'.mjs'],{cwd,encoding:'utf8',input:JSON.stringify(input),timeout:90000});
  if(result.error)throw result.error;
  return result;
};
const good=result=>assert.equal(result.status,0,result.stderr.slice(-750));
const rejected=result=>assert.notEqual(result.status,0);
const db=new DatabaseSync(':memory:');
try{
  for(const f of ['app','lib','public','scripts','drizzle','worker','package.json','postcss.config.mjs','tsconfig.json','vite.config.ts','index.html'])
    cpSync(f,join(cwd,f),{recursive:true});
  symlinkSync(resolve('node_modules'),join(cwd,'node_modules'),'junction');
  const project_id='test-project';
  const email=['owner','example.test'].join('@');
  const user={role:'owner',email,account_user_id:'one'};
  const policy={project_id,access_mode:'custom',allowed_groups:[],allowed_workspace_group_ids:[],allowed_tenant_group_ids:[],
    allowed_users:[user],allowed_account_user_ids:['one']};
  mkdirSync(join(cwd,'.openai'));
  writeFileSync(join(cwd,'.openai/hosting.json'),JSON.stringify({project_id}));
  rejected(run('setup'));
  rejected(run('build'));
  for(const change of [{access_mode:'public'},{project_id:'wrong'},{allowed_users:[]},{allowed_users:[user,user]},
    {allowed_groups:[{}]},{allowed_tenant_group_ids:['two']},{allowed_account_user_ids:['two']},{allowed_editors:[{account_user_id:'two'}]},
    {allowed_users:[{...user,pending:true}]},{allowed_users:[{...user,is_external:true}]}])
    rejected(run('configure-sites',{...policy,...change}));
  good(run('configure-sites',policy));
  good(run('configure-sites',policy));
  rejected(run('configure-sites',{...policy,allowed_users:[{...user,email:'changed'+email}]}));
  good(run('build'));
  const out=join(cwd,'dist');
  assert.deepEqual(readdirSync(out).sort(),['.openai','server']);
  assert.deepEqual(JSON.parse(readFileSync(join(out,'.openai/hosting.json'))),{project_id,d1:'DB',r2:'BUCKET'});
  const entry=join(out,'server/index.js');
  assert(!readFileSync(entry,'utf8').includes(email));
  for(const file of readdirSync('drizzle').sort()){
    const sql=readFileSync(join(out,'.openai/drizzle',file),'utf8');
    assert.equal(sql,readFileSync(join('drizzle',file),'utf8'));
    db.exec(sql);
  }
  // Substitute only the platform module. Keep the built route and identity checks intact.
  globalThis.testBindings={DB:{prepare(sql){
    const stmt=db.prepare(sql);
    const bind=(...args)=>({first:async()=>stmt.get(...args),run:async()=>stmt.run(...args),bind});
    return bind();
  }}};
  const hooks=registerHooks({resolve(specifier,context,next){
    return specifier==='cloudflare:workers'?{shortCircuit:true,url:'data:text/javascript,export const env=globalThis.testBindings'}:next(specifier,context);
  }});
  const worker=(await import(pathToFileURL(entry))).default;
  hooks.deregister();
  const origin='https://cellar.example.test';
  const get=(path,headers={},method='GET')=>worker.fetch(new Request(origin+path,{headers,method}),globalThis.testBindings);
  const owner={'oai-authenticated-user-id':'first','oai-authenticated-user-email':email.toUpperCase()};
  const other={...owner,'oai-authenticated-user-id':'other'};
  assert.equal((await get('/')).headers.get('Location'),'/signin-with-chatgpt?return_to=%2F');
  for(const path of ['/api/cellar','/api/backup','/api/backup?eligibility','/api/photo/x','/art/evening.webp'])assert.equal((await get(path)).status,401);
  assert.equal((await get('/',{...other,'oai-authenticated-user-email':'different'+email})).status,403);
  assert.equal((await get('/api/cellar',owner,'POST')).status,403);
  assert.equal(db.prepare('SELECT COUNT(*) n FROM sites_owner').get().n,0);
  const home=await get('/',owner);
  assert.equal(home.status,200);
  const script=(await home.text()).match(/src="(\/assets\/[^"]+\.js)"/)[1];
  assert.equal((await get(script,owner)).status,200);
  assert.equal((await get('/art/evening.webp',owner)).headers.get('Content-Type'),'image/webp');
  const movie='/brand/cellar-doors.mp4';
  const film=readFileSync('public'+movie);
  const range=(bytes,identity=owner)=>get(movie,{...identity,Range:'bytes='+bytes});
  assert.equal((await range('0-1',{})).status,401);
  assert.equal((await range('0-1',other)).status,403);
  assert.equal((await get('/brand/cellar-doors.webp',owner)).headers.get('Content-Type'),'image/webp');
  const full=await get(movie,owner);
  assert.equal(full.status,200);
  assert.equal(full.headers.get('Content-Type'),'video/mp4');
  assert(Buffer.from(await full.arrayBuffer()).equals(film));
  for(const [spec,start,end] of [['0-1',0,1],['-5',film.length-5,film.length-1],[(film.length-3)+'-',film.length-3,film.length-1]]){
    const part=await range(spec);
    assert.equal(part.status,206);
    assert.equal(part.headers.get('Content-Range'),'bytes '+start+'-'+end+'/'+film.length);
    assert(Buffer.from(await part.arrayBuffer()).equals(film.subarray(start,end+1)));
  }
  assert.equal((await range(film.length+'-')).status,416);
  assert.equal((await get('/',{'oai-authenticated-user-id':'first'})).status,200);
  for(const path of ['/','/api/cellar','/api/backup','/api/backup?eligibility','/api/photo/x',script])assert.equal((await get(path,other)).status,403);
  assert.equal((await get('/signout',{...owner,Origin:origin},'POST')).headers.get('Location'),'/signout-with-chatgpt?return_to=%2F');
  console.log('Passed private Sites build, migrations, policy checks, sign-in, owner binding, assets, origin check and sign-out.');
}finally{
  db.close();
  rmSync(cwd,{recursive:true,force:true,maxRetries:3});
}
