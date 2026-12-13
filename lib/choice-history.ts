import {researchGroup} from './explore-wines';
import {z} from 'zod';
import {chooseWine,loadScan} from './choose-wine';
import {lookupSchema,sessionIdSchema,historyRequestSchema,archivedResultSchema,archivedScanSchema,historyQuerySchema,placeSchema,coordinatesSchema,type ChoiceSession} from './choice-history-schema';
import {readText} from './http';
const searchText=(request:any,result:any)=>[request.meal,request.sourceText,result.summary,...result.picks.map((p:any)=>[p.name,p.producer,p.grape,p.region,p.vintage,p.tasteReason,p.mealReason,p.expect].join(' ')),...result.styles.map((s:any)=>s.name+' '+s.reason)].join(' ').slice(0,60000);
function decode(row:any,saved:string[]=[]):ChoiceSession{const parsed=archivedResultSchema.parse(JSON.parse(row.result_data));return {id:row.id,createdAt:row.created_at,request:historyRequestSchema.parse(JSON.parse(row.request_data)),result:parsed,scan:row.scan_data?archivedScanSchema.parse(JSON.parse(row.scan_data)):null,legacy:!!parsed.legacy,savedPickIds:saved};}
export async function chooseAndRemember(env:Cloudflare.Env,raw:unknown){
 const {lookupId,...input}=lookupSchema.parse(raw),canonical=JSON.stringify(input);
 const existing=await env.DB.prepare('SELECT * FROM choice_sessions WHERE id=?').bind(lookupId).first<any>();
 if(existing){if(existing.request_data!==canonical)throw Error('This lookup changed. Start a new search.');if(existing.status==='ready')return {...decode(existing).result,lookupId};if(existing.status==='pending')throw Error('This lookup is still being prepared. Try opening History in a moment.');const claim=await env.DB.prepare("UPDATE choice_sessions SET status='pending' WHERE id=? AND status='failed'").bind(lookupId).run();if(!claim.meta.changes)throw Error('This lookup is still being prepared.');}
 else{const claim=await env.DB.prepare("INSERT INTO choice_sessions(id,request_data,status) VALUES(?,?,'pending') ON CONFLICT(id) DO NOTHING").bind(lookupId,canonical).run();if(!claim.meta.changes)throw Error('This lookup is still being prepared.');}
 try{const {place,sourceText,...choice}=input;const scan=await loadScan(env,choice.scanId);const result=await chooseWine(env,choice);archivedResultSchema.parse(result);await env.DB.prepare("UPDATE choice_sessions SET result_data=?,scan_data=?,search_text=?,status='ready' WHERE id=?").bind(JSON.stringify(result),scan?JSON.stringify(scan):null,searchText(input,result),lookupId).run();return {...result,lookupId};}catch(e){await env.DB.prepare("UPDATE choice_sessions SET status='failed' WHERE id=? AND status='pending'").bind(lookupId).run();throw e;}
}
export async function choiceSession(db:D1Database,id:unknown){const key=sessionIdSchema.parse(id);const r=await db.prepare("SELECT * FROM choice_sessions WHERE id=? AND status='ready'").bind(key).first<any>();if(!r)throw Error('That lookup is not available.');const saved=await db.prepare('SELECT pick_id FROM choice_saved_wines WHERE session_id=? AND active=1').bind(key).all<{pick_id:string}>();return decode(r,saved.results.map(s=>s.pick_id));}
export async function choiceHistory(db:D1Database,raw:unknown){
 const q=historyQuerySchema.parse(raw),where=["s.status='ready'"],args:(string|number)[]=[];
 if(q.search){where.push("(s.search_text LIKE ? ESCAPE '\\' OR COALESCE(json_extract(s.request_data,'$.place.name'),'') LIKE ? ESCAPE '\\' OR s.created_at LIKE ? ESCAPE '\\')");const term='%'+q.search.replace(/[\\%_]/g,'\\$&')+'%';args.push(term,term,term);}
 if(q.mode==='earlier')where.push("json_extract(s.request_data,'$.mode') IS NULL");else if(q.mode!=='all'){where.push("json_extract(s.request_data,'$.mode')=?");args.push(q.mode);}
 if(q.saved)where.push('EXISTS(SELECT 1 FROM choice_saved_wines w WHERE w.session_id=s.id AND w.active=1)');
 if(q.before){where.push('s.rowid<?');args.push(q.before);}
 const rows=await db.prepare('SELECT s.*,s.rowid AS cursor FROM choice_sessions s WHERE '+where.join(' AND ')+' ORDER BY s.rowid DESC LIMIT 26').bind(...args).all<any>();const page=rows.results.slice(0,25),ids=page.map(r=>r.id);const saved=ids.length?await db.prepare('SELECT session_id,pick_id FROM choice_saved_wines WHERE active=1 AND session_id IN ('+ids.map(()=>'?').join(',')+')').bind(...ids).all<{session_id:string;pick_id:string}>():{results:[]};
 return {items:page.map(r=>{const s=decode(r,saved.results.filter(x=>x.session_id===r.id).map(x=>x.pick_id));return {id:s.id,createdAt:s.createdAt,mode:s.request.mode,place:s.request.place,meal:s.request.meal,summary:s.result.summary,legacy:s.legacy,picks:s.result.picks.filter(p=>!q.saved||s.savedPickIds.includes(p.id)).map(p=>({id:p.id,name:p.name,producer:p.producer,vintage:p.vintage,photo:p.photo,box:p.box,saved:s.savedPickIds.includes(p.id)}))};}),next:rows.results.length>25?page.at(-1)!.cursor:null};
}
export async function saveChoiceWine(db:D1Database,raw:unknown){const a=z.object({sessionId:sessionIdSchema,pickId:z.string().min(1).max(200),saved:z.boolean()}).strict().parse(raw);const session=await choiceSession(db,a.sessionId);if(!session.result.picks.some(p=>p.id===a.pickId))throw Error('This wine was not part of that lookup.');await db.prepare('INSERT INTO choice_saved_wines(session_id,pick_id,active) VALUES(?,?,?) ON CONFLICT(session_id,pick_id) DO UPDATE SET active=excluded.active,updated_at=CURRENT_TIMESTAMP').bind(a.sessionId,a.pickId,a.saved?1:0).run();return {ok:true,saved:a.saved};}
export async function labelChoicePlace(db:D1Database,raw:unknown){const a=z.object({sessionId:sessionIdSchema,place:placeSchema.nullable()}).strict().parse(raw),s=await choiceSession(db,a.sessionId);await db.prepare('UPDATE choice_sessions SET request_data=? WHERE id=?').bind(JSON.stringify({...s.request,place:a.place}),s.id).run();return {ok:true};}
export async function nearbyPlaces(raw:unknown){
 const {coordinates,kind}=z.object({coordinates:coordinatesSchema,kind:z.enum(['restaurant','store'])}).strict().parse(raw);
 const lat=Number(coordinates.latitude.toFixed(3)),lon=Number(coordinates.longitude.toFixed(3));
 const filter=kind==='restaurant'?'["amenity"~"^(restaurant|bar|pub|cafe)$"]':'["shop"~"^(alcohol|wine|beverages|supermarket|convenience)$"]';
 const query=`[out:json][timeout:8];nwr(around:500,${lat},${lon})${filter}["name"];out center 100;`;
 try{const r=await fetch('https://overpass-api.de/api/interpreter',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded','User-Agent':'Cellar private wine journal (owner-requested nearby lookup)'},body:new URLSearchParams({data:query}).toString(),signal:AbortSignal.timeout(12000)});if(!r.ok)throw Error('Place suggestions unavailable');const text=await readText(new Request('https://local.invalid',{method:'POST',body:r.body,duplex:'half'} as RequestInit),200000);const data=JSON.parse(text);if(!Array.isArray(data.elements))throw Error('Invalid places response');
 const places=data.elements.map((e:any)=>{const c=e.center??e;const id=typeof e.type==='string'&&/^(node|way|relation)$/.test(e.type)&&Number.isSafeInteger(e.id)?e.type+'/'+e.id:null;const name=typeof e.tags?.name==='string'?e.tags.name.slice(0,180):'';if(!id||!name||!Number.isFinite(c.lat)||!Number.isFinite(c.lon))return null;const distance=Math.round(111200*Math.hypot(c.lat-coordinates.latitude,(c.lon-coordinates.longitude)*Math.cos(coordinates.latitude*Math.PI/180)));return {name,osmId:id,distance,area:[e.tags?.['addr:street'],e.tags?.['addr:city']].filter(x=>typeof x==='string').join(', ').slice(0,200)};}).filter(Boolean).sort((a:any,b:any)=>a.distance-b.distance);const unique=new Map<string,any>();for(const p of places){const key=p.name.toLowerCase();if(!unique.has(key))unique.set(key,p);}return {places:[...unique.values()].slice(0,10),attribution:'© OpenStreetMap contributors'};
 }catch{throw Error('Nearby places are unavailable right now. You can type the place name instead.');}
}

// A follow-up adds evidence only. The original comparison and ordering stay intact.
export async function researchChoice(env: Cloudflare.Env, raw: unknown) {
  const {sessionId,pickId} = z.object({
    sessionId:sessionIdSchema,pickId:z.string().regex(/^seen-\d{1,2}$/),
  }).strict().parse(raw);
  const session = await choiceSession(env.DB,sessionId);
  const index = session.result.picks.findIndex(p=>p.id===pickId);
  const pick = session.result.picks[index];
  if (session.request.mode!=='explore' || !pick?.exploration) throw Error('Choose a label from Explore wines.');
  if (pick.exploration.source) return {source:pick.exploration.source};
  if (!env.OPENAI_API_KEY) throw Error('Set up your OpenAI API key in Settings.');
  const source = (await researchGroup(env,[pick])).get(pickId);
  if (!source) throw Error('No reliable source matched this label. Try including the producer and vintage.');
  const path = '$.picks['+index+'].exploration.source';
  await env.DB.prepare("UPDATE choice_sessions SET result_data=json_set(result_data,?,json(?)) WHERE id=? AND status='ready' AND json_extract(result_data,?) IS NULL")
    .bind(path,JSON.stringify(source),session.id,path).run();
  return {source:(await choiceSession(env.DB,session.id)).result.picks[index].exploration?.source};
}
