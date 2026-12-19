import CellarDialog from './cellar-dialog';
import {useLayoutEffect,useRef,useState} from 'react';
import RecommendationFeedback from './recommendation-feedback';
import type {RecommendationHistory} from '../lib/recommendation-feedback';
import {ArrowLeft,Bookmark,History,ChartNoAxesColumn,Camera,Check,Grid2X2,ShoppingBag,Sparkles,Upload,UtensilsCrossed,Wine as WineIcon,X} from 'lucide-react';
import {usePhotoBatch} from './photo-upload';
import {PhotoProgressDialog} from './scan-progress';
import {purchasedLabelPhoto} from './choice-photo';
import SommelierThinking from './sommelier-thinking';
import Pick from './choice-pick';
import ExploreResults from './explore-results';
import ChoiceHistory from './choice-history';
import ChoicePlaceEditor from './choice-place';
import type {ChoicePlace,ChoiceSession} from '../lib/choice-history-schema';
import type {ChoiceMode,ChoiceScan,ChoiceResult,ChoicePick,ChooseInput} from '../lib/choice-schema';

const modes=[{id:'cellar' as const,title:'My cellar',description:'Choose from the bottles you own.',Icon:Grid2X2},{id:'restaurant' as const,title:'At a restaurant',description:'Bring a menu or wine list.',Icon:UtensilsCrossed},{id:'store' as const,title:'At a store',description:'Compare the bottles on the shelf.',Icon:ShoppingBag},{id:'explore' as const,title:'Explore wines',description:'Find your match from a photo.',Icon:Camera}];
export default function HelpMeChoose({profile,aiConfigured,renderBalance,onBack,onTaste,onSettings,onOpenWine,onReload,history=[],initialSession=null,onArchiveBack}:{renderBalance:(back:()=>void)=>React.ReactNode;profile:any;history?:RecommendationHistory[];initialSession?:ChoiceSession|null;onArchiveBack?:()=>void;aiConfigured:boolean;onBack:()=>void;onTaste:()=>void;onSettings:()=>void;onOpenWine:(id:string)=>void;onReload:()=>Promise<any>}){
 const [view,setView]=useState<'choose'|'history'|'balance'>('choose'),[place,setPlace]=useState<ChoicePlace|null>(null),[lookupId,setLookupId]=useState<string|null>(null),[savedPicks,setSavedPicks]=useState<string[]>([]),[archived,setArchived]=useState<ChoiceSession|null>(null),[savingPick,setSavingPick]=useState('');
 const pendingLookup=useRef<{key:string;id:string}|null>(null);
 const [mode,setMode]=useState<ChoiceMode|null>(null),[meal,setMeal]=useState(''),[budget,setBudget]=useState(''),[currency,setCurrency]=useState<'USD'|'EUR'|'GBP'>('USD');
 const exploring=mode==='explore';
 const [research,setResearch]=useState(true);
 const camera=useRef<HTMLInputElement>(null),uploads=useRef<HTMLInputElement>(null);
 const {progress:uploadProgress,upload}=usePhotoBatch();
 const [photos,setPhotos]=useState<string[]>([]),[list,setList]=useState(''),[scan,setScan]=useState<ChoiceScan|null>(null),[result,setResult]=useState<ChoiceResult|null>(null),[busy,setBusy]=useState(false),[stage,setStage]=useState(''),[error,setError]=useState(''),[moreDishes,setMoreDishes]=useState(false);
 const [selectedWine,setSelectedWine]=useState<ChoicePick|null>(null),[purchasePreview,setPurchasePreview]=useState<any>(null),[purchaseMatch,setPurchaseMatch]=useState(''),[purchaseBusy,setPurchaseBusy]=useState(false),[purchaseError,setPurchaseError]=useState(''),[purchases,setPurchases]=useState<Record<string,{wineId:string}>>({});
 const purchaseLock=useRef(false),previewSequence=useRef(0),purchaseIds=useRef(new Map<string,string>());
 const lock=useRef(false),resultTop=useRef<HTMLDivElement>(null),formTop=useRef<HTMLDivElement>(null);
 useLayoutEffect(()=>{if(result&&!busy)resultTop.current?.scrollIntoView({block:'start',behavior:'instant'});},[result,busy]);
 async function call(body:any){const r=await fetch('/api/cellar',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const d:any=await r.json();if(!r.ok)throw Error(d.error||'Could not choose a bottle. Please try again.');return d;}
 function changeMode(next:ChoiceMode){pendingLookup.current=null;setResearch(true);setArchived(null);setLookupId(null);setSavedPicks([]);setPlace(null);setMode(next);setResult(null);setError('');setScan(null);setPhotos([]);setList('');setMoreDishes(false);}
 async function addPhotos(files:File[]){
   if(lock.current||!files.length)return;
   if(photos.length+files.length>4){
     setError('Use up to four photos at a time. Remove one to add a closer view.');
     return;
   }
   lock.current=true;
   setError('');
   try{
     const keys=await upload(files);
     setPhotos(p=>[...new Set([...p,...keys])]);
     setScan(null);
     setResult(null);
   }catch(e){setError('Could not prepare this photo. '+(e as Error).message)}
   finally{lock.current=false}
 }
 async function choose(refinement:ChooseInput['refinement']=null){if(!mode||lock.current)return;lock.current=true;setBusy(true);setError('');try{let read=scan;
  if(!read&&(photos.length||list.trim())){setStage(exploring?'Reading the labels…':'Reading the menu, labels and prices…');read=await call({action:'readChoices',photos,text:list});setScan(read);if(!exploring&&read!.dishes.length&&!meal.trim()){setStage('');requestAnimationFrame(()=>formTop.current?.scrollIntoView({block:'start',behavior:'instant'}));return;}}
  setStage(exploring?(research?'Researching the labels and comparing them with your taste…':'Comparing these wines with your taste…'):'Considering your taste and what you’re eating…');
  const request:ChooseInput=exploring?{mode,research,meal:'',localCurrency:null,budget:null,scanId:read?.id??null,refinement:null,previousPickId:null}:{mode,meal,localCurrency:currency,budget:budget.trim()?{max:Number(budget),currency}:null,scanId:read?.id??null,refinement,previousPickId:refinement?result?.picks[0]?.id??null:null};
  const payload={...request,place:exploring?null:place,sourceText:list},key=JSON.stringify(payload);if(!pendingLookup.current||pendingLookup.current.key!==key)pendingLookup.current={key,id:crypto.randomUUID()};const response=await call({action:'chooseWine',...payload,lookupId:pendingLookup.current.id});setLookupId(response.lookupId);setSavedPicks([]);setArchived(null);setResult(response);pendingLookup.current=null;await onReload();
 }catch(e){setError((e as Error).message)}finally{lock.current=false;setBusy(false);setStage('')}}
 async function inspect(pick:ChoicePick){const sequence=++previewSequence.current;setSelectedWine(pick);setPurchasePreview(null);setPurchaseMatch('');setPurchaseError('');if(mode!=='store'||!scan)return;try{const preview=await call({action:'previewChoicePurchase',scanId:scan.id,choiceId:pick.id,localCurrency:currency});if(sequence!==previewSequence.current)return;setPurchasePreview(preview);setPurchaseMatch(preview.exactMatchId??'');}catch(e){if(sequence===previewSequence.current)setPurchaseError((e as Error).message);}}
 function closePurchase(){if(purchaseLock.current)return;previewSequence.current++;setSelectedWine(null);}
 async function buy(){if(!selectedWine||!scan||!purchasePreview||purchaseLock.current)return;const pick=selectedWine,key=scan.id+':'+pick.id;if(purchases[key])return;purchaseLock.current=true;setPurchaseBusy(true);setPurchaseError('');let requestId=purchaseIds.current.get(key);if(!requestId){requestId=crypto.randomUUID();purchaseIds.current.set(key,requestId);}try{const labelPhoto=await purchasedLabelPhoto(pick);const saved=await call({action:'purchaseChoice',scanId:scan.id,choiceId:pick.id,requestId,confirmed:true,localCurrency:currency,existingId:purchaseMatch&&purchaseMatch!=='separate'?purchaseMatch:null,separate:purchaseMatch==='separate',labelPhoto});setPurchases(p=>({...p,[key]:{wineId:saved.wineId}}));await onReload();}catch(e){setPurchaseError((e as Error).message)}finally{purchaseLock.current=false;setPurchaseBusy(false);}}
 function revise(){setArchived(null);setLookupId(null);setSavedPicks([]);setResult(null);setError('');requestAnimationFrame(()=>formTop.current?.scrollIntoView({block:'start',behavior:'instant'}));}
 async function savePick(pick:ChoicePick){if(!lookupId||savingPick)return;setSavingPick(pick.id);setPurchaseError('');try{const saved=!savedPicks.includes(pick.id);await call({action:'saveChoiceWine',wine:{sessionId:lookupId,pickId:pick.id,saved}});setSavedPicks(p=>saved?[...p,pick.id]:p.filter(id=>id!==pick.id));}catch(e){setPurchaseError((e as Error).message);setError((e as Error).message)}finally{setSavingPick('')}}
 function openSession(s:ChoiceSession){setResearch(s.request.research!==false);setMode(s.request.mode);setMeal(s.request.meal);setCurrency(s.request.localCurrency??s.request.budget?.currency??'USD');setBudget(s.request.budget?String(s.request.budget.max):'');setPlace(s.request.place);setList(s.request.sourceText);setPhotos(s.scan?.photos??[]);setScan(s.scan);setResult(s.result);setLookupId(s.id);setSavedPicks(s.savedPickIds);setArchived(s);setError('');setView('choose');window.scrollTo({top:0,behavior:'instant'});}
 const bookmark=(pick:ChoicePick)=>lookupId?<button className={'outline choice-save'+(savedPicks.includes(pick.id)?' selected':'')} disabled={!!savingPick} aria-pressed={savedPicks.includes(pick.id)} onClick={()=>savePick(pick)}><Bookmark size={17} fill={savedPicks.includes(pick.id)?'currentColor':'none'}/>{savingPick===pick.id?'Saving…':savedPicks.includes(pick.id)?'Saved for later':exploring?'Save for later':'Save this wine'}</button>:null;
 useLayoutEffect(()=>{if(initialSession)openSession(initialSession)},[initialSession]);
 const feedback=(pick:ChoicePick)=>pick.recommendationId?<RecommendationFeedback exploring={exploring} recommendationId={pick.recommendationId} initial={history.find(r=>r.id===pick.recommendationId)?.feedback} onSaved={onReload}/>:null;
 const photoControls=exploring?<div className="choice-photo-actions">
   <button className="outline" type="button" disabled={photos.length>=4} onClick={()=>camera.current?.click()}><Camera size={18}/>{photos.length?'Add photo':'Take a photo'}</button>
   <input ref={camera} aria-label="Take a wine photo" type="file" accept="image/*" capture="environment" onChange={e=>{if(e.target.files?.length)addPhotos(Array.from(e.target.files));e.target.value=''}}/>
   <button className="text-button" type="button" disabled={photos.length>=4} onClick={()=>uploads.current?.click()}><Upload size={17}/>Upload photos</button>
   <input ref={uploads} aria-label="Upload wine photos" type="file" accept="image/*" multiple onChange={e=>{if(e.target.files?.length)addPhotos(Array.from(e.target.files));e.target.value=''}}/>
 </div>:<div className="choice-photo-actions"><label className="outline"><Camera size={18}/>Take a photo<input disabled={busy||photos.length>=4} aria-label="Take a menu or wine photo" type="file" accept="image/*" capture="environment" onChange={e=>{if(e.target.files?.length)addPhotos(Array.from(e.target.files));e.target.value=''}}/></label><label className="text-button"><Upload size={17}/>Upload photos<input disabled={busy||photos.length>=4} aria-label="Upload menu or wine photos" type="file" accept="image/*" multiple onChange={e=>{if(e.target.files?.length)addPhotos(Array.from(e.target.files));e.target.value=''}}/></label></div>;
 const photoSection=<><p className="choice-photo-hint">{exploring?'Face the labels toward the camera. Include several bottles in one shot or add up to four photos.':mode==='store'?'Include the labels and their price tags. A few clear shelf photos work better than a distant wall.':mode==='restaurant'?'Photograph the food menu, wine list, or both. You can use up to four photos.':'Photograph a menu to choose a pairing from your own bottles.'}</p>{photos.length>0&&<div className="choice-photos">{photos.map((key,i)=><div key={key}><img src={'/api/photo/'+key} alt={'Photo '+(i+1)+' to read'}/><span>{i+1}</span><button type="button" className="icon" disabled={busy} aria-label={'Remove photo '+(i+1)} onClick={()=>{setPhotos(p=>p.filter(k=>k!==key));setScan(null);setResult(null)}}><X size={15}/></button></div>)}</div>}{photoControls}</>;
 const tasteText=profile?.ratedWines?`Using your taste profile and ${profile.ratedWines} personally rated wine${profile.ratedWines===1?'':'s'}.`:'Using your taste profile. Your tasting history is still getting started.';
 function showView(next:typeof view) {
   setView(next);
   window.scrollTo({top:0,behavior:'instant'});
 }
 if(view==='history')return <ChoiceHistory onBack={()=>showView('choose')} onOpen={openSession}/>;
 if(view==='balance')return renderBalance(()=>showView('choose'));
 const processingPhotos=!!uploadProgress||(busy&&photos.length>0);
 return <section className="help-me-choose" aria-label="Help me choose a bottle">
   {processingPhotos&&<PhotoProgressDialog title={exploring?'Explore wines':'Help me choose'}
     stage={uploadProgress?.stage??stage} photos={uploadProgress?[...photos,...uploadProgress.photos]:photos}/>}
   {purchaseBusy&&selectedWine?.photo&&<PhotoProgressDialog title="Wine details"
     stage="Adding to your cellar…" photos={[selectedWine.photo]}/>}
   <button className="text-button choice-back" onClick={()=>archived?(onArchiveBack?onArchiveBack():setView('history')):onBack()}>
     <ArrowLeft size={16}/>{archived?(onArchiveBack?'Past picks':'History'):'Home'}
   </button>
   {!exploring&&<div className="page-head">
     <div><h1>Find the right bottle</h1><p>Choose from your cellar, a list or a photo.</p></div>
     <div className="choice-tools">
       <button className="outline choice-history-button" disabled={busy} onClick={()=>showView('history')}>
         <History size={17}/>History &amp; saved wines
       </button>
       {!archived && <button className="outline" disabled={busy} onClick={()=>showView('balance')}>
         <ChartNoAxesColumn size={17}/>Cellar balance
       </button>}
     </div>
   </div>}
 {!mode&&!result?<><h2 className="choice-question">What’s in front of you?</h2><div className="choice-modes">{modes.map(({id,title,description,Icon})=><button className="choice-mode" data-mode={id} key={id} onClick={()=>changeMode(id)}><Icon size={28} strokeWidth={1.2}/><span><strong>{title}</strong><small>{description}</small></span></button>)}</div><div className="choice-taste-note"><WineIcon size={19}/><p>{tasteText}</p><button className="text-button" onClick={onTaste}>Your taste</button></div></>:<>
 <div className={exploring?"choice-context explore-context":"choice-context"}><strong>{modes.find(m=>m.id===mode)?.title??'Earlier recommendation'}</strong><button className="text-button" disabled={busy} onClick={()=>{setMode(null);setArchived(null);setLookupId(null);setError('');setResult(null)}}>Change</button></div>
 {error&&<div className="error" role="alert">{error}</div>}
 {!aiConfigured&&<div className="notice">Set up your OpenAI API key to use Help me choose. <button className="text-button" onClick={onSettings}>Open settings</button></div>}
 {busy&&!processingPhotos?<div className="choice-thinking"><SommelierThinking/><p role="status">{stage}</p></div>:exploring?(
  result && lookupId ? <div className="choice-results" ref={resultTop}>
    <ExploreResults key={lookupId} result={result} sessionId={lookupId} archived={archived} scan={scan}
      bookmark={bookmark} feedback={feedback} call={call} onRevise={revise} onNew={()=>{changeMode('explore');window.scrollTo({top:0,behavior:'instant'})}}/>
  </div> :
  <div ref={formTop}><form className="choice-form explore-form" onSubmit={e=>{e.preventDefault();choose()}}>
    <section className="explore-camera">
      <h2>Which would I like?</h2>
      {photoSection}
    </section>
    <details className="choice-paste" open={list.trim()?true:undefined}>
      <summary>Or type the wine names</summary>
      <textarea aria-label="Wine names" value={list} maxLength={6000} placeholder="One wine per line. Include the producer and vintage if you know them." onChange={e=>{setList(e.target.value);setScan(null)}}/>
    </details>
    <label className="research-option"><input type="checkbox" checked={research} onChange={e=>setResearch(e.target.checked)}/>
      <span>Research the labels<small>{research?'Look for producer notes and other published sources.':'Quick comparison using the labels and typical wine styles.'}</small></span>
    </label>
    <button className="button choice-submit" disabled={!aiConfigured||(!photos.length&&!list.trim())}><Sparkles size={18}/>Compare with my taste</button>
    <p className="explore-caption">{tasteText} Lookups stay in your private history. Your bottle count stays the same.</p>
    <small className="choice-budget-note">AI allowance · $0.04 per new photo or $0.02 for text alone, plus $0.02 per group of six wines{research?' and $0.10 per group of four for research':''}. <button type="button" className="text-button" onClick={onSettings}>Spending settings</button></small>
  </form></div>
 ):result?<div ref={resultTop} className="choice-results">
  {lookupId&&<div className="choice-history-context"><span>{archived?new Date(archived.createdAt.replace(' ','T')+'Z').toLocaleString():'Saved to your lookup history'}</span>{meal&&<p><strong>Meal:</strong> {meal}</p>}{archived&&<p className="subtle">Saved advice from that visit. Prices, availability and your taste may have changed.</p>}<ChoicePlaceEditor value={place} onChange={setPlace} kind={mode==='store'?'store':'restaurant'} allowLocation={!archived&&mode!=='cellar'} onSave={async next=>{await call({action:'labelChoicePlace',label:{sessionId:lookupId,place:next}});setPlace(next)}}/>{(photos.length>0||list)&&<details className="choice-source"><summary>Original menu, list & photos</summary>{photos.length>0&&<div className="choice-photos">{photos.map((key,n)=><a key={key} href={'/api/photo/'+key} target="_blank" rel="noreferrer"><img src={'/api/photo/'+key} alt={'Original photo '+(n+1)}/></a>)}</div>}{list&&<p className="choice-source-text">{list}</p>}</details>}</div>}<p className="choice-summary">{result.summary}</p>
  {result.picks[0]&&<Pick pick={result.picks[0]} primary feedback={<>{bookmark(result.picks[0])}{feedback(result.picks[0])}</>} onOpenWine={onOpenWine} onInspect={inspect}/>}
  {result.picks.length>1&&<section className="choice-alternatives"><h2>{result.picks.length===2?'Another to consider':'Two more to consider'}</h2>{result.picks.slice(1).map(p=><details key={p.id}><summary>{p.producer} {p.name} {p.vintage??''}</summary><Pick pick={p} primary={false} feedback={<>{bookmark(p)}{feedback(p)}</>} onOpenWine={onOpenWine} onInspect={inspect}/></details>)}</section>}
  {result.styles.length>0&&<section className="choice-styles"><h2>{result.status==='no_match'?'What to look for instead':'What to ask for'}</h2>{result.styles.map(s=><article key={s.name}><h3>{s.name}</h3><p>{s.reason}</p><p><strong>{mode==='restaurant'?'Ask your server:':mode==='store'?'Ask at the store:':'Look for:'}</strong> {s.askFor}</p></article>)}</section>}
  {result.warnings.length>0&&<details className="choice-notes"><summary>What this recommendation is based on</summary>{result.warnings.map((warning,i)=><p key={i}>{warning}</p>)}{result.considered>0&&<p>{result.considered} eligible wine{result.considered===1?'':'s'} compared.</p>}</details>}
  {!archived&&result.status==='ready'&&<div className="choice-refinements"><button className="outline" onClick={()=>choose('smoother')}>Something smoother</button>{result.picks[0]?.price&&<button className="outline" onClick={()=>choose('cheaper')}>Less expensive</button>}<button className="text-button" onClick={()=>choose('different')}>Another pick</button></div>}
  <button className="button" onClick={()=>{if(archived&&!mode){setResult(null);setArchived(null);setLookupId(null)}else revise()}}>{archived?'Choose again':result.status==='needs_photo'||result.status==='styles'?'Add a wine-list or bottle photo':result.status==='no_match'?'Change the options':'Change meal, photos or budget'}</button>
 </div>:<div ref={formTop} className="choice-form-wrap"><form className="choice-form" onSubmit={e=>{e.preventDefault();choose()}}>
  {mode!=='cellar'&&<ChoicePlaceEditor value={place} onChange={setPlace} kind={mode==='store'?'store':'restaurant'}/>}<label className="choice-meal">What are you eating?<input aria-label="What are you eating?" placeholder="Ribeye, salmon, or just a glass…" value={meal} maxLength={1000} onChange={e=>setMeal(e.target.value)}/></label>
  {scan?.dishes.length? <div className="choice-dishes"><p>Choose a dish from your menu, or describe your meal above.</p><div>{scan.dishes.slice(0,moreDishes?24:8).map(d=><button type="button" className={'outline'+(meal===d?' selected':'')} aria-pressed={meal===d} key={d} onClick={()=>setMeal(d)}>{meal===d&&<Check size={14}/>} {d}</button>)}<button type="button" className={'outline'+(meal==='Just a glass; no meal'?' selected':'')} onClick={()=>setMeal('Just a glass; no meal')}>Just a glass</button></div>{scan.dishes.length>8&&<button type="button" className="text-button" onClick={()=>setMoreDishes(v=>!v)}>{moreDishes?'Fewer dishes':'Show all dishes'}</button>}</div>:null}
  {mode==='cellar'?<details className="choice-menu-photo"><summary>Use a menu photo</summary>{photoSection}</details>:<section className="choice-photo-section"><h2>{mode==='restaurant'?'Your menu or wine list':'What’s on the shelf?'}</h2>{photoSection}<details className="choice-paste"><summary>Or paste a menu or wine list</summary><textarea aria-label="Paste a menu or wine list" value={list} maxLength={6000} onChange={e=>{setList(e.target.value);setScan(null)}} placeholder="Wine names, vintages and bottle prices, if listed…"/></details></section>}
  {scan&&<details className="choice-readback"><summary>{scan.wines.filter(w=>w.confidence!=='low').length} readable wines{scan.dishes.length?` and ${scan.dishes.length} dishes`:''} · Check what I read</summary>{scan.wines.map(w=><p key={w.id}>{w.producer} {w.name} {w.vintage??'· vintage unreadable'}{w.confidence==='low'?' · identity unclear, excluded':''}</p>)}{scan.warnings.map((w,i)=><p key={i}>{w}</p>)}</details>}
  <div className="choice-budget"><label>{mode==='cellar'?'Bottle value up to (optional)':'Budget per bottle (optional)'}<input aria-label="Maximum per bottle" type="number" min=".01" max="1000000" step=".01" inputMode="decimal" placeholder="Any" value={budget} onChange={e=>setBudget(e.target.value)}/></label><label>Local currency<select aria-label="Budget currency" value={currency} onChange={e=>setCurrency(e.target.value as typeof currency)}><option>USD</option><option>EUR</option><option>GBP</option></select></label></div>
  <div className="choice-taste-note"><Sparkles size={17}/><p>{tasteText}</p><button type="button" className="text-button" onClick={onTaste}>Your taste</button></div>
  {mode==='cellar'&&<small className="choice-reserved">Reserved and sentimental bottles stay saved.</small>}
  <button className="button choice-submit" disabled={!aiConfigured||(mode==='store'&&!photos.length&&!list.trim())}><Sparkles size={17}/>Help me choose</button>
  <small className="choice-budget-note">Within your AI limits: $0.04 per new photo read and $0.02 per recommendation. <button type="button" className="text-button" onClick={onSettings}>Spending settings</button></small>
 </form></div>}
 </>}
 {selectedWine&&<CellarDialog label={selectedWine.name} close={closePurchase}><section className="modal choice-purchase-modal"><header><h2>Wine details</h2><button className="icon" aria-label="Close wine details" disabled={purchaseBusy} onClick={closePurchase}><X/></button></header><Pick pick={selectedWine} primary={false} onOpenWine={onOpenWine}/>{bookmark(selectedWine)}{purchaseError&&<div className="error" role="alert">{purchaseError}</div>}{mode==='store'&&(scan&&purchases[scan.id+':'+selectedWine.id]?<div className="choice-purchased" role="status"><Check size={22}/><p>Added one bottle to your cellar, unassigned. You can place it in a rack or fridge later.</p><button className="outline" onClick={()=>{onOpenWine(purchases[scan.id+':'+selectedWine.id].wineId);closePurchase()}}>View in my cellar</button></div>:<div className="choice-purchase-actions">{!purchasePreview&&!purchaseError&&<p role="status">Checking your cellar…</p>}{purchasePreview?.duplicates.length>0&&<div className="choice-purchase-matches">{purchasePreview.exactMatchId?<p>This wine is already in your cellar. Adds one more bottle without changing its existing locations or notes.</p>:<><label>Is it a wine you already own?<select aria-label="Match purchased wine to cellar" value={purchaseMatch} onChange={e=>setPurchaseMatch(e.target.value)}><option value="">Choose a match or a separate wine</option>{purchasePreview.duplicates.map((w:any)=><option key={w.id} value={w.id}>{w.producer} {w.name} {w.vintage??'Vintage unknown'} · {w.quantity} owned</option>)}<option value="separate">This is a separate wine</option></select></label></>}</div>}<p>Adds one bottle with no storage location. The shelf price is saved as a reference; the amount you paid stays editable.</p><button className="button" disabled={purchaseBusy||!purchasePreview||(purchasePreview.duplicates.length>0&&!purchaseMatch)} onClick={buy}>{purchaseBusy?'Adding to your cellar…':'I bought this'}</button></div>)}</section></CellarDialog>}
 </section>;
}
