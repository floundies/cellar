import {z} from 'zod';
import {describeWine,studyTraits} from './palate-comparison';
import {identity,type Wine} from './domain';
import {wineProfile} from './wine-profile';
import {feedbackEvidence,type RecommendationHistory} from './recommendation-feedback';
export const tastePreferencesSchema=z.object({sweetness:z.enum(['unknown','any','dry','off-dry','sweet']).default('unknown'),body:z.enum(['unknown','any','light','medium','full']).default('unknown'),acidity:z.enum(['unknown','any','low','medium','high']).default('unknown'),tannins:z.enum(['unknown','any','soft','balanced','firm']).default('unknown'),fruit:z.enum(['unknown','any','red','dark','citrus','orchard','tropical']).default('unknown'),oak:z.enum(['unknown','any','subtle','pronounced']).default('unknown'),exploration:z.enum(['unknown','any','familiar','adventurous']).default('unknown'),likes:z.string().trim().max(1000).default(''),avoids:z.string().trim().max(1000).default('')}).strict();
export type TastePreferences=z.infer<typeof tastePreferencesSchema>;
export function readPreferences(raw:unknown):TastePreferences{try{return tastePreferencesSchema.parse(typeof raw==='string'?JSON.parse(raw):raw??{})}catch{return tastePreferencesSchema.parse({})}}
export function tasteProfile(wines:Wine[],events:any[],raw:unknown,history:RecommendationHistory[]=[]){
 const rated=events.filter(e=>e.kind==='drink'&&!e.undone&&typeof e.rating==='number'&&Number.isFinite(e.rating)&&e.rating>=0&&e.rating<=5).map(e=>({e,w:wines.find(w=>w.id===e.wine_id)})).filter((x):x is {e:any;w:Wine}=>!!x.w);
 // Legacy undos did not restore the earlier score. Only trust a fallback
 // after an undone tasting when its source is known (restored or owner-edited).
 for (const w of wines) {
   const hasTasting = events.some(e => e.wine_id === w.id && e.kind === 'drink' &&
     e.rating != null && (!e.undone || !w.ratingRestored));
   if (w.personalRating != null && !hasTasting) {
     rated.push({ w, e: { kind:'personalRating', rating:w.personalRating, notes:'' } });
   }
 }
 const byWine=new Map<string,typeof rated>();for(const r of rated)byWine.set(r.w.id,[...(byWine.get(r.w.id)??[]),r]);
 const evidence=[...byWine.values()].map(items=>{const w=items[0].w;return {wineId:w.id,name:w.name,producer:w.producer,vintage:w.vintage,photo:w.photo,grape:w.grape,type:w.type,region:w.region,country:w.country,average:items.reduce((n,r)=>n+r.e.rating,0)/items.length,tastings:items.filter(r=>r.e.kind==='drink').length,ratings:items.length,notes:items.slice(0,3).map(r=>String(r.e.notes??'').slice(0,500)).filter(Boolean)};}).sort((a,b)=>b.average-a.average);
 const groups=(key:'type'|'grape')=>{const m=new Map<string,{name:string;sum:number;count:number;wineIds:Set<string>}>();for(const {w,e} of rated){const name=w[key]?.trim();if(!name||name==='Unknown')continue;const x=m.get(name)??{name,sum:0,count:0,wineIds:new Set<string>()};x.sum+=e.rating;x.count++;x.wineIds.add(w.id);m.set(name,x);}return [...m.values()].map(x=>({name:x.name,average:x.sum/x.count,tastings:x.count,wines:x.wineIds.size})).sort((a,b)=>b.average-a.average).slice(0,8);};
 const learned=studyTraits(wines,evidence).flatMap(row=>row.signal?[{
   trait:row.key,level:row.signal.level,wines:row.signal.members.length,average:Number(row.signal.mean.toFixed(2)),
   otherWines:row.total-row.signal.members.length,otherAverage:Number(row.signal.otherMean.toFixed(2)),
 }]:[]);
 return {learned,insights:palateInsights(evidence,readPreferences(raw)),recommendationFeedback:feedbackEvidence(history),preferences:readPreferences(raw),ratingCount:rated.length,ratedTastings:rated.filter(r=>r.e.kind==='drink').length,ratedWines:byWine.size,confidence:byWine.size<3?'Getting started':byWine.size<8?'Early patterns':'Growing picture',styles:groups('type'),grapes:groups('grape'),favorites:evidence.filter(e=>e.average>=4).slice(0,6),lessEnjoyed:evidence.filter(e=>e.average<=2.5).slice(-6).reverse(),evidence};
}
export function compactTaste(profile:ReturnType<typeof tasteProfile>){return {palatePatterns:{observedAssociations:profile.learned,regions:profile.insights.regions.slice(0,4).map(r=>({name:r.name.slice(0,180),average:r.average,wines:r.wines})),matches:profile.insights.matches.slice(0,4).map(r=>({region:r.region.slice(0,180),grape:r.grape.slice(0,100),average:r.average,wines:r.wines}))},recommendationFeedback:profile.recommendationFeedback,preferences:profile.preferences,ratingCount:profile.ratingCount,ratedTastings:profile.ratedTastings,ratedWines:profile.ratedWines,confidence:profile.confidence,personalEvidence:profile.evidence.slice(0,6).map(e=>({wineId:e.wineId,name:e.name.slice(0,160),producer:e.producer.slice(0,100),vintage:e.vintage,rating:e.average,notes:e.notes.slice(0,2).map(n=>n.slice(0,240))})),styles:profile.styles,grapes:profile.grapes.slice(0,6).map(g=>({...g,name:g.name.slice(0,100)})),favorites:profile.favorites.slice(0,3).map(e=>({wineId:e.wineId,name:e.name.slice(0,160),rating:e.average,notes:e.notes.slice(0,1).map(n=>n.slice(0,160))})),lessEnjoyed:profile.lessEnjoyed.slice(0,2).map(e=>({name:e.name.slice(0,160),rating:e.average,notes:e.notes.slice(0,1).map(n=>n.slice(0,160))}))};}
const words=(v:string)=>new Set(v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').split(/[^a-z0-9]+/).filter(t=>t.length>2&&!['wine','red','white','blend','doc','docg','igt','the','and'].includes(t)));
export function similarTastings(candidate:Wine,wines:Wine[],profile:ReturnType<typeof tasteProfile>){const grapes=words(candidate.grape);return profile.evidence.map(e=>{const w=wines.find(w=>w.id===e.wineId)!;const overlap=[...words(w.grape)].filter(t=>grapes.has(t)).length;const exact=identity(w)===identity(candidate);const score=exact?10:overlap?5:candidate.type!=='Unknown'&&w.type===candidate.type?1:0;return {...e,similarity:score,reason:exact?'Same wine and vintage':overlap?'Shared grape variety':'Same broad wine style'};}).filter(e=>e.similarity>0).sort((a,b)=>b.similarity-a.similarity).slice(0,3);}
export function candidateProfile(w:Wine){const p=wineProfile(w);const descriptions=describeWine(w).rows.filter(r=>r.usable).map(({key,level,basis})=>({trait:key,level,basis}));return {...(descriptions.length?{publishedTraits:descriptions}:{}),sweetness:p.sweetness??null,body:p.body??null,acidity:p.acidity??null,tannins:p.tannins??null,basis:p.basis,tasting_notes:p.tasting_notes.slice(0,700)};}

// One vote per wine: repeat tastings improve that wine's average without dominating a region.
export function palateInsights(evidence:{wineId:string;name:string;producer:string;grape:string;region:string;country:string;average:number;tastings:number;ratings:number;notes:string[]}[],preferences:TastePreferences){
 const known=(v:string)=>!!v.trim()&&!/^(unknown|not known|n\/a)$/i.test(v.trim());
 const group=(key:(e:typeof evidence[number])=>string|null)=>{const m=new Map<string,typeof evidence>();for(const e of evidence){const k=key(e);if(k)m.set(k,[...(m.get(k)??[]),e]);}return [...m].map(([name,items])=>({name,average:items.reduce((n,e)=>n+e.average,0)/items.length,wines:items.length,ratings:items.reduce((n,e)=>n+e.ratings,0),wineIds:items.map(e=>e.wineId)})).sort((a,b)=>b.average-a.average||b.wines-a.wines||a.name.localeCompare(b.name));};
 const region=(e:typeof evidence[number])=>known(e.region)?e.region.trim()+(known(e.country)?' · '+e.country.trim():''):null;
 const regions=group(region),grapes=group(e=>known(e.grape)?e.grape.trim():null);
 const matches=group(e=>region(e)&&known(e.grape)?JSON.stringify([region(e),e.grape.trim()]):null).map(g=>({...g,region:JSON.parse(g.name)[0] as string,grape:JSON.parse(g.name)[1] as string}));
 const dna=([
 ['sweetness','Sweetness','Sweetness · dolcezza',['dry','off-dry','sweet']],
 ['body','Weight & richness','Body · corpo',['light','medium','full']],
 ['acidity','Freshness & zip','Acidity · freschezza',['low','medium','high']],
 ['tannins','Drying grip','Tannins · tannino',['soft','balanced','firm']],
 ['oak','Vanilla & toast','Oak · affinamento in legno',['subtle','pronounced']],
 ] as const).map(([key,label,term,scale])=>{const value=preferences[key],index=(scale as readonly string[]).indexOf(value);return {key,label,term,value,level:index<0?null:(index+1)/scale.length};});
 const title=preferences.sweetness==='sweet'?'Sweetness welcome':preferences.body==='light'&&preferences.acidity==='high'?'Fresh & easygoing':preferences.body==='full'&&preferences.tannins==='firm'?'Bold & structured':preferences.exploration==='adventurous'?'A curious palate':'Your palate, taking shape';
 const motifs=[['red_fruit','Red fruit','cherry|cherries|raspberry|raspberries|strawberry|strawberries|red fruit','Frutti rossi · cherry and red-berry aromas'],['earth','Earthy & savoury','earthy|earthiness|forest floor|mushroom|mushrooms|savoury|savory','Note terrose · earth and forest-floor aromas'],['mineral','Stony & mineral','mineral|mineralita|stony|flinty|chalky','Mineralità · a tasting description, not a measured mineral level'],['herbal','Herbs & flowers','herbal|herbs|floral|flowers|violet|violets','Erbaceo / floreale · herbal and floral aromas'],['spice','Spice & toast','spicy|spice|vanilla|toast|toasty','Speziato / tostato · spice and toasted aromas']] as const;
 const notePatterns=motifs.map(([key,label,pattern,term])=>{const re=new RegExp('\\b(?:'+pattern+')\\b','i');const sources=evidence.filter(e=>e.average>=4).flatMap(e=>e.notes.filter(note=>note.split(/[.!?;]+/).some(sentence=>re.test(sentence)&&!/(?:\bno\b|\bnot\b|without|didn.t|don.t|too |dislike|hate|overpower|lack|little |less |barely|wish|missing)/i.test(sentence))).map(note=>({wineId:e.wineId,name:e.name,quote:note.slice(0,500)})));return {key,label,term,wines:new Set(sources.map(s=>s.wineId)).size,sources:sources.slice(0,3)};}).filter(m=>m.wines>0).sort((a,b)=>b.wines-a.wines);
 return {regions,grapes,matches,dna,title,notePatterns,missingRegions:evidence.filter(e=>!region(e)).length};
}
