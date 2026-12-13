
import {useState} from 'react';
import {ChevronRight, Globe2, ChartNoAxesCombined, ExternalLink, Search, Wine as Glass, X} from 'lucide-react';
import type {Wine} from '../lib/domain';
import type {tasteProfile} from '../lib/taste';
import {ratings} from '../lib/presentation';
import {vintageStatus} from '../lib/evidence';
import {describeWine,levelLabel,studyTraits,studyWorld,traitNames} from '../lib/palate-comparison';
import CellarDialog from './cellar-dialog';

type Profile=ReturnType<typeof tasteProfile>;
type Props={profile:Profile;wines:Wine[];initial?:Wine;onResearch:(id:string)=>Promise<{count:number}>};
type View='taste'|'world';
const count=(n:number)=>n+' wine'+(n===1?'':'s');
const label=(w:Wine)=>[w.producer,w.name,w.vintage,vintageStatus(w)==='Vintage unconfirmed'?'(unconfirmed)':''].filter(Boolean).join(' ');
const score=(n:number)=>n.toFixed(1)+'/5';
const money=(n:number)=>n.toLocaleString('en-US',{style:'currency',currency:'USD'});

function TasteComparison({wines,wine,profile,select}:{wines:Wine[];wine:Wine;profile:Profile;select:(id:string)=>void}) {
  const study=studyTraits(wines,profile.evidence);
  const description=describeWine(wine);
  const most=study.find(row=>row.signal && ['unknown','any',row.signal.level].every(v=>v!==profile.preferences[row.key]))
    ??study.find(row=>row.signal);
  const winners=most?.signal;
  const observed=description.rows.filter(r=>r.usable&&r.level);
  const matches=observed.filter(r=>r.level===profile.preferences[r.key]);
  const differs=observed.filter(r=>!['any','unknown',r.level].includes(profile.preferences[r.key]));
  const names=(rows:typeof observed)=>rows.map(r=>traitNames[r.key].toLowerCase()).join(', ');
  const coverage=study.reduce((n,r)=>Math.max(n,r.total),0);
  return <>
    {!!(matches.length+differs.length)&&<p className="pc-fit">
      {matches.length>0&&<span>Matches your choices for {names(matches)}.</span>}
      {differs.length>0&&<span>Differs on {names(differs)}.</span>}
    </p>}
    {most&&winners?<p className="pc-insight">
      {traitNames[most.key]} stands out. You gave the {count(winners.members.length)} in the <strong>{levelLabel(winners.level).toLowerCase()}</strong> group an average of {score(winners.mean)}. The other {count(most.total-winners.members.length)} averaged {score(winners.otherMean)}.
      {!['unknown','any',winners.level].includes(profile.preferences[most.key]) && <> You chose <strong>{levelLabel(profile.preferences[most.key]).toLowerCase()}</strong> in your profile.</>}
    </p>:<p className="pc-caption">{!profile.ratedWines?'Rate a wine to start learning from your tastings.':!coverage?'Look up reviews for a wine you’ve rated to start a comparison.':'Open a trait to see your ratings. It’s too early to call a preference.'}</p>}
    {!description.sources.length && description.profile.tasting_notes && <p className="pc-style"><strong>{description.profile.basis==='sourced'&&description.links.length?'From research':description.profile.basis==='mixed'?'Mixed guidance':'Style estimate'}</strong> {description.profile.tasting_notes}</p>}
    <div className="pc-grid pc-head"><span>You chose</span><span>Your ratings</span><span>This wine</span></div>
    {study.map((row,i)=>{
      const {key,signal}=row;
      const value=profile.preferences[key],current=description.rows[i];
      const known=!['unknown','any'].includes(value);
      const different=signal&&known&&value!==signal.level;
      return <details className="pc-axis" key={key}>
        <summary>
          <span className="pc-trait">{traitNames[key]} <ChevronRight size={15}/></span>
          <span className="pc-grid">
            <span>{levelLabel(value)}</span>
            <span className={different?'pc-surprise':''}>{signal?levelLabel(signal.level):row.total?'No trend':'—'}
              <small>{row.total?count(row.total):''}</small></span>
            <span className={current.usable?'pc-known':''}>{current.level?levelLabel(current.level):current.basis==='Disputed'?'Varies':'—'}
              <small>{current.level||current.basis==='Disputed'?current.basis:''}</small></span>
          </span>
        </summary>
        <div className="pc-inside">
          {signal&&<p>{different?'Different from your stated choice. ':''}{row.total<10?'Early pattern':'Growing pattern'} across {count(row.total)}. A shared trait alone can’t explain why you liked them.</p>}
          {!row.total&&<p>No rated wines have a clear published description for this trait yet.</p>}
          {row.groups.map(g=><div key={g.level}>
            <strong>{levelLabel(g.level)} · {score(g.mean)} average</strong>
            {g.members.map(m=><button className="pc-pair" key={m.wine.id} onClick={()=>select(m.wine.id)}><span>{label(m.wine)}</span><span>{score(m.stars)} ›</span></button>)}
          </div>)}
          {description.sources.filter(s=>s[key]).map(s=><p key={s.url+s.kind+s.vintage}>{s.publisher} · {levelLabel(s[key])} · {s.vintage??'Wine overall'}</p>)}
          {current.basis==='Disputed'&&<p>Sources disagree. This wine is left out for this trait.</p>}
        </div>
      </details>;
    })}
    <details className="pc-method"><summary>How your ratings shape this view</summary>
      <p>Each wine counts once, using the mean of your personal ratings. For each trait, the highest-rated description needs at least two wines, two with other descriptions, and an advantage of at least half a star over the others combined. Patterns under ten wines are early.</p>
      <p>Matching vintage descriptions take priority. Wine-wide descriptions can fill gaps. Mixed or inferred traits, disagreements and missing details stay out. Your saved answers always take priority in suggestions.</p>
    </details>
  </>;
}

