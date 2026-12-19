// Local guard for tracked and new non-ignored files. Never print matched values.
import {execFileSync} from 'node:child_process';
import {readFileSync,lstatSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {extname} from 'node:path';
const files=execFileSync('git',['ls-files','--cached','--others','--exclude-standard','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
const findings=[];
// Only reviewed screenshots belong outside the app's public asset directory.
const screenshots=new Set(['overview','tonight','racks','journal'].map(name=>'docs/screenshots/'+name+'.webp'));
const warn=(file,problem)=>findings.push(file+' — '+problem);
for(const file of files){
  if(/(^|\/)(?:\.dev\.vars|\.env(?!\.example$)|\.owner\.secrets|\.openai|\.wrangler|\.cellar|private-import|photos|backups|outputs|work|dist|node_modules|wrangler\.owner)(?:[./]|$)/i.test(file)||
    /\.(?:pem|key|p12|pfx|sqlitedb|sqlite3?|db|tar|gz|zip|csv|log|heic|jpe?g)$/i.test(file))warn(file,'local data or private configuration');
  if(lstatSync(file).isSymbolicLink()){warn(file,'unexpected symlink');continue}
  const bytes=readFileSync(file);
  if(file==='public/brand/cellar-doors.mp4'){
    // Only the reviewed silent opening movie is approved for distribution.
    if(createHash('sha256').update(bytes).digest('hex')!=='daa0df71a8b002c280dfe42073f51119401237bf70a47a4e29918dc0772f545f')
      warn(file,'opening movie changed; review content and metadata');
  }else if(file.startsWith('docs/screenshots/')){
    if(!screenshots.has(file)||bytes.toString('ascii',0,4)!=='RIFF'||bytes.toString('ascii',8,12)!=='WEBP'||
      bytes.includes('EXIF')||bytes.includes('XMP '))warn(file,'unreviewed screenshot or embedded metadata');
  }else if(bytes.includes(0)&&(!file.startsWith('public/')||!['.webp','.png'].includes(extname(file))))warn(file,'unexpected binary');
  const source=bytes.toString('utf8');
  if(/(?:sk-(?:proj-)?[\w-]{24,}|gh[pousr]_[\w]{30,}|github_pat_[\w]{25,}|-----BEGIN [A-Z ]*PRIVATE KEY-----|(?:OPENAI_API_KEY|CELLAR_OWNER_KEY)\s*=\s*["']?[a-zA-Z0-9_\-]{20,})/.test(source))warn(file,'credential pattern');
  if(/appgprj_[a-z\d]{15,}|[\w.+-]+@[\w.-]+\.[a-z]{2,}|\/(?:Users|home)\/[\w.-]+\//i.test(source))warn(file,'review potential personal identifier');
  if(file==='.env.example'&&/^[A-Z_]+=\S/m.test(source))warn(file,'example must contain blank values');
}
if(findings.length){console.error(findings.join('\n'));process.exitCode=1}
else console.log('Release checks passed across '+files.length+' files. Review history and media separately.');
