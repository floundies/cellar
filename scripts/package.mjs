import {requireStandalone,wrangler} from './tools.mjs';
requireStandalone();
wrangler('deploy','--dry-run','--config','wrangler.jsonc','--outdir','work/worker');