function trend(rho:number|null,n:number){
  if(n<5)return 'Needs '+(5-n)+' more';
  if(rho==null)return 'Too many ties';
  return rho>=.6?'Similar order':rho>=.3?'Some overlap':rho<=-.6?'Opposite order':rho<=-.3?'Often differ':'Little pattern';
}
function World({wines,wine,profile,select}:{wines:Wine[];wine:Wine;profile:Profile;select:(id:string)=>void}) {
  const personal=profile.evidence.find(e=>e.wineId===wine.id);
  const results=ratings(wine);
  const {reviewers,purchases,price,median,valuePicks}=studyWorld(wines,profile.evidence);
  return <>
    <section className="pc-ratings">
      <div className="pc-pair pc-personal"><span>Your rating<small>{personal?personal.ratings+' personal rating'+(personal.ratings===1?'':'s'):'Rate this wine in your cellar'}</small></span>
        <strong>{personal?score(personal.average):'Unrated'}</strong></div>
      {results.map((r,i)=><div key={i} className="pc-pair">
        <span>{r.url?<a href={r.url} target="_blank" rel="noreferrer">{r.source} <ExternalLink size={13}/></a>:r.source}
          <small>{r.kind} · {r.vintage.replaceAll('_',' ')}</small>
          <small>{r.comparable?'Linked vintage score':r.unverified?'Unverified · reference only':'Reference only'}</small>
        </span><strong>{r.value}</strong>
      </div>)}
      {!results.length&&<p>No public scores recorded for this bottle. Look up reviews above to check for a match.</p>}
    </section>
    <h3>Whose taste lines up?</h3>
    <p>Compare the order you rank the same wines. Each publication and scoring scale gets its own comparison.</p>
    {!reviewers.length&&<p className="pc-insight">A source appears here when you’ve rated a wine with a linked score for the same confirmed vintage. Five shared wines unlock a trend.</p>}
    {reviewers.map(g=><details className="pc-method" key={g.kind+g.name+g.scale}>
      <summary>{g.name} · {trend(g.rho,g.pairs.length)}<small>{g.kind} · {count(g.pairs.length)} in common {g.rho!=null && '· ρ '+g.rho.toFixed(2)}</small></summary>
      {g.pairs.length<10&&<p>Small sample. One wine can shift the result.</p>}
      {g.pairs.map((pair,i)=>{
        const delta=(g.mine[i]-g.other[i])/(g.pairs.length-1);
        return <button key={pair.wine.id} className="pc-pair" onClick={()=>select(pair.wine.id)}>
          <span>{label(pair.wine)}{g.rho!=null && Math.abs(delta)>=.5&&<small>{delta>0?'You ranked this higher':'You ranked this lower'}</small>}</span>
          <span>{score(pair.stars)}<small>vs {pair.value}/{g.scale}</small></span>
        </button>;
      })}
    </details>)}
    <h3>Is a higher price worth it?</h3>
    {purchases.length<5?<p>Rate {count(5-purchases.length)} more with a recorded USD purchase price to compare price and enjoyment.</p>:
      <p>{count(purchases.length)} · {price.rho==null?'Too many ties for a comparison.':price.rho>=.3?'You tended to rate pricier wines higher.':price.rho<=-.3?'You tended to rate less expensive wines higher.':'There’s little consistent relationship so far.'} {price.rho!=null&&'ρ '+price.rho.toFixed(2)}</p>}
    {purchases.length>=5&&valuePicks.length>0&&<><h4>Favourites below your {money(median!)} median</h4>
      {valuePicks.map(p=><button key={p.wine.id} className="pc-pair" onClick={()=>select(p.wine.id)}><span>{label(p.wine)}</span><span>{money(p.value)}<small>{score(p.stars)}</small></span></button>)}</>}
    <details className="pc-method"><summary>How comparisons work</summary>
      <p>Spearman’s rank correlation (ρ) runs from −1 for reverse order to +1 for the same order. Ties share a rank. Scores stay on their original scales. Fewer than five matches or a flat set of scores gives no trend.</p>
      <p>Only linked critic and community scores for matching confirmed vintages count. Approval percentages, unverified imports and overall scores stay separate. Price comparisons use recorded USD purchases only. A favourite is a wine you rated at least 4/5.</p>
    </details>
  </>;
}

