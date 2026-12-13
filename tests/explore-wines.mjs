import {isolatedDB, modules} from './sommelier-fixture.mjs';
import {readFileSync,writeFileSync} from 'node:fs';
import ts from 'typescript';
import assert from 'node:assert/strict';

const added=['choice-history-schema','choose-wine','choice-history','http','cellar-life','discovery-catalog','backup-limits','backup'];
for (const name of added) {
  let code=ts.transpileModule(readFileSync('lib/'+name+'.ts','utf8'), {
    compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022},
  }).outputText;
  for (const dep of [...modules,...added]) code=code.replaceAll("'./"+dep+"'", "'./"+dep+".mjs'");
  writeFileSync('work/sommelier-tests/'+name+'.mjs',code);
}
const {chooseAndRemember,choiceHistory,choiceSession,researchChoice,saveChoiceWine}=await import('../work/sommelier-tests/choice-history.mjs');
const {saveRecommendationFeedback}=await import('../work/sommelier-tests/recommendation-feedback.mjs');
const {backup,restore}=await import('../work/sommelier-tests/backup.mjs');
const {db,sql}=isolatedDB();
sql.prepare('INSERT INTO settings(id,daily,monthly,taste_preferences) VALUES(1,20,100,?)').run(JSON.stringify({likes:'Private preference'}));
const scanId='a'.repeat(64),photo='asset-'+'b'.repeat(64);
const label=i=>({
  name:'Sample '+i,producer:'Test vineyard',vintage:2020,region:'Test',type:'Red',grape:null,
  price:null,currency:'Unknown',priceUnit:'unknown',priceNote:'',confidence:'high',photoIndex:0,
  box:{x:.2,y:.1,width:.3,height:.5},where:'Wine '+i,
});
let wines=[label(1),label(2),label(3),label(4),label(5),label(5),{...label(6),confidence:'low'}];
const env={DB:db,OPENAI_API_KEY:'mock-only',BUCKET:{
  async get(key){return {json:async()=>key.includes('choice-source')?[photo]:{wines,dishes:[],warnings:[]}}}
}};
const original=globalThis.fetch;
const requests=[];
let bad='',researchFails=false;
const url='https://example.org/wine';
globalThis.fetch=async(endpoint,init)=>{
  assert.equal(endpoint,'https://api.openai.com/v1/responses');
  const body=JSON.parse(init.body),data=JSON.parse(body.input);
  requests.push(body);
  let parsed;
  if(body.tools){
    if(researchFails)return Response.json({}, {status:503});
    parsed={sources:data.map(({id})=>({id,note:'Producer note',url:data.length>1&&id==='seen-1'?'https://example.org/uncited':url,
      vintage:id==='seen-2'?2018:id==='seen-4'?null:2020}))};
  }else{
    const picks=data.wines.map(({id})=>({id,fit:'Good match',adventure:true,tasteReason:'Match for '+id,expect:'General profile',uncertainty:''})).reverse();
    if(bad==='unknown')picks[0].id='seen-99';
    if(bad==='missing')picks.shift();
    if(bad==='duplicate')picks.push(picks[0]);
    parsed={summary:'Try seen-0',picks};
  }
  return Response.json({status:'completed',output:[
    {type:'web_search_call',action:{sources:[{url}]}},
    {type:'message',content:[{type:'output_text',text:JSON.stringify(parsed)}]},
  ]});
};
const run=(extra={})=>chooseAndRemember(env,{lookupId:crypto.randomUUID(),mode:'explore',scanId,...extra});
try{
  const lookupId=crypto.randomUUID();
  const result=await run({lookupId});
  assert.equal(result.picks.length,5);
  assert.equal(result.picks[0].name,'Sample 5');
  assert.equal(result.picks.filter(p=>p.exploration.adventure).length,1);
  assert(!result.picks[0].exploration.adventure);
  assert.equal(result.picks[1].photo,photo);
  assert(!result.summary.includes('seen-'));
  assert(result.picks.every(p=>!p.tasteReason.includes('seen-')&&p.recommendationId&&p.wineId===null));
  assert.equal(result.picks.filter(p=>p.exploration.source).length,3);
  assert.equal(result.picks[0].exploration.source.vintage,null);
  assert(!result.picks[2].exploration.source,'reject another vintage');
  assert(!result.picks[3].exploration.source,'reject uncited URL');
  assert.equal(requests.length,3);
  for(const r of requests.filter(r=>r.tools)){
    assert(!r.input.includes('Private preference')&&!r.input.includes(photo));
    assert(JSON.parse(r.input).length<=4);
  }
  assert(!requests.at(-1).tools);
  assert(requests.at(-1).input.includes('Private preference'));
  assert(!requests.at(-1).input.includes('uncited'));
  assert((await run({lookupId})).picks[0].recommendationId===result.picks[0].recommendationId);
  assert.equal(requests.length,3);
  const pick=result.picks[3],key={sessionId:lookupId,pickId:pick.id};
  await researchChoice(env,key);
  await researchChoice(env,key);
  assert.equal(requests.length,4,'follow-up source retained');
  assert.equal((await choiceSession(db,lookupId)).result.picks[3].exploration.source.url,url);
  await assert.rejects(researchChoice(env,{...key,pickId:'seen-99'}));
  await saveChoiceWine(db,{...key,saved:true});
  assert.equal((await choiceHistory(db,{mode:'explore',saved:true})).items[0].picks[0].id,pick.id);
  const snapshot=await backup(db),copy=isolatedDB();
  await restore(copy.db,snapshot);
  assert.deepEqual(await choiceSession(copy.db,lookupId),await choiceSession(db,lookupId));
  sql.prepare("UPDATE settings SET taste_preferences='{}'").run();
  const quick=await run({research:false});
  assert.equal(requests.length,5);
  assert.equal(quick.picks[0].id,'seen-0');
  assert(quick.picks.every(p=>p.exploration.fit==='Style guide'&&!p.exploration.adventure));
  await saveRecommendationFeedback(db,{recommendationId:pick.recommendationId,requestId:crypto.randomUUID(),verdict:'loved',notes:'Test feedback'});
  wines=[label(1)];
  researchFails=true;
  const single=await run();
  assert.equal(single.picks.length,1);
  assert.equal(single.picks[0].exploration.source,null);
  assert(single.warnings.length);
  assert(requests.at(-1).input.includes('Test feedback'));
  wines=[{...label(1),confidence:'low'}];
  const count=requests.length;
  assert.equal((await run()).status,'needs_photo');
  assert.equal(count,requests.length);
  wines=Array.from({length:24},(_,i)=>label(i));
  assert.equal((await run({research:false})).picks.length,24);
  sql.prepare("UPDATE recommendation_feedback SET created_at='2020-01-01'").run();
  for(let n=0;n<3;n++)await run({research:false});
  assert(requests.at(-1).input.includes('Test feedback'),'recent comparisons do not crowd out prior reactions');
  for(bad of ['missing','duplicate','unknown'])await assert.rejects(run({research:false}),/match the comparison/);
  bad='';
  sql.prepare('UPDATE settings SET daily=0').run();
  await assert.rejects(run(),/limit/);
  for(const table of ['inventory','wines','events','placements'])assert.equal(sql.prepare('SELECT COUNT(*) n FROM '+table).get().n,0);
  console.log('Explore wines passed');
} finally { globalThis.fetch=original; }
