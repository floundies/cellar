import {useState,type ReactNode} from 'react';
import {MapPin,Sparkles,Wine as WineIcon} from 'lucide-react';
import {formatRange} from '../lib/presentation';
import type {ChoicePick} from '../lib/choice-schema';
export function EvidencePhoto({pick}:{pick:ChoicePick}){
 const [size,setSize]=useState({width:1000,height:1000});
 if(!pick.photo)return <div className="choice-no-photo"><WineIcon size={40} strokeWidth={1}/></div>;
 const box=pick.box,view=box?`${box.x*size.width} ${box.y*size.height} ${box.width*size.width} ${box.height*size.height}`:`0 0 ${size.width} ${size.height}`;
 return <a className="choice-evidence-photo" href={'/api/photo/'+pick.photo} target="_blank" rel="noreferrer" aria-label={box?'View full photo for '+pick.name:'View photo of '+pick.name}><img className="choice-photo-measure" src={'/api/photo/'+pick.photo} alt="" onLoad={e=>setSize({width:e.currentTarget.naturalWidth,height:e.currentTarget.naturalHeight})}/><svg viewBox={view} role="img" aria-label={box?'Approximate crop of '+pick.name:pick.name}><image href={'/api/photo/'+pick.photo} width={size.width} height={size.height}/></svg></a>;
}
export default function Pick({pick,primary,onOpenWine,onInspect,feedback}:{pick:ChoicePick;primary:boolean;onOpenWine:(id:string)=>void;onInspect?:(pick:ChoicePick)=>void;feedback?:ReactNode}){
 return <article className={'choice-pick'+(primary?' choice-pick--primary':'')}>
  <div className="choice-pick-intro"><EvidencePhoto pick={pick}/><div>{primary&&<span className="choice-pick-label"><Sparkles size={15}/> My pick for you</span>}<p>{pick.producer||(pick.wineId?'Producer not recorded':'Producer not readable')}</p><h2>{onInspect?<button className="choice-wine-name" onClick={()=>onInspect(pick)}>{pick.name}</button>:pick.name}</h2><p>{pick.vintage??'Vintage unknown'}{pick.region?' · '+pick.region:''}</p>{pick.where&&<small className="choice-where"><MapPin size={13}/>{pick.where}{pick.photoIndex!=null?` · photo ${pick.photoIndex+1}`:''}</small>}</div></div>
  <div className="choice-reasons"><div><h3>For your taste</h3><p>{pick.tasteReason}</p></div>{pick.mealReason&&<div><h3>With your meal</h3><p>{pick.mealReason}</p></div>}{pick.expect&&<div><h3>What to expect</h3><p>{pick.expect}</p><small>{pick.profile.basis==='sourced'?'Based on saved wine information.':'Style guidance; this bottle has not been tasted for this recommendation.'}</small></div>}{pick.uncertainty&&<p className="choice-caveat">{pick.uncertainty}</p>}</div>
  {pick.location&&<p className="choice-location"><MapPin size={15}/>{pick.location}{pick.quantity!=null?` · ${pick.quantity} bottle${pick.quantity===1?'':'s'}`:''}</p>}
  <div className="choice-pick-footer"><div>{pick.price?<><strong>{formatRange(pick.price)}</strong><small>{pick.price.label}</small></>:<small>Price not confirmed</small>}{pick.budgetStatus==='unknown'&&<small>Check price and currency against your budget.</small>}{pick.priceNote&&<small>{pick.priceNote}</small>}</div>{pick.wineId?<button className="outline" onClick={()=>onOpenWine(pick.wineId!)}>View wine</button>:onInspect?<button className="outline" onClick={()=>onInspect(pick)}>View wine</button>:null}</div>
 {feedback}
 </article>;
}
