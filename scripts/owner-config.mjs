import {requireStandalone} from './tools.mjs';
// Prepare a separate account's bindings without making any remote call.
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {randomBytes} from 'node:crypto';
requireStandalone();
const [worker,db,id,bucket]=process.argv.slice(2);
const valid=s=>typeof s==='string'&&/^[a-z][a-z0-9-]{1,60}[a-z0-9]$/.test(s)&&!s.startsWith('cellar-local');
if(![worker,db,bucket].every(valid)||!(/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id)))
  throw Error('Expected worker name, database name, database UUID, and bucket name. Use unique lowercase names with letters, digits and hyphens.');
const target='wrangler.owner.json';
if(existsSync(target)||existsSync('.owner.secrets'))throw Error('Existing configuration or key detected. No files replaced.');
const config=JSON.parse(readFileSync('wrangler.jsonc','utf8'));
config.name=worker;
config.workers_dev=true;
delete config.dev;
Object.assign(config.d1_databases[0],{database_name:db,database_id:id});
config.r2_buckets[0].bucket_name=bucket;
writeFileSync('.owner.secrets','CELLAR_OWNER_KEY='+randomBytes(32).toString('hex')+'\n',{flag:'wx',mode:0o600});
writeFileSync(target,JSON.stringify(config,null,2)+'\n',{flag:'wx',mode:0o600});
console.log('Prepared private configuration files. No resources created and no deployment performed.');
