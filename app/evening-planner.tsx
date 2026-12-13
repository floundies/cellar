import {useRef,useState} from 'react';
import {ArrowDown,ArrowUp,Bookmark,Check,MapPin,NotebookPen,Plus,Send,Wine as Glass,X} from 'lucide-react';
import type {Wine} from '../lib/domain';
import {partySchema,stages,type EveningPlan,type EveningMessage,type LifeRecord} from '../lib/cellar-life';
import {eveningDetails,timeLabel,bottles,wineName} from '../lib/evening';
import {formatRange} from '../lib/presentation';
import VoiceButton from './voice-button';

type Props={
  records:LifeRecord[];
  wines:Wine[];
  save:(record:Partial<LifeRecord>)=>Promise<{revision:number}>;
  saveIdea:(idea:{title:string;reason:string;catalogId:null})=>Promise<void>;
  busy:boolean;
  aiConfigured:boolean;
  onOpen:(wine:Wine)=>void;
  onRefresh:()=>Promise<unknown>;
  call:(body:unknown)=>Promise<{plan:EveningPlan|null;reply:string}>;
};
const example="We’re having six friends over Saturday. I’m making short ribs, roasted vegetables and chocolate mousse.";
const blankCourse=()=>({id:crypto.randomUUID(),dish:'',wineId:null,reason:''});
const blankPlan=():EveningPlan=>({title:'Dinner with friends',date:null,guests:6,pourMl:75,budget:null,currency:'USD',notes:'',courses:[blankCourse()]});
function today(){
  const d=new Date();
  return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
}
const day=(date:string)=>new Date(date+'T12:00:00').toLocaleDateString('en-US',{weekday:'short',month:'short',day:'numeric',year:'numeric'});

