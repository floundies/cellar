import CellarBrand from './cellar-brand';
import {useLayoutEffect,useRef,useState} from 'react';
import {Check, ChevronLeft, Grape, Grid2X2, LockKeyhole, Refrigerator, Wine} from 'lucide-react';
import type {TastePreferences} from '../lib/taste';

type Kind='rack'|'fridge';
type Unit={name:string;kind:Kind;shelves:number;slots:number;temperature:number|null};
type Taste='body'|'sweetness'|'acidity';
type Props={
  data:{units:Unit[];settings:{taste_preferences?:string;daily:number;monthly:number};storageRevision:number;
    tasteProfile:{preferences:TastePreferences};aiConfigured:boolean};
  preview:boolean;
  onLeave:(target:'Home'|'Settings'|'Cellar'|'Import')=>void;
  onSave:(setup:unknown)=>Promise<void>;
};
const stages=[
  ['Welcome to Cellar','vineyard-dusk','Tuscany, Italy'],
  ['Where do you keep your wine?','stone-cellar',''],
  ['Your first bottle','evening',''],
  ['What do you like in a glass?','journal-linen',''],
  ['Your personal sommelier','sommelier-glass',''],
  ['Your cellar is ready','regions/sonoma','Sonoma, California'],
];
const questions:[Taste,string,string[][]][]=[
  ['sweetness','Sweetness',[['dry','Dry'],['off-dry','A little sweet'],['sweet','Sweet']]],
  ['body','How it feels',[['light','Light'],['medium','Medium'],['full','Full-bodied']]],
  ['acidity','Freshness',[['low','Mellow'],['medium','Fresh'],['high','Bright & tangy']]],
];
const defaults:Record<Kind,Unit>={
  rack:{kind:'rack',name:'Wine rack',shelves:4,slots:4,temperature:null},
  fridge:{kind:'fridge',name:'Wine fridge',shelves:4,slots:4,temperature:50},
};
const sizes=Array.from({length:30},(_,i)=>i+1);
const types=['Unknown','Red','White','Rosé','Sparkling','Dessert','Fortified'];
const label=(u:Unit)=>u.kind==='rack'?'Rack':'Fridge';

