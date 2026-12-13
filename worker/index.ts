import {createWorker} from './router';
import {session} from './session';

export default createWorker(async(request,env)=>{
  const path=new URL(request.url).pathname;
  // Only the local sign-in form uses these two public assets.
  if(request.method==='GET'&&(path==='/favicon.svg'||path==='/art/evening.webp'))return null;
  return session(request,env);
},(request,env)=>env.ASSETS.fetch(request));
