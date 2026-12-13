import {existsSync} from 'node:fs';
import {spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {once} from 'node:events';
import {setTimeout as delay} from 'node:timers/promises';
import {requireStandalone,run,toolEnv} from './tools.mjs';

requireStandalone();
const host='127.0.0.1';
const port=Number(process.env.CELLAR_PORT??8787);
if(!Number.isInteger(port)||port<1024||port>65535)throw Error('Choose CELLAR_PORT between 1024 and 65535.');
const probe=createServer();
try{
  probe.listen(port,host);
  await once(probe,'listening');
  await new Promise(resolve=>probe.close(resolve));
}catch(error){
  if(error.code==='EADDRINUSE')throw Error('Port '+port+' is busy. Choose another CELLAR_PORT or stop the existing server.');
  throw error;
}
if(process.argv.includes('--install')){
  const [major,minor]=process.versions.node.split('.').map(Number);
  if(major<22||(major===22&&minor<19)||!process.env.npm_execpath)
    throw Error('Use Node.js 22.19 or newer and npm run local.');
  if(!existsSync('node_modules/.package-lock.json'))
    run(process.env.npm_execpath,'ci','--ignore-scripts','--no-audit','--no-fund','--include=dev');
  run('scripts/setup.mjs','--starting');
}
if(!existsSync('.dev.vars')||!existsSync('dist/client/index.html'))throw Error('Run npm run local first.');
const url='http://'+host+':'+port;
const child=spawn(process.execPath,['node_modules/wrangler/bin/wrangler.js','dev','--local','--config','wrangler.jsonc',
  '--ip',host,'--port',String(port),'--inspector-port','0','--show-interactive-dev-session=false'],{stdio:'inherit',env:toolEnv()});
let stopped=false;
function stop(){
  stopped=true;
  if(child.exitCode===null&&!child.signalCode)child.kill('SIGTERM');
}
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,stop);
child.once('exit',code=>{
  if(!stopped)process.exitCode=code||1;
  stopped=true;
});

async function verify(){
  for(let attempt=0;attempt<100&&!stopped;attempt++){
    const get=path=>fetch(url+path,{redirect:'manual',signal:AbortSignal.timeout(1500)});
    let home;
    try{home=await get('/')}catch{await delay(200);continue}
    if(home.status!==200||!(await home.text()).includes('Owner key')||
       (await get('/api/cellar')).status!==401||(await get('/cdn-cgi/local/explorer/api')).status!==401)
      throw Error('Owner sign-in check failed. Stopping Cellar.');
    console.log('\nCellar is ready at '+url+' (sign-in verified).');
    console.log('Open .dev.vars privately and enter the value after CELLAR_OWNER_KEY=. Stop with Ctrl+C. Restart with npm start.');
    return;
  }
  if(!stopped)throw Error('Cellar did not start in time.');
}
try{await verify()}catch(error){
  if(!stopped){stop();console.error(error.message);process.exitCode=1}
}
