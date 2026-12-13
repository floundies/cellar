// Read a reduced access policy on stdin. Never log its contents, even on error.
import {readFileSync,writeFileSync,existsSync} from 'node:fs';
import {createHash} from 'node:crypto';

if(['.dev.vars','.owner.secrets','wrangler.owner.json','.wrangler'].some(f=>existsSync(f)))
  throw Error('Use a dedicated clean Sites project without local installation state.');
const path='.openai/hosting.json';
const ownerPath='.openai/cellar-owner.json';
const manifest=JSON.parse(readFileSync(path,'utf8'));
const id=manifest.project_id;
let policy;
try{policy=JSON.parse(readFileSync(0,'utf8'))}catch{throw Error('Expected a reduced access policy via stdin.')}
const owner=policy?.allowed_users?.[0];
const empty=value=>Array.isArray(value)&&value.length===0;
if(!id||policy?.project_id!==id||policy.access_mode!=='custom'||!Array.isArray(policy.allowed_users)||
  policy.allowed_users.length!==1||owner?.role!=='owner'||owner.pending||owner.is_external||
  !owner.account_user_id||!/^\S+@[^@\s,]+$/.test(owner.email??'')||policy.external_visitor_count||
  !empty(policy.allowed_groups)||!empty(policy.allowed_workspace_group_ids)||!empty(policy.allowed_tenant_group_ids)||
  !Array.isArray(policy.allowed_account_user_ids)||policy.allowed_account_user_ids.some(x=>x!==owner.account_user_id)||
  (policy.allowed_editors??[]).some(e=>e.account_user_id!==owner.account_user_id||e.pending||e.is_external))
  throw Error('Cannot verify a single private owner for this Site. Stop before deployment.');
if(manifest.static||manifest.d1&&manifest.d1!=='DB'||manifest.r2&&manifest.r2!=='BUCKET')
  throw Error('Unexpected existing bindings. No changes made.');
const email=owner.email.trim().toLowerCase();
const digest=createHash('sha256').update(JSON.stringify([id,'email',email])).digest('hex');
const value=JSON.stringify({project_id:id,digest},null,2)+'\n';
if(existsSync(ownerPath)){
  if(readFileSync(ownerPath,'utf8')!==value)throw Error('The original owner configuration differs. No changes made.');
}else writeFileSync(ownerPath,value,{mode:0o600,flag:'wx'});
writeFileSync(path,JSON.stringify({...manifest,d1:'DB',r2:'BUCKET'},null,2)+'\n');
console.log('Prepared private Sites bindings. No deployment performed.');