export default function Onboarding({data,preview,onSave,onLeave}:Props){
  const [stage,setStage]=useState(0);
  const [units,setUnits]=useState<Unit[]>(preview?[]:data.units);
  const existing=!preview&&data.units.length>0;
  const [wine,setWine]=useState({name:'',producer:'',vintage:'',type:'Unknown'});
  const [spot,setSpot]=useState({index:-1,shelf:1,slot:1});
  const [tastes,setTastes]=useState<Partial<Record<Taste,string>>>({});
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState('');
  const [requestId]=useState(()=>crypto.randomUUID());
  const heading=useRef<HTMLHeadingElement>(null);
  const submitting=useRef(false);
  const [title,photo,caption]=stages[stage];
  const bookend=stage===0||stage===5;
  const hasBottle=Boolean(wine.name.trim());
  const target=units[spot.index];
  const slot=target&&hasBottle?spot:null;
  const connected=!preview&&data.aiConfigured;
  const enabled=connected&&data.settings.daily>0&&data.settings.monthly>0;
  const move=(step:number)=>{setError('');setStage(step)};
  useLayoutEffect(()=>{
    window.scrollTo({top:0,behavior:'instant'});
    heading.current?.focus({preventScroll:true});
  },[stage]);
  function toggle(kind:Kind){
    setUnits(units.some(u=>u.kind===kind)?units.filter(u=>u.kind!==kind):[...units,defaults[kind]]);
    setSpot({index:-1,shelf:1,slot:1});
  }
  function change(index:number,field:keyof Unit,value:string|number){
    setUnits(units.map((u,i)=>i===index?{...u,[field]:value}:u));
    if(spot.index===index&&((field==='slots'&&spot.slot>Number(value))||(field==='shelves'&&spot.shelf>Number(value))))
      setSpot({index:-1,shelf:1,slot:1});
  }
  async function advance(e:React.FormEvent){
    e.preventDefault();
    if(submitting.current)return;
    if(stage===1&&units.some(u=>!u.name.trim()))return setError('Give each storage space a name.');
    if(stage===2&&!hasBottle&&(wine.name||wine.producer||wine.vintage||wine.type!=='Unknown'||target))
      return setError('Enter a wine name, or choose “Skip bottle” to leave this step blank.');
    if(stage<4||preview)return move(stage+1);
    submitting.current=true;setBusy(true);setError('');
    try{
      await onSave({requestId,revision:data.storageRevision,newUnits:existing?[]:units,
        wine:hasBottle?{...wine,vintage:wine.vintage?Number(wine.vintage):null}:null,
        spot:slot,tastes,previousTastes:data.settings.taste_preferences??null});
      move(5);
    }catch(err){setError((err as Error).message)}
    finally{submitting.current=false;setBusy(false)}
  }
  function unitEditor(u:Unit,i:number){
    return <fieldset className="intro-unit" key={u.kind}>
      <legend>{label(u)} · {u.shelves*u.slots} spaces</legend>
      <label>Name<input value={u.name} maxLength={100} required onChange={e=>change(i,'name',e.target.value)}/></label>
      <div className="intro-grid">
        {(['shelves','slots'] as const).map(k=><label key={k}>{k==='shelves'?'Shelves':'Slots per shelf'}
          <select aria-label={k==='shelves'?'Shelves':'Slots per shelf'} value={u[k]} onChange={e=>change(i,k,Number(e.target.value))}>{sizes.map(n=><option key={n}>{n}</option>)}</select>
        </label>)}
        {u.kind==='fridge'&&<label>Temp. (°F)<select aria-label="Temperature (°F)" value={u.temperature??50} onChange={e=>change(i,'temperature',Number(e.target.value))}>
          {Array.from({length:56},(_,i)=><option key={i}>{i+30}</option>)}</select></label>}
      </div>
    </fieldset>;
  }
  const location=target?`${target.name} · Shelf ${spot.shelf}, slot ${spot.slot}`:'Waiting for a place';
  const summary=<div className="intro-summary">
    {units.map((u,i)=><div key={i}>{u.kind==='rack'?<Grid2X2/>:<Refrigerator/>}<span>{u.name}<small>{u.shelves} shelves · {u.slots} slots per shelf</small></span></div>)}
    {hasBottle&&<div><Wine/><span>{wine.name} {wine.vintage}<small>{location}</small></span></div>}
    {Boolean(Object.keys(tastes).length)&&<div><Grape/><span>Your taste<small>{questions.flatMap(([k,,options])=>options.filter(([v])=>tastes[k]===v).map(([,name])=>name)).join(' · ')||'Still exploring'}</small></span></div>}
  </div>;
  return <main className={'intro'+(bookend?' intro-cover':'')+' intro-step-'+stage}>
    <div className="intro-image">
      <img key={photo} alt="" src={'/art/'+photo+'.webp'} fetchPriority="high"/>
      <div className="intro-brand"><CellarBrand/></div>
      {caption&&<span className="intro-caption">{caption}</span>}
    </div>
    <div className="intro-content">
      {preview&&<div className="intro-preview">Preview · Nothing will be saved</div>}
      {!bookend&&<div className="intro-top">
        <button disabled={busy} onClick={()=>move(stage-1)}><ChevronLeft size={18}/> Back</button>
        <span>Step {stage} of 4</span>
        <div className="intro-track" aria-hidden="true">{[1,2,3,4].map(n=><i key={n} className={n<=stage?'filled':''}/>)}</div>
      </div>}
      <h1 ref={heading} tabIndex={-1}>{stage===5&&preview?'A look at your cellar':title}</h1>
      {stage===0?<div className="intro-welcome">
        <p>Give every bottle a place. Remember what you loved and find the right wine for dinner.</p>
        <button className="button" onClick={()=>move(1)}>{preview?'Try setup':'Set up my cellar'}</button>
        <button className="text-button" onClick={()=>onLeave('Home')}>{preview?'Exit preview':'Skip for now'}</button>
        {!preview&&<button className="intro-import" onClick={()=>onLeave('Import')}>Import wines or restore a backup</button>}
        <p className="intro-private"><LockKeyhole size={15}/>Private to you · AI features are optional</p>
      </div>:stage===5?<div className="intro-finish">
        <p>{preview?'Here’s how your choices fit together. Your live cellar is unchanged.':slot?'You’ll find your first bottle right where you put it.':hasBottle?'Your first wine is in the collection. You can assign a slot at any time.':'Add a wine whenever you’re ready. You can always change your setup in Cellar.'}</p>
        {summary}
        <button className="button" onClick={()=>onLeave(preview?'Home':'Cellar')}>{preview?'Exit preview':'Open my cellar'}</button>
        {preview?<button className="text-button" onClick={()=>{setWine({name:'',producer:'',type:'Unknown',vintage:''});setSpot({index:-1,shelf:1,slot:1});setUnits([]);setTastes({});move(0)}}>Start again</button>:
          <button className="text-button" onClick={()=>onLeave('Settings')}>Review AI settings</button>}
      </div>:<form onSubmit={advance} key={stage}>
        {stage===1&&<>
          {existing?<><p>We found your storage. Your layouts will stay as they are. You can edit them in Cellar.</p>{units.map((u,i)=><p key={i} className="intro-existing">{u.name} · {u.shelves} × {u.slots}</p>)}</>:<>
            <p>Choose one or both. You can add more later.</p>
            <div className="intro-kinds">{(['rack','fridge'] as const).map(k=>
              <button key={k} type="button" aria-pressed={units.some(u=>u.kind===k)} onClick={()=>toggle(k)}>
                {k==='rack'?<Grid2X2/>:<Refrigerator/>}{label(defaults[k])}
                {units.some(u=>u.kind===k)&&<Check size={17}/>}
              </button>)}</div>
            {units.map(unitEditor)}
          </>}
        </>}
        {stage===2&&<>
          <p>Only the wine name is needed. Add details now or later.</p>
          <div className="intro-fields">
            <label>Wine name<input placeholder="Chianti Classico" value={wine.name} maxLength={160} onChange={e=>setWine({...wine,name:e.target.value})}/></label>
            <label>Producer<input placeholder="Winery or estate" value={wine.producer} maxLength={160} onChange={e=>setWine({...wine,producer:e.target.value})}/></label>
            <div className="intro-grid">
              <label>Vintage<input type="number" inputMode="numeric" min={1800} max={2200} placeholder="Year" value={wine.vintage} onChange={e=>setWine({...wine,vintage:e.target.value})}/></label>
              <label>Style<select aria-label="Style" value={wine.type} onChange={e=>setWine({...wine,type:e.target.value})}>{types.map(t=><option key={t}>{t}</option>)}</select></label>
            </div>
            {!!units.length&&<label>Where is it stored?<select aria-label="Where is it stored?" value={spot.index} onChange={e=>setSpot({index:Number(e.target.value),shelf:1,slot:1})}>
              <option value={-1}>Assign a slot later</option>{units.map((u,i)=><option key={i} value={i}>{u.name}</option>)}
            </select></label>}
            {target&&<div className="intro-grid">
              {(['shelf','slot'] as const).map(k=><label key={k}>{k==='shelf'?'Shelf from top':'Slot from left'}
                <select aria-label={k==='shelf'?'Shelf from top':'Slot from left'} value={spot[k]} onChange={e=>setSpot({...spot,[k]:Number(e.target.value)})}>
                  {sizes.slice(0,k==='shelf'?target.shelves:target.slots).map(n=><option key={n}>{n}</option>)}
                </select>
              </label>)}
            </div>}
          </div>
        </>}
        {stage===3&&<>
          <p>Pick what sounds good. Tap again to clear a choice.</p>
          {questions.map(([k,q,options])=>{
            const prior=preview?'unknown':data.tasteProfile.preferences[k];
            const current=tastes[k]??prior;
            return <fieldset className="intro-taste" key={k}><legend>{q}</legend>
              <div>{options.map(([v,l])=><button key={v} type="button" aria-pressed={current===v} onClick={()=>{
                const next=current===v?'unknown':v;
                const draft={...tastes,[k]:next};
                if(next===prior)delete draft[k];
                setTastes(draft);
              }}>{l}</button>)}</div>
            </fieldset>;
          })}
          <p className="intro-note">Refine your preferences in Journal as you discover new wines.</p>
        </>}
        {stage===4&&<>
          <p>AI can read labels, research a wine and suggest pairings. Tracking bottles and keeping a journal work without it.</p>
          <div className="intro-ai">
            <strong>{enabled?'AI is on':'AI is off'}</strong>
            <p>{enabled?'Your current spending limits will stay the same.':'Setup won’t enable AI or change your spending limits.'}</p>
            <details><summary>How to enable AI and manage costs</summary>
              <p>{connected?'Your server key is already connected.':'Ask your installation agent to help you add your own OpenAI API key as a server secret. Never paste the key into chat.'}</p>
              <p>In Settings, set daily and monthly limits. Set either to $0 to block paid requests. Cellar reserves $0.10 for a new label scan and $0.02 per chat turn. Check your provider for actual charges.</p>
              <p>AI requests can send wine details, preferences, notes, photos or audio to OpenAI.</p>
            </details>
          </div>
          {(!!units.length||hasBottle||!!Object.keys(tastes).length)&&<><h2>Review your cellar</h2>{summary}</>}
        </>}
        {error&&<div role="alert" className="intro-error">{error}</div>}
        <div className="intro-actions">
          <button className="button" disabled={busy} type="submit">{busy?'Saving…':stage===4?preview?'See my choices':'Finish setup':stage===1&&!units.length?'Continue without storage':stage===2&&!hasBottle?'Continue without a bottle':'Continue'}</button>
          {stage===2&&(hasBottle||wine.producer||wine.vintage||target||wine.type!=='Unknown')&&<button className="text-button" type="button" onClick={()=>{setWine({name:'',producer:'',type:'Unknown',vintage:''});setSpot({index:-1,shelf:1,slot:1});move(3)}}>Skip bottle</button>}
          {stage===3&&Object.keys(tastes).length>0&&<button className="text-button" type="button" onClick={()=>{setTastes({});move(4)}}>Skip preferences</button>}
        </div>
      </form>}
    </div>
  </main>;
}
