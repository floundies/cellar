import type {Wine} from '../lib/domain';
import {wineProfile} from '../lib/wine-profile';
import {researchForWine} from '../lib/evidence';
export default function WineStructure({wine}:{wine:Wine}){
 const p=wineProfile(wine),research=researchForWine(wine);
 const fields=[['Aromas',p.aromas],['Sweetness',p.sweetness],['Acidity',p.acidity],['Tannins',p.tannins],['Body',p.body],['Alcohol warmth',p.alcohol],['Finish / persistence',p.finish],['Balance',p.balance],['Complexity',p.complexity],['Development',p.development]].filter(([,v])=>v&&!/^(unknown|not specified|not recorded)[.!]?$/i.test(v));
 const notes=research?.researched_topics?.length?research.facts?.notes:null;
 const sources=(p.source_urls?.length?p.source_urls:research?.source_urls??[]).filter((url:string)=>/^https:\/\//.test(url)).slice(0,4);
 if(!fields.length&&p.abv==null&&!notes)return null;
 return <details className="wine-structure"><summary>Structure & tasting detail</summary><dl>{fields.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}{p.abv!=null&&<div><dt>Alcohol by volume</dt><dd>{p.abv}%{p.abv_source_url&&/^https:\/\//.test(p.abv_source_url)&&<> · <a href={p.abv_source_url} target="_blank" rel="noreferrer">Source</a></>}</dd></div>}</dl>{notes&&<p>{notes}</p>}{sources.length>0&&<div className="wine-structure-sources"><span>Research sources</span>{sources.map((url:string,i:number)=><a key={url} href={url} target="_blank" rel="noreferrer">Source {i+1}</a>)}</div>}<small>{p.basis==='inferred'?'Style-based expectations; not a tasting of your bottle.':p.basis==='mixed'?'Includes sourced descriptions and inferred style guidance.':'Sourced descriptions; not your personal tasting notes.'}{research?.researched_at&&<> Researched {research.researched_at.slice(0,10)}.</>}</small></details>;
}
