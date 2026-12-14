// Private handlers. Authentication and same-origin checks run in worker/index.ts before dispatch.
import {limits} from '../../../lib/backup-limits';
import {readText} from '../../../lib/http';
import {env} from 'cloudflare:workers';import {backup,restore,restoreBlocker} from '../../../lib/backup';
export async function GET(req:Request){try{
 const result=new URL(req.url).searchParams.has('eligibility')
   ? {blocker:await restoreBlocker(env.DB)}
   : await backup(env.DB);
 return Response.json(result,{headers:{'Cache-Control':'private,no-store'}})}catch(e){return Response.json({error:(e as Error).message},{status:400})}}
export async function POST(req:Request){if(req.headers.get('origin')!==new URL(req.url).origin)return new Response('Forbidden',{status:403});try{if(Number(req.headers.get('content-length')??0)>limits.request)throw Error('Backup records exceed 15 MB');const text=await readText(req,limits.request);const a=JSON.parse(text);if(a.confirmed!==true)throw Error('Confirm restoration first');return Response.json(await restore(env.DB,a.backup));}catch(e){return Response.json({error:(e as Error).message},{status:400})}}
