import {existsSync} from 'node:fs';
import {build,requireStandalone} from './tools.mjs';
if(existsSync('.openai/hosting.json'))await import('./sites-build.mjs');
else{requireStandalone();build()}
