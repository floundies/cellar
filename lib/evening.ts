import {partyQuantities,type EveningPlan} from './cellar-life';
import type {Wine} from './domain';
import {valuationPrice} from './presentation';

export function timeLabel(arrival:string|null|undefined,offset:number){
  if(!arrival){
    const mins=Math.abs(offset);
    const duration=[mins>=60?Math.floor(mins/60)+' hr':'',mins%60?mins%60+' min':''].filter(Boolean).join(' ');
    return offset<0?duration+' before':offset?'+'+duration:'Arrival';
  }
  const [hours,minutes]=arrival.split(':').map(Number);
  const total=hours*60+minutes+offset;
  const time=(total+1440)%1440,hour=Math.floor(time/60);
  return (hour%12||12)+':'+String(time%60).padStart(2,'0')+(hour<12?' am':' pm')+
    (total<0?' · day before':total>=1440?' · next day':'');
}

export function wineName(w:Wine){
  return [w.producer,w.name,w.vintage].filter(Boolean).join(' ');
}
export const bottles=(n:number)=>n+' bottle'+(n===1?'':'s');
export function eveningDetails(plan:EveningPlan,wines:Wine[]){
  const quantities=partyQuantities(plan,wines);
  const shopping:{title:string;reason:string}[]=[];
  const steps:{at:number;action:string;detail:string;order:number}[]=[];
  const values:Record<string,{low:number;high:number;currency:string}>={};
  const drinkers=plan.drinkers??plan.guests;
  const supplies=quantities.map(q=>{
    const wine=wines.find(w=>w.id===q.wineId);
    const count=Math.min(q.available,q.needed);
    const locations=wine?.positions?.slice(0,count).map(p=>p.unit_name+' · shelf '+p.shelf+', slot '+p.slot)??[];
    if(locations.length<count)locations.push(locations.length?
      bottles(count-locations.length)+' without a recorded slot':wine?.location||'Location not recorded');
    const price=wine&&valuationPrice(wine);
    if(price&&count){
      const sum=values[price.currency]??={low:0,high:0,currency:price.currency};
      sum.low+=price.low*count;
      sum.high+=price.high*count;
    }
    if(q.shortage&&wine&&!q.reserved)shopping.push({
      title:(q.shortage+' × '+wineName(wine)).slice(0,180),
      reason:'For '+plan.title+' · '+(wine.bottleSizeMl??750)+' ml each. Check availability or ask for another pairing.',
    });
    return {...q,count,wine,locations};
  });
  const courses=plan.courses.map((c,i)=>({...c,after:c.after??i*45})).sort((a,b)=>a.after-b.after);
  const prepared=new Set<string>();
  const menu=courses.map(c=>{
    const supply=supplies.find(q=>q.wineId===c.wineId);
    const wine=supply?.wine;
    const dry=c.alcoholFree||!drinkers;
    const choice=!dry&&!c.wineId?c.shopping:'';
    const missing=!!c.wineId&&!dry&&!supply?.count;
    const label=dry?'Alcohol-free':choice||(wine?wineName(wine):'Pairing open');
    if(choice)shopping.push({title:Math.ceil(drinkers*plan.pourMl/750)+' × '+choice,
      reason:'For '+c.dish+' · assuming 750 ml bottles.'});
    if(!dry&&(choice||supply?.count)&&(!c.wineId||!prepared.has(c.wineId))){
      if(c.wineId)prepared.add(c.wineId);
      const sparkling=wine?.type==='Sparkling';
      const chill=c.chill??(sparkling?150:wine?.type==='Red'?15:!wine||wine.type==='Unknown'?0:120);
      const open=sparkling?0:c.open??(wine?.type==='Red'?30:0);
      const name=choice?'If purchased · '+label:bottles(supply!.count)+' · '+label;
      if(chill)steps.push({at:c.after-open-chill,action:'Chill if needed',detail:name+' · about '+chill+' min from room temperature',order:0});
      steps.push({at:c.after-open,action:c.decant&&!sparkling?'Open, taste and decant if needed':'Open and taste',detail:name,order:1});
    }
    const action=missing?'Choose a replacement':choice?'Serve if purchased':!dry&&!wine?'Serve the course':'Serve';
    steps.push({at:c.after,action,detail:[c.dish,missing||(!dry&&!wine&&!choice)?'':label].filter(Boolean).join(' · '),order:2});
    return {...c,label,missing,choice,wine:dry?undefined:wine};
  });
  steps.sort((a,b)=>a.at-b.at||a.order-b.order);
  return {menu,steps,supplies,shopping,values:Object.values(values),total:supplies.reduce((sum,s)=>sum+s.count,0)};
}