export default function EveningPlanner({records,wines,save,saveIdea,busy,onOpen,aiConfigured,call,onRefresh}:Props){
  const [plan,setPlan]=useState<EveningPlan|null>(null);
  const [saved,setSaved]=useState<Pick<LifeRecord,'id'|'revision'|'active'>|null>(null);
  const [history,setHistory]=useState<EveningMessage[]>([]);
  const [message,setMessage]=useState('');
  const [thinking,setThinking]=useState(false);
  const [dirty,setDirty]=useState(false);
  const [editing,setEditing]=useState(false);
  const [error,setError]=useState('');
  const [archived,setArchived]=useState(false);
  const chat=useRef<HTMLDivElement>(null),input=useRef<HTMLTextAreaElement>(null);
  const locked=busy||thinking;
  const plans=records.filter(r=>r.kind==='party');
  const active=plans.filter(r=>!!r.active!==archived);
  const scroll=()=>requestAnimationFrame(()=>chat.current?.scrollIntoView({block:'start'}));
  function switchPlan(record:LifeRecord|null){
    if((dirty||message.trim()||editing)&&!window.confirm('Discard your unsaved changes?'))return;
    setSaved(record);
    setHistory(record?.data.conversation??[]);
    setPlan(record?.data??null);
    setDirty(false);setMessage('');setEditing(false);setError('');scroll();
    if(record)void onRefresh();
  }
  async function send(){
    const text=message.trim();
    if(locked||!text||!aiConfigured)return;
    setThinking(true);setError('');
    try{
      const result=await call({action:'planEvening',turn:{today:today(),message:text,history,plan:plan?{...plan,conversation:undefined}:null}});
      if(result.plan)setPlan(result.plan);
      setHistory(h=>[...h.slice(-18),{role:'user',text},{role:'assistant',text:result.reply}]);
      setMessage('');setDirty(true);scroll();
      if(!await onRefresh())setError('Couldn’t refresh the cellar. Check stock before preparing bottles.');
    }catch(e){setError((e as Error).message)}
    finally{setThinking(false)}
  }
  async function commit(){
    if(!plan||locked)return;
    setError('');
    const data={...plan,conversation:history};
    try{
      const id=saved?.id??crypto.randomUUID();
      const result=await save({id,kind:'party',revision:saved?.revision??0,active:1,data});
      setSaved({id,revision:result.revision,active:1});
      setDirty(false);setArchived(false);
    }catch(e){setError((e as Error).message)}
  }
  async function archive(record:LifeRecord){
    if(saved?.id===record.id&&(dirty||editing||message.trim()))return;
    try{
      await save({...record,active:record.active?0:1});
      if(saved?.id===record.id)switchPlan(null);
    }catch(e){setError((e as Error).message)}
  }
  function exchange(m:EveningMessage,i:number){
    return <p key={i} className={'evening-'+m.role}><span className="evening-caption">{m.role==='user'?'You':'Sommelier'}</span>{m.text}</p>;
  }
  return <div className="evening-planner">
    <div className="evening-chat" ref={chat}>
      <div className="evening-row">
        <span className="evening-caption"><Glass size={17}/>Your sommelier</span>
        {(history.length>0||plan)&&<button className="text-button" disabled={locked} onClick={()=>switchPlan(null)}><Plus size={15}/>New evening</button>}
      </div>
      {history.length>2&&<details key={history.at(-1)?.text}><summary>Earlier conversation</summary>{history.slice(0,-2).map(exchange)}</details>}
      <div aria-live="polite">
        {history.length?<>{history.slice(-2).map(exchange)}</>:<p className="evening-intro">{plan?'What would you like to change about this evening?':'Who’s coming, and what’s on the menu?'}</p>}
      </div>
      {!editing&&(aiConfigured?<form onSubmit={e=>{e.preventDefault();void send()}}>
        <div className="evening-input">
          <textarea ref={input} aria-label="Tell me about your evening" rows={3} maxLength={2000} disabled={locked} value={message} onChange={e=>setMessage(e.target.value)}
            placeholder={plan?'Ask about a pairing, swap a wine or move dinner later…':history.length?'Tell me a little more…':'We’re having six friends over Saturday for short ribs…'}/>
          <div className="evening-row">
            <VoiceButton label="Dictate your evening" disabled={locked} onError={setError} onTranscript={t=>setMessage(old=>(old+' '+t).trim().slice(0,2000))}/>
            <button className="button" disabled={locked||!message.trim()}><Send size={16}/>{thinking?'Thinking…':history.length||plan?'Send':'Plan evening'}</button>
          </div>
        </div>
        <div className="evening-row">
          {!history.length&&!plan&&!message&&<button type="button" className="text-button" onClick={()=>{setMessage(example);input.current?.focus()}}>Use an example</button>}
          {plan&&!message&&plan.courses.some(c=>!c.wineId&&!c.alcoholFree&&!c.shopping)&&plan.drinkers!==0&&<button type="button" className="text-button" onClick={()=>{setMessage('Suggest pairings from my cellar for the open courses. Keep my other choices.');input.current?.focus()}}>Suggest pairings</button>}
          <small title="Reserved against your AI spending limits">$0.04 per reply · $0.03 for voice</small>
        </div>
      </form>:<p>AI isn’t configured. You can still build a menu and schedule by hand.</p>)}
      {error&&<p className="error" role="alert">{error}</p>}
      {thinking&&<p role="status">Checking your bottles and working through the timing…</p>}
      {!editing&&!plan&&<button className="text-button" disabled={locked} onClick={()=>setEditing(true)}><NotebookPen size={16}/>Plan by hand</button>}
    </div>
    {editing?<PlanEditor initial={plan??blankPlan()} wines={wines} cancel={()=>{setEditing(false);scroll()}} apply={next=>{
      setPlan(next);setEditing(false);setDirty(true);setError('');scroll();
    }}/>:plan&&<>
      <div className="evening-row evening-controls">
        <button className="text-button" disabled={locked} onClick={()=>setEditing(true)}><NotebookPen size={16}/>Edit details</button>
        <button className="button" disabled={locked||!dirty&&!!saved?.active} onClick={commit}>{!dirty&&saved?.active?<><Check size={16}/>Saved</>:<><Bookmark size={16}/>{saved&&!saved.active?'Restore plan':'Save plan'}</>}</button>
      </div>
      <EveningSummary plan={plan} wines={wines} onOpen={onOpen} busy={locked} records={records} saveIdea={saveIdea}/>
      <button className="text-button" onClick={()=>{scroll();input.current?.focus({preventScroll:true})}}>Back to the conversation <ArrowUp size={16}/></button>
    </>}
    {!!plans.length&&<section className="evening-saved">
      <div className="evening-row"><h2>Saved evenings</h2><label><input type="checkbox" checked={archived} onChange={e=>setArchived(e.target.checked)}/> Archived</label></div>
      {!active.length&&<small>No {archived?'archived':'active'} plans.</small>}
      {active.map(r=><div className="evening-row" key={r.id}>
        <button className="evening-link" disabled={locked} onClick={()=>switchPlan(r)}>{r.data.title}<small>{r.data.date?day(r.data.date)+' · ':''}{r.data.guests} people</small></button>
        <button className="text-button" disabled={locked||saved?.id===r.id&&!!(dirty||message.trim()||editing)} onClick={()=>archive(r)}>{archived?'Restore':'Archive'}</button>
      </div>)}
    </section>}
  </div>;
}

