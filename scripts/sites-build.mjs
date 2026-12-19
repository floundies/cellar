import {cpSync,existsSync,mkdirSync,readFileSync,readdirSync,renameSync,rmSync} from 'node:fs';
import {extname,sep} from 'node:path';
import {build as client} from 'vite';
import {build as worker} from 'esbuild';

const read=name=>JSON.parse(readFileSync('.openai/'+name+'.json','utf8'));
const manifest=read('hosting'),owner=read('cellar-owner');
if(!owner.project_id||manifest.project_id!==owner.project_id||!/^[a-f0-9]{64}$/.test(owner.digest)||
   manifest.static||manifest.d1!=='DB'||manifest.r2!=='BUCKET'||existsSync('.dev.vars'))
  throw Error('Use a dedicated private project and follow SITES.md first.');
const dir='work/sites-client';
await client({build:{outDir:dir,emptyOutDir:true}});
const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.mp4':'video/mp4','.webmanifest':'application/manifest+json'};
const files={};
for(const entry of readdirSync(dir,{recursive:true,withFileTypes:true})){
  if(entry.isDirectory())continue;
  const type=types[extname(entry.name)];
  if(!type||!entry.isFile())throw Error('Unexpected client asset.');
  const path=entry.parentPath+sep+entry.name;
  files[path.slice(dir.length).split(sep).join('/')]={type,body:readFileSync(path,'base64')};
}
if(!files['/index.html'])throw Error('Client entry missing.');
const out='work/sites-output';
rmSync(out,{force:true,recursive:true});
mkdirSync(out+'/.openai',{recursive:true});
await worker({entryPoints:['worker/sites.ts'],outfile:out+'/server/index.js',format:'esm',target:'es2022',
  bundle:true,external:['cloudflare:workers'],minify:true,legalComments:'inline',
  define:{SITE_ID:JSON.stringify(owner.project_id),OWNER_DIGEST:JSON.stringify(owner.digest),FILES:JSON.stringify(files)}});
cpSync('.openai/hosting.json',out+'/.openai/hosting.json');
cpSync('drizzle',out+'/.openai/drizzle',{recursive:true});
rmSync('dist',{recursive:true,force:true});
renameSync(out,'dist');
