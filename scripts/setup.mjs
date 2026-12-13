import {randomBytes} from 'node:crypto';
import {existsSync,readFileSync,writeFileSync} from 'node:fs';
import {build,requireStandalone,wrangler} from './tools.mjs';
requireStandalone();

if(!existsSync('.dev.vars')){
  writeFileSync('.dev.vars','CELLAR_OWNER_KEY='+randomBytes(32).toString('hex')+'\n',{mode:0o600,flag:'wx'});
  console.log('Created a unique local owner key in .dev.vars. Keep it private.');
}else if(!/^CELLAR_OWNER_KEY=[a-f0-9]{64}\r?$/m.test(readFileSync('.dev.vars','utf8'))){
  throw Error('Found an existing .dev.vars without a valid local key. Leaving it untouched. See SETUP.md.');
}
build();
// Use Wrangler's noninteractive mode only for this explicit local migration.
process.env.CI='true';
wrangler('d1','migrations','apply','DB','--local','--config','wrangler.jsonc');
if(!process.argv.includes('--starting'))console.log('Ready. Run npm start and sign in using the key from .dev.vars.');