function EveningSummary({plan,wines,onOpen,saveIdea,records,busy}:Pick<Props,'wines'|'onOpen'|'saveIdea'|'records'|'busy'>&{plan:EveningPlan}){
  const {menu,steps,supplies,shopping,values,total}=eveningDetails(plan,wines);
  const schedule=useRef<HTMLElement>(null);
  const when=(at:number)=>timeLabel(plan.arrival,at);
  return <article className="evening-plan">
    <header>
      <span className="evening-caption">{[plan.date&&day(plan.date),plan.arrival&&when(0)].filter(Boolean).join(' · ')||'Your evening'}</span>
      <h2>{plan.title}</h2>
      <p>{plan.guests} total · {plan.drinkers??plan.guests} having wine · {bottles(total)} from the cellar</p>
      {plan.notes&&<p>{plan.notes}</p>}
      <button className="text-button evening-jump" onClick={()=>{schedule.current?.focus({preventScroll:true});schedule.current?.scrollIntoView()}}>Jump to preparation <ArrowDown size={15}/></button>
    </header>
    <div className="evening-columns">
      <div>
        <h3>The pairings</h3>
        {menu.map((c,i)=><section className="evening-course" key={c.id}>
          <span className="evening-caption">{c.stage??'Course '+(i+1)} · {when(c.after)}</span>
          <h4>{c.dish}</h4>
          {c.wine&&!c.missing?<button className="evening-link" onClick={()=>onOpen(c.wine!)}>{c.label}</button>:<strong>{c.missing?'Unavailable · choose another pairing':c.choice?'Optional · '+c.choice:c.label}</strong>}
          {c.reason&&!c.missing&&(plan.drinkers!==0||c.alcoholFree)&&<p>{c.reason}</p>}
        </section>)}
        {supplies.length>0&&<section className="evening-supply">
          <h3>From your cellar</h3>
          {supplies.map(q=><div key={q.wineId}>
            <strong>{q.count} × {q.wine?wineName(q.wine):'Wine no longer recorded'}</strong>
            <small>{q.courses>1?q.courses+' courses · ':''}{q.assumedSize?'Assuming 750':q.wine?.bottleSizeMl} ml · {q.available} available</small>
            {q.locations.map((location,i)=><p className="evening-location" key={i}><MapPin size={15}/>{location}</p>)}
            {q.shortage>0&&<p className="notice">{q.reserved?'Reserved · choose a replacement.':bottles(q.shortage)+' short. Ask for a different pairing or adjust the pours.'}</p>}
          </div>)}
        </section>}
        <small>Allowing {plan.pourMl} ml per person having wine per course. Saving a plan leaves your inventory untouched.</small>
        {shopping.length>0&&<section className="evening-shop"><h3>Optional shopping</h3>
          {shopping.map(({title,reason},i)=>{
            const added=records.some(r=>r.kind==='idea'&&r.active&&r.data.title===title);
            return <div key={i}><strong>{title}</strong><small>{reason}</small>
              <button className="text-button" disabled={busy||added} onClick={()=>saveIdea({title,reason,catalogId:null}).catch(()=>{})}>
                {added?<><Check size={16}/>On your list</>:<><Plus size={16}/>Add to shopping ideas</>}
              </button>
            </div>;
          })}
        </section>}
        {(values.length>0||plan.budget!=null)&&<details><summary>Planning value</summary>
          {plan.budget!=null&&<p>Ceiling · {plan.currency} {plan.budget}</p>}
          {values.map(p=><p key={p.currency}>{formatRange(p)}{plan.budget!=null&&plan.currency===p.currency&&p.high>plan.budget?' · above your ceiling':''}</p>)}
          <small>Recorded values for bottles on hand. Missing prices, extra purchases and other currencies don’t count toward your ceiling.</small>
        </details>}
      </div>
      <section className="evening-prep" ref={schedule} tabIndex={-1}>
        <h3>Preparation schedule</h3>
        <p>{plan.arrival?'Guests arrive at '+when(0)+'.':'Times are relative to arrival. Tell me when guests arrive to see clock times.'} Chilling and opening times are estimates.</p>
        <ol>{steps.map((s,i)=><li key={i}>
          <span className="evening-caption">{when(s.at)}</span><strong>{s.action}</strong><p>{s.detail}</p>
        </li>)}</ol>
      </section>
    </div>
  </article>;
}

