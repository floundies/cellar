import {readdirSync} from 'node:fs';
import {run} from './tools.mjs';
for(const name of readdirSync('tests').sort()){
  if(!name.endsWith('.mjs')||name.endsWith('-fixture.mjs'))continue;
  console.log('Testing',name);
  run('--import','./scripts/offline.mjs','tests/'+name);
}
