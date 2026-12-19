
import { useState, type ReactNode } from 'react';
import { ArrowUpRight, Camera, Compass, MapPin } from 'lucide-react';
import type { ChoicePick, ChoiceResult, ChoiceScan } from '../lib/choice-schema';
import type { ChoiceSession } from '../lib/choice-history-schema';
import { PhotoProgressDialog } from './scan-progress';
import { EvidencePhoto } from './choice-pick';

type Props = {
  result: ChoiceResult;
  sessionId: string;
  scan: ChoiceScan | null;
  archived: ChoiceSession | null;
  bookmark: (pick: ChoicePick) => ReactNode;
  feedback: (pick: ChoicePick) => ReactNode;
  call: (body: unknown) => Promise<any>;
  onNew: () => void;
  onRevise: () => void;
};

function LearnMore({pick,sessionId,call}: Pick<Props,'sessionId'|'call'> & {pick: ChoicePick}) {
  const [source,setSource] = useState(pick.exploration?.source);
  const [busy,setBusy] = useState(false);
  const [error,setError] = useState('');
  async function lookup() {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const data = await call({action:'researchChoice',wine:{sessionId,pickId:pick.id}});
      setSource(data.source);
    } catch(e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return <>
    {busy && pick.photo && <PhotoProgressDialog title="Explore wines" stage="Researching your wine…" photos={[pick.photo]}/>}
    <details className="explore-source">
      <summary>Learn more <span>{source ? source.vintage ? 'Vintage source' : 'Wine source' : 'Style guide'}</span></summary>
      {source ? <>
        <p>{source.note}</p>
        <small>{source.vintage ? 'Source for the '+source.vintage+' vintage' : 'General information about the wine. Vintage unconfirmed by source.'}</small>
        <a href={source.url} target="_blank" rel="noreferrer">{new URL(source.url).hostname.replace(/^www\./,'')} <ArrowUpRight size={16}/></a>
      </> : <>
        <p>This description is a style estimate. Look for a published source for this particular wine.</p>
        <button className="outline" disabled={busy} onClick={lookup}>{busy?'Looking for sources…':'Research this wine · $0.10'}</button>
        {error && <p role="alert" className="error">{error}</p>}
      </>}
    </details>
  </>;
}

export default function ExploreResults({result,sessionId,scan,archived,bookmark,feedback,call,onNew,onRevise}: Props) {
  const picks = result.picks;
  const first = picks[0];
  const general = first?.exploration?.fit==='Style guide';
  const main = first && !general && !['Less likely','Uncertain','Mixed fit'].includes(first.exploration?.fit??'Uncertain');
  const unclear = scan?.wines.filter(w=>w.confidence==='low')??[];
  const alternative = picks.findIndex(p=>p.exploration?.adventure);
  return <section className="explore-results">
    {archived && <small>Saved comparison from {new Date(archived.createdAt.replace(' ','T')+'Z').toLocaleDateString()}</small>}
    <h2>{!first?'Try another angle':general?'What to expect':picks.length===1?'How it fits your taste':main?'Your best match':'How they compare'}</h2>
    <p className="explore-summary">{result.summary}</p>
    {alternative>0 && <button className="text-button explore-jump" onClick={()=>{
      document.getElementById('explore-'+alternative)?.focus();
    }}><Compass size={17}/>Something adventurous · {picks[alternative].name}</button>}
    {picks.map((pick,i)=>{
      const info = pick.exploration;
      if (!info) return null;
      return <article key={pick.id} tabIndex={-1} id={'explore-'+i} className="explore-wine">
        {i===1 && <h3>{general?'More labels':'Other wines'}</h3>}
        <div className="explore-label">
          <EvidencePhoto pick={pick}/>
          <div>
            <strong>{info.adventure?'Something adventurous · ':''}{info.fit}</strong>
            {pick.producer && <small>{pick.producer}</small>}
            <h3>{pick.name}</h3>
            <small>{[pick.vintage??'Vintage unknown',pick.grape|| (pick.type==='Unknown'?'':pick.type),pick.region].filter(Boolean).join(' · ')}</small>
            {(pick.where||pick.photoIndex!=null) && <small className="explore-location"><MapPin size={14}/>{[pick.photoIndex!=null?'Photo '+(pick.photoIndex+1):'',pick.where].filter(Boolean).join(' · ')}</small>}
          </div>
        </div>
        {pick.identityConfidence==='medium' && <p className="explore-warning">Check the label against the photo. The identity is tentative.</p>}
        <p><b>{info.source?'In the glass':'Likely style'}</b> {pick.expect}</p>
        <p><b>{general?'Try this':'For your taste'}</b> {pick.tasteReason}</p>
        {pick.uncertainty && <p className="explore-warning">{pick.uncertainty}</p>}
        <LearnMore pick={pick} sessionId={sessionId} call={call}/>
        <div className="explore-actions">{bookmark(pick)}{feedback(pick)}</div>
      </article>;
    })}
    {unclear.length>0 && <p className="explore-warning">Left out because the labels were unclear — {unclear.map(w=>w.name).join(', ')}. Try a closer shot.</p>}
    {result.warnings.map((w,i)=><p key={i} className="explore-warning">{w}</p>)}
    {first && <p className="explore-caption">{picks.length} {picks.length===1?'wine':'wines'} · {result.taste.ratedWines} personally rated {result.taste.ratedWines===1?'wine':'wines'} at the time. {result.taste.ratedWines<3 && 'Taste matches are tentative.'}</p>}
    <div className="explore-again">
      <button className={first?'outline':'button'} onClick={onRevise}>Change photos or names</button>
      <button className={first?'button':'outline'} onClick={onNew}><Camera size={17}/>New comparison</button>
    </div>
  </section>;
}