function PlanEditor({initial,wines,cancel,apply}:{initial:EveningPlan;wines:Wine[];cancel:()=>void;apply:(next:EveningPlan)=>void}){
  const [draft,setDraft]=useState(initial);
  const [error,setError]=useState('');
  const eligible=wines.filter(w=>w.quantity>0&&!w.protected&&!w.sentimental);
  const update=(patch:Partial<EveningPlan>)=>setDraft({...draft,...patch});
  function patchCourse(i:number,patch:Partial<EveningPlan['courses'][number]>){
    update({courses:draft.courses.map((c,n)=>i===n?{...c,...patch}:c)});
  }
  function move(i:number,j:number){
    const rows=[...draft.courses];
    [rows[i],rows[j]]=[rows[j],rows[i]];
    update({courses:rows.map((c,n)=>({...c,after:draft.courses[n].after}))});
  }
  function confirm(){
    const valid=partySchema.safeParse(draft);
    if(!valid.success)return setError(valid.error.issues[0].message);
    if(draft.courses.some((c,i)=>i>0&&(c.after??i*45)<(draft.courses[i-1].after??(i-1)*45)))return setError('Keep the courses in time order.');
    apply(valid.data);
  }
  return <form className="life-party-form evening-edit" onSubmit={e=>{e.preventDefault();confirm()}}>
    <div className="evening-row"><h2>Evening details</h2><button className="text-button" type="button" onClick={cancel}>Cancel</button></div>
    <div className="life-card">
      <label>Plan name<input required maxLength={180} value={draft.title} onChange={e=>update({title:e.target.value})}/></label>
      <div className="form-grid">
        <label>Date<input type="date" value={draft.date??''} onChange={e=>update({date:e.target.value||null})}/></label>
        <label>Arrival<input type="time" value={draft.arrival??''} onChange={e=>update({arrival:e.target.value||null})}/></label>
        <label>Total people<input type="number" min={1} max={100} required value={draft.guests||''} onChange={e=>update({guests:Number(e.target.value)})}/></label>
        <label>Having wine<input type="number" min={0} max={draft.guests} placeholder="Everyone" value={draft.drinkers??''} onChange={e=>update({drinkers:e.target.value===''?undefined:Number(e.target.value)})}/></label>
        <label>Pour per course (ml)<input type="number" required min={30} max={200} value={draft.pourMl||''} onChange={e=>update({pourMl:Number(e.target.value)})}/></label>
      </div>
    </div>
    {draft.courses.map((c,i)=><section key={c.id} className="life-card life-course">
      <div className="evening-row"><strong>Course {i+1}</strong><div>
        {i>0&&<button type="button" className="icon" aria-label={'Move course '+(i+1)+' earlier'} onClick={()=>move(i,i-1)}><ArrowUp size={17}/></button>}
        {i<draft.courses.length-1&&<button type="button" className="icon" aria-label={'Move course '+(i+1)+' later'} onClick={()=>move(i,i+1)}><ArrowDown size={17}/></button>}
        {draft.courses.length>1&&<button type="button" className="icon" aria-label={'Remove course '+(i+1)} onClick={()=>update({courses:draft.courses.filter(row=>row.id!==c.id)})}><X size={17}/></button>}
      </div></div>
      <label>What are you serving?<input required maxLength={400} value={c.dish} onChange={e=>patchCourse(i,{dish:e.target.value,reason:''})}/></label>
      <div className="form-grid">
        <label>Course<select value={c.stage??'Other'} onChange={e=>patchCourse(i,{stage:e.target.value as typeof c.stage})}>{stages.map(s=><option key={s}>{s}</option>)}</select></label>
        <label>Minutes after arrival<input type="number" required min={0} max={720} value={c.after??i*45} onChange={e=>patchCourse(i,{after:Number(e.target.value)})}/></label>
      </div>
      <label>Wine<select value={c.alcoholFree?'none':c.wineId??''} onChange={e=>{
        const id=e.target.value;
        patchCourse(i,{wineId:id==='none'?null:id||null,alcoholFree:id==='none',reason:'',shopping:'',chill:undefined,open:undefined,decant:false});
      }}>
        <option value="">{c.shopping?'Optional · '+c.shopping:'Choose later'}</option><option value="none">Alcohol-free</option>
        {eligible.map(w=><option key={w.id} value={w.id}>{wineName(w)} · {w.quantity} available</option>)}
        {c.wineId&&!eligible.some(w=>w.id===c.wineId)&&<option disabled value={c.wineId}>Previously selected wine unavailable</option>}
      </select></label>
    </section>)}
    <button className="outline" type="button" disabled={draft.courses.length>=8} onClick={()=>update({courses:[...draft.courses,{...blankCourse(),after:Math.min(720,(draft.courses.at(-1)?.after??(draft.courses.length-1)*45)+45)}]})}><Plus size={16}/>Add a course</button>
    <div className="form-grid">
      <label>Value ceiling<input type="number" min={0} max={100000} step=".01" value={draft.budget??''} onChange={e=>update({budget:e.target.value===''?null:Number(e.target.value)})}/></label>
      <label>Currency<select value={draft.currency} onChange={e=>update({currency:e.target.value as EveningPlan['currency']})}><option>USD</option><option>EUR</option><option>GBP</option></select></label>
    </div>
    <label>Notes<textarea maxLength={2000} value={draft.notes} onChange={e=>update({notes:e.target.value})}/></label>
    {error&&<p role="alert" className="error">{error}</p>}
    <div className="evening-row"><button type="button" className="text-button" onClick={cancel}>Cancel</button><button className="button">Apply to draft</button></div>
  </form>;
}
