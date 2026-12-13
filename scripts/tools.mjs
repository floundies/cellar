import {spawnSync} from 'node:child_process';
import {existsSync,mkdirSync} from 'node:fs';
import {resolve} from 'node:path';

export function requireStandalone(){
  if(existsSync('.openai/hosting.json')||existsSync('.openai/cellar-owner.json'))
    throw Error('This is a private Sites copy. Use a separate checkout for local or Cloudflare installation.');
}
export function toolEnv(){
  mkdirSync('work/logs',{recursive:true,mode:0o700});
  return {...process.env, X_LOCAL_EXPLORER:'false',X_LOCAL_OBSERVABILITY:'false',WRANGLER_SEND_METRICS:'false', WRANGLER_LOG_PATH:resolve('work/logs'),
    CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV:'false'};
}
export function run(file,...args){
  const child=spawnSync(process.execPath,[file,...args],{stdio:'inherit',env:toolEnv()});
  if(child.error)throw child.error;
  if(child.status!==0)process.exit(child.status??1);
}
export const wrangler=(...args)=>run('node_modules/wrangler/bin/wrangler.js',...args);
export const build=()=>run('node_modules/vite/bin/vite.js','build');
