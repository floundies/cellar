import {existsSync} from 'node:fs';
import {wrangler} from './tools.mjs';
if(!existsSync('.dev.vars')||!existsSync('dist/index.html'))throw Error('Run npm run setup first.');
wrangler('dev','--local','--config','wrangler.jsonc','--ip','127.0.0.1','--port','8787','--inspector-port','0','--show-interactive-dev-session=false');
