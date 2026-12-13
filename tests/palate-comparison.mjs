import {isolatedDB,seed} from './sommelier-fixture.mjs';
import assert from 'node:assert/strict';
const {wineSchema,identity}=await import('../work/sommelier-tests/domain.mjs');
const {reviewsForWine}=await import('../work/sommelier-tests/evidence.mjs');
const {studyTraits,studyWorld,rankComparison,describeWine}=await import('../work/sommelier-tests/palate-comparison.mjs');
const {tasteProfile,compactTaste,candidateProfile}=await import('../work/sommelier-tests/taste.mjs');
const {validateReviews,researchPalate}=await import('../work/sommelier-tests/palate-research.mjs');
const url='https://example.org/review';
const review=(extra={})=>({kind:'Critic',publisher:'Test critic',url,vintage:2021,note:'Sample source',
  score:90,scale:100,body:'full',fruit:'red',acidity:'medium',tannins:'balanced',sweetness:'dry',oak:'subtle',...extra});
function make(index,patch={},rows=[]) {
  const w={...wineSchema.parse({producer:'Test winery',name:'Test bottle '+index,vintage:2021,type:'Red',quantity:0,
    purchasePrice:20+index,personalRating:5-index*.4,...patch}),id:'sample-'+index,version:0,photo:null};
  if(rows.length)w.sourceMetadata={...w.sourceMetadata,palateReviews:{identity:identity(w),rows}};
  return w;
}
const set=Array.from({length:6},(_,i)=>make(i,{},[
  review({score:96-i,oak:i<3?'pronounced':'subtle'}),
  review({kind:'Community',publisher:'Test group',scale:5,score:3+.2*i,oak:null}),
]));
const taste=tasteProfile(set,[],{oak:'subtle'});
assert.equal(taste.learned.length,1);
assert.equal(taste.learned[0].level,'pronounced');
assert.equal(compactTaste(taste).preferences.oak,'subtle');
assert.equal(compactTaste(taste).palatePatterns.observedAssociations.length,1);
assert.equal(candidateProfile(set[0]).publishedTraits.find(r=>r.trait==='oak').level,'pronounced');
assert.equal(tasteProfile(set.slice(0,4),[],{}).learned.length,0);
const repeated=tasteProfile([set[0]],[5,3].map(rating=>({kind:'drink',rating,wine_id:set[0].id})),{});
const first=studyTraits([set[0]],repeated.evidence)[0];
assert.equal(first.total,1);assert.equal(first.groups[0].mean,4);
assert.equal(tasteProfile([make(8,{personalRating:null},[review()])],[],{}).ratedWines,0);
const world=studyWorld(set,taste.evidence);
assert.deepEqual(world.reviewers.map(g=>g.rho),[1,-1]);
assert.equal(world.price.rho,-1);assert.equal(world.median,22.5);
assert.equal(world.valuePicks.length,3);
const euro=make(7,{priceCorrections:[{id:'purchase',low:20,high:20,currency:'EUR'}]});
assert.equal(studyWorld([euro],tasteProfile([euro],[],{}).evidence).purchases.length,0);
assert.equal(rankComparison(set.map(()=>({stars:4,value:10}))).rho,null);
assert.equal(rankComparison([{stars:3,value:80},{stars:4,value:92}]).rho,null);
assert.deepEqual(rankComparison([{stars:3,value:80},{stars:3,value:92},{stars:5,value:91}]).mine,[1.5,1.5,3]);
const conflict=make(1,{},[review(),review({kind:'Community',body:'light'})]);
assert.equal(describeWine(conflict).rows[0].basis,'Disputed');
const exact=make(1,{},[review(),review({vintage:null,body:'light'})]);
assert.equal(describeWine(exact).rows[0].level,'full');
assert.equal(reviewsForWine({...exact,name:'New identity'}).length,0);
const mixed=make(1,{sourceMetadata:{research:{profile:{body:'full',source_urls:[url],basis:'mixed'}}}});
assert.equal(describeWine(mixed).rows[0].usable,false);
const unconfirmed=make(3,{sourceMetadata:{vintage:2021,vintage_confirmed:false}},[review()]);
assert.equal(studyWorld([unconfirmed],tasteProfile([unconfirmed],[],{}).evidence).reviewers.length,0);
const imported=make(1,{sourceMetadata:{ratings:['critic_score','customer_approval_percent'].map(rating_type=>({
  source:'Test',value:93,scale:100,rating_type,verification_status:'prior_chat_research_unverified',vintage:2021,vintage_basis:'exact_vintage'}))}});
assert.equal(studyWorld([imported],tasteProfile([imported],[],{}).evidence).reviewers.length,0);
const checked=validateReviews({reviews:[review(),review({url:'https://example.net/not-cited'}),review({vintage:2019}),
  review({score:102}),review({kind:'Producer'}),review({url:'javascript:alert(1)'})]},new Set([url]),2021);
assert.deepEqual(checked.map(r=>r.score),[90,null,null]);
const {db,sql}=isolatedDB(),sample=make(0,{quantity:1,notes:'Private note'});
await seed(sql,[sample]);
sql.prepare("INSERT INTO settings(id,daily,monthly,taste_preferences) VALUES(1,1,10,'{}')").run();
const env={DB:db,OPENAI_API_KEY:'mock'};
let change=false,empty=false,calls=0;
const original=globalThis.fetch;
try{
  globalThis.fetch=async(endpoint,init)=>{
    calls++;const body=JSON.parse(init.body);
    assert.equal(endpoint,'https://api.openai.com/v1/responses');
    assert.deepEqual(Object.keys(JSON.parse(body.input)).sort(),['country','grape','name','producer','region','type','vintage']);
    if(change)sql.prepare("UPDATE wines SET data=json_set(data,'$.notes','Concurrent edit')").run();
    return Response.json({status:'completed',output:[
      {type:'web_search_call',action:{sources:[{url}]}},
      {type:'message',content:[{type:'output_text',text:JSON.stringify({reviews:empty?[]:[review()]})}]},
    ]});
  };
  assert.equal((await researchPalate(env,sample.id)).count,1);
  const stored=()=>JSON.parse(sql.prepare('SELECT data FROM wines').get().data);
  assert.equal(stored().personalRating,5);assert.equal(stored().notes,'Private note');
  assert.equal(reviewsForWine(stored()).length,1);
  assert.equal(sql.prepare('SELECT quantity FROM inventory').get().quantity,1);
  empty=true;await assert.rejects(researchPalate(env,sample.id),/No matching/);
  change=true;empty=false;await assert.rejects(researchPalate(env,sample.id),/changed/);
  assert.equal(stored().notes,'Concurrent edit');assert.equal(reviewsForWine(stored()).length,1);
  assert.equal(sql.prepare('SELECT COUNT(*) n FROM wine_edits').get().n,1);
  sql.prepare('UPDATE settings SET daily=0').run();
  await assert.rejects(researchPalate(env,sample.id),/limit/);
  assert.equal(calls,3);
}finally{globalThis.fetch=original}
console.log('Palate comparison, paired ranks, source checks, learning and audited research passed');
