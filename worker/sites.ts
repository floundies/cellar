// Only bundle this entry for private ChatGPT Sites, behind its identity gateway.
// Never use it as a Wrangler entry or expose it through another proxy.
import {createWorker} from './router';

declare const SITE_ID:string;
declare const OWNER_DIGEST:string;
declare const FILES:Record<string,{body:string,type:string}>;

async function digest(kind:string,value:string){
  const bytes=new TextEncoder().encode(JSON.stringify([SITE_ID,kind,value]));
  const hash=await crypto.subtle.digest('SHA-256',bytes);
  return Array.from(new Uint8Array(hash),n=>n.toString(16).padStart(2,'0')).join('');
}

async function authorize(request:Request,env:Cloudflare.Env){
  const url=new URL(request.url);
  const forbidden=()=>new Response('This cellar is private.',{status:403});
  if(url.protocol!=='https:')return forbidden();
  const id=request.headers.get('oai-authenticated-user-id')?.trim();
  if(!id){
    if(request.method==='GET'&&url.pathname==='/')
      return new Response(null,{status:302,headers:{Location:'/signin-with-chatgpt?return_to=%2F'}});
    return Response.json({error:'Sign in to Cellar.'},{status:401,headers:{'X-Cellar-Session':'expired'}});
  }
  if(request.method==='POST'&&url.pathname==='/signout')
    return new Response(null,{status:303,headers:{Location:'/signout-with-chatgpt?return_to=%2F'}});
  if(id.includes(','))return forbidden();
  const user=await digest('id',id);
  const read=()=>env.DB.prepare('SELECT digest FROM sites_owner WHERE id=1').first<{digest:string}>();
  let owner=await read();
  if(!owner){
    // Only the verified policy owner's first visit can claim this private Site.
    const email=request.headers.get('oai-authenticated-user-email')?.trim().toLowerCase();
    if(!email||await digest('email',email)!==OWNER_DIGEST)return forbidden();
    await env.DB.prepare('INSERT OR IGNORE INTO sites_owner(id,digest) VALUES (1,?)').bind(user).run();
    owner=await read();
  }
  return owner?.digest===user?null:forbidden();
}

function serve(request:Request){
  const path=new URL(request.url).pathname;
  const key=path==='/'?'/index.html':path;
  if(!Object.hasOwn(FILES,key))return new Response('Not found',{status:404});
  const file=FILES[key];
  return new Response(Uint8Array.from(atob(file.body),c=>c.charCodeAt(0)),{headers:{'Content-Type':file.type}});
}

export default createWorker(authorize,serve);
