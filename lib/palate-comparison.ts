import type {Wine} from './domain';
import {levels,traits,type Trait,reviewsForWine,researchForWine,vintageStatus} from './evidence';
import {ratings,prices} from './presentation';
import {wineProfile} from './wine-profile';

export type Personal = {wineId:string;average:number};
const mean=(values:number[])=>values.reduce((a,b)=>a+b,0)/values.length;
export const traitNames:Record<Trait,string>={body:'Body',acidity:'Acidity',tannins:'Tannins',sweetness:'Sweetness',oak:'Oak',fruit:'Fruit'};
export const levelLabel=(value:string|null|undefined)=>{
  if(!value||value==='unknown')return 'Open';
  if(value==='any')return 'Any';
  if(value==='red'||value==='dark')return value==='red'?'Red fruit':'Dark fruit';
  return value[0].toUpperCase()+value.slice(1);
};

// Older research used free text. Only map unambiguous, bounded values.
// Keep all inferred guidance out of learned associations.
function legacyLevel(key:Trait,raw:unknown) {
  if(typeof raw!=='string')return null;
  const term=raw.trim().toLowerCase().replace(/[- ]bodied$| (acidity|tannins|oak|fruit)$/,'');
  return levels[key].find(v=>v===term)??null;
}

export function describeWine(wine:Wine){
  const sources=reviewsForWine(wine);
  const profile=wineProfile(wine);
  const links=(profile.source_urls??[]).filter(s=>/^https:\/\//.test(s));
  const sourced=profile.basis==='sourced' && links.length>0 && !!researchForWine(wine);
  const confirmed=vintageStatus(wine)==='Current cellar vintage';
  const rows=traits.map(key=>{
    const candidates=sources.filter(r=>r[key]!==null&&(confirmed||r.vintage==null));
    const exact=candidates.filter(r=>confirmed&&r.vintage===wine.vintage);
    const relevant=exact.length?exact:candidates;
    const values=new Set(relevant.map(r=>r[key]));
    const legacy=legacyLevel(key,profile[key as keyof typeof profile]);
    const level=values.size===1?relevant[0][key]:values.size?null:legacy;
    const basis=values.size>1?'Disputed':!level?'Unknown':exact.length?'Vintage':values.size?'Wine-wide':
      sourced?'Published':profile.basis==='mixed'?'Mixed':'Inferred';
    return {key,level,basis,usable:!!level && ['Vintage','Wine-wide','Published'].includes(basis)};
  });
  return {rows,sources,profile,links,confirmed};
}

function ratedWines(wines:Wine[],evidence:Personal[]){
  const byId=new Map(wines.map(w=>[w.id,w]));
  return evidence.flatMap(r=>{
    const wine=byId.get(r.wineId);
    return wine?[{wine,stars:r.average}]:[];
  });
}
export function studyTraits(wines:Wine[],evidence:Personal[]){
  const observations=ratedWines(wines,evidence).map(r=>({...r,rows:describeWine(r.wine).rows}));
  return traits.map((key,index)=>{
    const rated=observations.filter(r=>r.rows[index].usable);
    const groups=levels[key].flatMap(level=>{
      const members=rated.filter(r=>r.rows[index].level===level);
      if(!members.length)return [];
      const others=rated.filter(r=>r.rows[index].level!==level);
      return [{level,members,mean:mean(members.map(m=>m.stars)),otherMean:others.length?mean(others.map(m=>m.stars)):0}];
    }).sort((a,b)=>b.mean-a.mean);
    const best=groups[0];
    const signal=best && best.members.length>=2 && rated.length-best.members.length>=2 &&
      best.mean-best.otherMean>=.5 && best.mean>groups[1].mean ? best:null;
    return {key,total:rated.length,groups,signal};
  });
}

// Average tied ranks allow a /5 and a /100 scale to be compared without
// claiming a numerical equivalence. A flat series cannot indicate agreement.
function ranks(values:number[]){
  const sorted=[...values].sort((a,b)=>a-b);
  const positions=new Map<number,number>();
  for(let i=0;i<sorted.length;){
    let end=i+1;
    while(end<sorted.length&&sorted[end]===sorted[i])end++;
    positions.set(sorted[i],(i+end+1)/2);
    i=end;
  }
  return values.map(v=>positions.get(v)!);
}
export function rankComparison(rows:{stars:number;value:number}[]){
  const mine=ranks(rows.map(r=>r.stars)),other=ranks(rows.map(r=>r.value));
  const center=(rows.length+1)/2;
  const power=(r:number[])=>r.reduce((s,n)=>s+(n-center)**2,0);
  const norm=Math.sqrt(power(mine)*power(other));
  const rho=rows.length<5||!norm?null:mine.reduce((s,n,i)=>s+(n-center)*(other[i]-center),0)/norm;
  return {rho,mine,other};
}

export function studyWorld(wines:Wine[],evidence:Personal[]){
  const rated=ratedWines(wines,evidence);
  type Pair={wine:Wine;stars:number;value:number;url:string};
  const byPublication=new Map<string,{name:string;kind:string;scale:number;pairs:Pair[]}>();
  for(const {wine,stars} of rated){
    for(const r of ratings(wine)){
      if(!r.comparable||!r.url||!r.publication)continue;
      const key=JSON.stringify([r.kind,r.publication,r.scale]);
      const group=byPublication.get(key)??{name:r.source,kind:r.kind,scale:r.scale,pairs:[] as Pair[]};
      group.pairs.push({wine,stars,value:r.rawScore,url:r.url});
      byPublication.set(key,group);
    }
  }
  const reviewers=Array.from(byPublication.values(),g=>({...g,...rankComparison(g.pairs)}))
    .sort((a,b)=>(b.rho??-2)-(a.rho??-2)||b.pairs.length-a.pairs.length);
  const purchases=rated.flatMap(({wine,stars})=>{
    const p=prices(wine).find(p=>p.id==='purchase'&&p.currency==='USD'&&p.low===p.high&&p.low>0);
    return p?[{wine,stars,value:p.low}]:[];
  }).sort((a,b)=>a.value-b.value);
  const middle=Math.floor(purchases.length/2);
  const median=purchases.length?(purchases[middle].value+purchases[Math.floor((purchases.length-1)/2)].value)/2:null;
  const valuePicks=purchases.filter(p=>median!=null && p.value<median && p.stars>=4);
  return {reviewers,purchases,price:rankComparison(purchases),median,valuePicks};
}
