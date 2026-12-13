import {spawnSync} from 'node:child_process';
import {mkdirSync} from 'node:fs';
import {resolve} from 'node:path';

export function run(file,...args){
  mkdirSync('work/logs',{recursive:true,mode:0o700});
  const child=spawnSync(process.execPath,[file,...args],{stdio:'inherit',env:{
    ...process.env, WRANGLER_SEND_METRICS:'false', WRANGLER_LOG_PATH:resolve('work/logs'),
    CLOUDFLARE_LOAD_DEV_VARS_FROM_DOT_ENV:'false'
  }});
  if(child.error)throw child.error;
  if(child.status!==0)process.exit(child.status??1);
}
export const wrangler=(...args)=>run('node_modules/wrangler/bin/wrangler.js',...args);
export const build=()=>run('node_modules/vite/bin/vite.js','build');
