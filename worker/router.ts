import * as cellar from '../app/api/cellar/route';
import * as backup from '../app/api/backup/route';
import * as assets from '../app/api/assets/route';
import * as photo from '../app/api/photo/[id]/route';
import * as voice from '../app/api/voice/route';

type Authorize=(req:Request,env:Cloudflare.Env)=>Promise<Response|null>;
type Serve=(req:Request,env:Cloudflare.Env)=>Response|Promise<Response>;

export function createWorker(authorize:Authorize,serve:Serve){
  async function route(req:Request,env:Cloudflare.Env){
    const path=new URL(req.url).pathname;
    const get=req.method==='GET',post=req.method==='POST';
    if(!get&&req.method!=='HEAD'&&req.headers.get('Origin')!==new URL(req.url).origin)
      return new Response('Forbidden',{status:403});
    const denied=await authorize(req,env);
    if(denied)return denied;
    if(path==='/api/cellar'){
      if(get)return cellar.GET(req);
      if(post)return cellar.POST(req);
    }
    if(path==='/api/backup'){
      if(get)return backup.GET(req);
      if(post)return backup.POST(req);
    }
    if(path==='/api/assets'&&post)return assets.POST(req);
    if(path==='/api/voice'&&post)return voice.POST(req);
    const image=path.match(/^\/api\/photo\/([\w-]{1,160})$/);
    if(image){
      const context={params:Promise.resolve({id:image[1]})};
      if(get)return photo.GET(req,context);
      if(post)return photo.POST(req,context);
    }
    if(path.startsWith('/api/')||!get)return new Response('Not found',{status:404});
    return serve(req,env);
  }

  return {
    async fetch(request:Request,env:Cloudflare.Env){
      let response:Response;
      try{response=await route(request,env)}
      catch{response=Response.json({error:'Could not complete this request. Check your storage and migrations.'},{status:500})}
      const headers=new Headers(response.headers);
      headers.set('Cache-Control','private, no-store');
      headers.set('Referrer-Policy','no-referrer');
      headers.set('X-Content-Type-Options','nosniff');
      headers.set('X-Frame-Options','DENY');
      headers.set('Permissions-Policy','camera=(self), microphone=(self), geolocation=(self)');
      headers.set('Content-Security-Policy',"default-src 'self'; script-src 'self'; connect-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'");
      return new Response(response.body,{status:response.status,headers});
    }
  };
}
