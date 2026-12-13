import {readText} from '../lib/http';
import {login} from './login';

const lifetime=7*24*60*60;
const bytes=new TextEncoder();
const hex=(data:ArrayBuffer)=>Array.from(new Uint8Array(data),n=>n.toString(16).padStart(2,'0')).join('');
const hash=(value:string)=>crypto.subtle.digest('SHA-256',bytes.encode(value));
export const validKey=(value?:string)=>typeof value==='string'&&/^[a-f0-9]{64}$/.test(value);

async function matches(a:string,b:string){
  const first=new Uint8Array(await hash(a)),second=new Uint8Array(await hash(b));
  let difference=0;
  for(let i=0;i<first.length;i++)difference|=first[i]^second[i];
  return difference===0;
}
// Both inputs are fixed-width independent random secrets. Rotating the key
// invalidates earlier sessions even if a stale database is restored.
const digest=async(key:string,token:string)=>hex(await hash('cellar/session/'+key+'/'+token));
function cookie(secure:boolean){
  return secure?'__Host-cellar':'cellar_local';
}
function redirect(secure:boolean,token=''){
  const value=cookie(secure)+'='+token+'; HttpOnly; Path=/; SameSite=Strict; Max-Age='+(token?lifetime:0)+(secure?'; Secure':'');
  return new Response(null,{status:303,headers:{Location:'/','Set-Cookie':value}});
}
export async function session(req:Request,env:Cloudflare.Env):Promise<Response|null>{
  const url=new URL(req.url);
  const secure=url.protocol==='https:';
  if(!secure&&!['127.0.0.1','localhost','[::1]'].includes(url.hostname))return new Response('HTTPS required',{status:403});
  if(!validKey(env.CELLAR_OWNER_KEY))return new Response('Owner key is not configured.',{status:503});
  const key=env.CELLAR_OWNER_KEY!;
  if(req.method!=='GET'&&req.method!=='HEAD'&&req.headers.get('Origin')!==url.origin)
    return new Response('Forbidden',{status:403});
  const name=cookie(secure)+'=';
  const token=req.headers.get('cookie')?.split(';').map(s=>s.trim()).find(v=>v.startsWith(name))?.slice(name.length);
  const now=Math.floor(Date.now()/1000);
  const id=token&&validKey(token)?await digest(key,token):null;
  if(url.pathname==='/signout'&&req.method==='POST'){
    if(id)await env.DB.prepare('DELETE FROM owner_sessions WHERE digest=?').bind(id).run();
    return redirect(secure);
  }
  if(url.pathname==='/signin'&&req.method==='POST'){
    if(req.headers.get('content-type')?.split(';')[0]!=='application/x-www-form-urlencoded')
      return new Response('Form required',{status:415});
    let submitted;
    try{submitted=new URLSearchParams(await readText(req,512)).get('key')??''}
    catch{return new Response('Invalid form',{status:400})}
    if(!await matches(submitted,key))return login(true);
    const fresh=hex(crypto.getRandomValues(new Uint8Array(32)).buffer);
    await env.DB.batch([
      env.DB.prepare('DELETE FROM owner_sessions WHERE expires<=? OR digest=?').bind(now,id??''),
      env.DB.prepare('INSERT INTO owner_sessions (digest,expires) VALUES (?,?)').bind(await digest(key,fresh),now+lifetime),
    ]);
    return redirect(secure,fresh);
  }
  if(id&&await env.DB.prepare('SELECT 1 FROM owner_sessions WHERE digest=? AND expires>?').bind(id,now).first())return null;
  if(req.method==='GET'&&url.pathname==='/')return login();
  return Response.json({error:'Sign in to Cellar.'},{status:401,headers:{'X-Cellar-Session':'expired'}});
}