export default function PalateComparison({profile,wines,initial,onResearch}:Props){
  const [panel,setPanel]=useState<View|null>(null);
  const [chosen,setChosen]=useState('');
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const ids=new Set(profile.evidence.map(e=>e.wineId));
  const ordered=[...wines].sort((a,b)=>Number(ids.has(b.id))-Number(ids.has(a.id))||a.name.localeCompare(b.name));
  const wine=wines.find(w=>w.id===chosen)??ordered[0];
  const open=(view:View)=>{setChosen(initial?.id??'');setNotice('');setPanel(view)};
  const close=()=>{if(!busy)setPanel(null)};
  const description=panel&&wine?describeWine(wine):null;
  async function lookup(){
    if(busy)return;
    setBusy(true);setNotice('');
    try{
      const {count}=await onResearch(wine.id);
      setNotice(count+' published source'+(count===1?'':'s')+' found. See sources below.');
    }catch(e){setNotice((e as Error).message)}
    finally{setBusy(false)}
  }
  return <>
    <div className={'pc-entry'+(initial?' pc-entry-detail':'')}>
      <button onClick={()=>open('taste')}><ChartNoAxesCombined size={20}/>Compare taste</button>
      <button onClick={()=>open('world')}><Globe2 size={20}/>You vs. the World</button>
    </div>
    {panel&&<CellarDialog label="Palate comparison" close={close}>
      <section className="modal pc-dialog">
        <header><h2>{panel==='taste'?'Compare taste':'You vs. the World'}</h2><button className="icon" disabled={busy} aria-label="Close comparison" onClick={close}><X/></button></header>
        <div className="pc-switch">
          <button aria-pressed={panel==='taste'} onClick={()=>setPanel('taste')}>Taste</button>
          <button aria-pressed={panel==='world'} onClick={()=>setPanel('world')}>You vs. the World</button>
        </div>
        {wine&&description?<>
          <div className="pc-bottle">
            {wine.photo?<img src={'/api/photo/'+wine.photo} alt=""/>:<Glass size={32}/>}
            <div><label><span className="pc-name">{label(wine)}</span><select aria-label="Choose a wine" value="" disabled={busy} onChange={e=>{setChosen(e.target.value);setNotice('')}}>
              <option disabled value="">Change wine</option>{ordered.map(w=><option key={w.id} value={w.id}>{ids.has(w.id)?'★ ':''}{label(w)}</option>)}
            </select></label>
            <button className="text-button" disabled={busy} onClick={lookup}><Search size={15}/>{busy?'Checking reviews…':description.sources.length?'Refresh reviews · $0.10':'Look up reviews · $0.10'}</button></div>
          </div>
          {notice&&<p role="status">{notice}</p>}
          <ComparisonBody key={panel+wine.id} {...{panel,wines,wine,profile}} select={id=>{
            if(busy)return;
            setNotice('');setChosen(id);
            document.querySelector('.pc-dialog')?.scrollTo({top:0});
          }}/>
        </>:<p>Add your first wine to compare its profile and reviews.</p>}
      </section>
    </CellarDialog>}
  </>;
}

function ComparisonBody(props:Parameters<typeof World>[0]&{panel:View}){
  const {wine,panel}=props;
  const {sources,profile,links,confirmed}=describeWine(wine);
  return <>
    {panel==='taste'?<TasteComparison {...props}/>:<World {...props}/>}
    <section className="pc-sources">
      <h3>Behind this bottle</h3>
      {sources.map(r=><div key={r.url+r.kind+r.vintage}>
        <a href={r.url} target="_blank" rel="noreferrer">{r.publisher} <ExternalLink size={14}/></a>
        <small>{r.kind} · {r.vintage==null?'Wine overall':r.vintage+(confirmed?'':' · vintage unconfirmed')}</small>
        {r.note&&<p>{r.note}</p>}
      </div>)}
      <details className="pc-method"><summary>Cellar tasting profile<small>{profile.basis==='sourced'&&links.length?'Published research':profile.basis==='mixed'?'Mixed research and inference':'Inferred style guidance'}</small></summary>
        <p>{profile.tasting_notes}</p>
        {links.map(url=><a key={url} href={url} rel="noreferrer" target="_blank">{url.split('/')[2]} <ExternalLink size={14}/></a>)}
      </details>
    </section>
  </>;
}
