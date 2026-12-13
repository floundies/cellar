import {wrangler} from './tools.mjs';
wrangler('deploy','--dry-run','--config','wrangler.jsonc','--outdir','work/worker');
