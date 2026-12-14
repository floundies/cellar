
import { useEffect, useState } from 'react';
import { ArrowRight, ChevronLeft, ChevronRight, MapPin, Shuffle, Utensils, Wine as WineIcon, X } from 'lucide-react';
import { status, type Wine } from '../lib/domain';
import { vintageStatus } from '../lib/evidence';
import { wineProfile } from '../lib/wine-profile';
import { breakdown, cellarStory, countryKey, inRegion, regions, missingWindow, tonightOptions, type Evidence } from '../lib/home-discovery';
import CellarDialog from './cellar-dialog';
import BottleRow from './bottle-row';

type Props = {
  owned: Wine[];
  evidence: Evidence[];
  value: string;
  priced: number;
  onValue: () => void;
  onOpen: (wine: Wine) => void;
  onWindow: (wine: Wine) => void;
  onFilter: (filter: string) => void;
  onCollection: () => void;
  onChoose: () => void;
  onAdd: () => void;
  onCalendar: () => void;
};

const windows = [
  ['Drink soon', 'Drink soon'],
  ['In its window', 'In window'],
  ['Still maturing', 'Maturing'],
];
const plural = (count: number, noun: string) => count + ' ' + noun + (count === 1 ? '' : 's');

// Persist only the next indices. Reading is side-effect free even during React's dev remounts.
function nextIndex(key: string) {
  try {
    const n = Number(localStorage.getItem('cellar-home-' + key));
    if (Number.isSafeInteger(n) && n >= 0) return n;
  } catch { /* Private browsing may disable storage. */ }
  return Math.floor(Math.random() * regions.length);
}
function remember(key: string, index: number) {
  try { localStorage.setItem('cellar-home-' + key, String(index + 1)); } catch { /* In-page controls still work. */ }
}

function useDiscovery() {
  const [region, setRegion] = useState(() => nextIndex('region') % regions.length);
  const [pick, setPick] = useState(() => nextIndex('pick'));
  const [visit, setVisit] = useState(() => nextIndex('visit'));
  useEffect(() => remember('region', region), [region]);
  useEffect(() => remember('pick', pick), [pick]);
  useEffect(() => remember('visit', visit), [visit]);
  useEffect(() => {
    function resume() {
      if (document.hidden || document.querySelector('dialog[open]')) return;
      setRegion(i => (i + 1) % regions.length);
      setPick(i => i + 1);
      setVisit(i => i + 1);
    }
    document.addEventListener('visibilitychange', resume);
    return () => document.removeEventListener('visibilitychange', resume);
  }, []);
  return {
    region, pick, visit,
    move: (step: number) => setRegion(i => (i + step + regions.length) % regions.length),
    another: () => setPick(i => i + 1),
  };
}

function Vineyard({ index, move, owned, onOpen }: Pick<Props,'owned'|'onOpen'> & {
  index: number; move: (step: number) => void;
}) {
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);
  const region = regions[index];
  const src = region.id === 'tuscany' ? '/art/vineyard-dusk.webp' : '/art/regions/' + region.id + '.webp';
  const local = owned.filter(w => inRegion(w, region));
  const bottles = local.reduce((sum, w) => sum + w.quantity, 0);
  return <>
    <section className="home-hero" aria-label="Wine regions">
      <img key={src} className="vineyard-atmosphere" src={src} alt="" fetchPriority="high" style={{objectPosition:region.focus}}/>
      <div className="hero-greeting" aria-live="polite" aria-atomic="true">
        <span className="place"><MapPin size={15}/>{region.place}</span>
        <h1>{region.name}</h1>
        <p>{region.story}</p>
      </div>
      <div className="region-footer">
        <button onClick={() => setOpen(true)} aria-haspopup="dialog">
          Explore{bottles > 0 && ' · ' + plural(bottles,'bottle')} <ArrowRight size={17}/>
        </button>
        <div className="region-controls">
          <span>{index + 1} / {regions.length}</span>
          <button aria-label="Previous wine region" onClick={() => move(-1)}><ChevronLeft size={20}/></button>
          <button aria-label="Next wine region" onClick={() => move(1)}><ChevronRight size={20}/></button>
        </div>
      </div>
    </section>
    {open && <CellarDialog label={region.name} close={close}>
      <section className="modal region-guide">
        <header><h2>{region.name}</h2><button className="icon" aria-label="Close region" onClick={close}><X/></button></header>
        <img src={src} alt=""/>
        <p>{region.story} {region.note}</p>
        <aside><WineIcon size={21}/>{region.taste}</aside>
        <small><a href={region.url} target="_blank" rel="noopener noreferrer">{region.source} ↗</a> · AI-generated landscape</small>
        {local.length > 0 ? <>
          <h3>In your cellar</h3>
          {local.map(w => <BottleRow key={w.id} wine={w} sort="urgency" onOpen={wine => { close(); onOpen(wine); }}/>)}
        </> : <p>No bottles with this region recorded in your cellar.</p>}
      </section>
    </CellarDialog>}
  </>;
}

function CellarSummary({ owned, onCollection, onFilter, onCalendar, value, priced, onValue }: Props) {
  const total = owned.reduce((sum, w) => sum + w.quantity, 0);
  const countries = new Set(owned.map(w => countryKey(w.country)).filter(Boolean)).size;
  const types = breakdown(owned);
  const count = (state: string) => owned.reduce((sum, w) => sum + (status(w) === state ? w.quantity : 0), 0);
  return <section className="window-summary">
    <div className="section-title">
      <h2><button onClick={onCollection}>Your cellar</button></h2>
      <button className="text-button" onClick={() => onFilter('All wines')}>Browse bottles</button>
    </div>
    <button className="cellar-totals" onClick={onCollection}>
      {plural(total,'bottle')} · {plural(owned.length,'wine')}{countries > 0 && ' · ' + countries + (countries === 1 ? ' country' : ' countries')}
    </button>
    {total > 0 && <>
      <div className="wine-bar" aria-hidden="true">
        {types.map(({type,count}) => <span key={type} data-type={type} style={{flex:count}}/>)}
      </div>
      <div className="wine-key">
        {types.map(({type,count}) => <button key={type} data-type={type} onClick={() => onFilter(type === 'Unknown' ? 'Unknown type' : type)}>
          {type} <strong>{count}</strong>
        </button>)}
      </div>
    </>}
    {priced > 0 && <button className="home-value" onClick={onValue}>
      <span>Est. value{priced < total && ' · ' + priced + ' priced'}</span><strong>{value}</strong><ChevronRight size={15}/>
    </button>}
    <div className="window-counts">
      {windows.map(([state, label]) => <button key={state} onClick={() => onFilter(state)}>
        <strong>{count(state)}</strong>{label}
      </button>)}
    </div>
    <div className="window-links">
      <button onClick={() => onFilter('Past window')}>{count('Past window')} past window</button>
      <button onClick={() => onFilter('Unknown')}>{count('Unknown')} unknown</button>
      <button className="text-button" onClick={onCalendar}>All windows</button>
    </div>
  </section>;
}

function CellarNote({ options, pick, visit, evidence, onOpen }: Pick<Props,'evidence'|'onOpen'> & {
  options: Wine[]; pick: Wine; visit: number;
}) {
  const story = cellarStory(options, pick, evidence, visit);
  if (!story) return null;
  return <button className="cellar-note" onClick={() => onOpen(story.wine)}>
    <span className="place">{story.title}</span>
    <strong>{story.wine.name}</strong>
    <span>{story.copy}</span>
    <ArrowRight size={21}/>
  </button>;
}

export default function HomeOverview(props: Props) {
  const { owned, evidence, onOpen, onChoose, onAdd } = props;
  const discovery = useDiscovery();
  const options = tonightOptions(owned, evidence);
  const pick = options.length ? options[discovery.pick % options.length] : null;
  const undated = !pick ? missingWindow(owned) : undefined;
  const pairing = pick && wineProfile(pick).pairings?.[0];
  const spot = pick?.positions?.[0];
  const location = spot ? `${spot.unit_name} · shelf ${spot.shelf}, slot ${spot.slot}` : pick?.location;

  return <div className="home-overview">
    <Vineyard owned={owned} onOpen={onOpen} index={discovery.region} move={discovery.move}/>
    <div className="evening">
      <section className="evening-choice">
        <div className="section-title">
          <h2>{undated ? owned.length===1 && undated.quantity===1 ? 'Your first bottle' : 'From your cellar' : 'Tonight’s bottle'}</h2>
          {options.length > 1 && <button className="text-button" onClick={discovery.another}><Shuffle size={15}/>Another</button>}
        </div>
        {pick ? <button className="featured-wine" onClick={() => onOpen(pick)} aria-live="polite">
          <span className="featured-label">{pick.photo
            ? <img src={'/api/photo/' + pick.photo} alt="" />
            : <WineIcon size={42} strokeWidth={1}/>}</span>
          <span className="featured-copy">
            {pick.producer && <span>{pick.producer}</span>}
            <strong>{pick.name}</strong>
            <span>{pick.vintage ?? 'Vintage unknown'}{pick.vintage && vintageStatus(pick) === 'Vintage unconfirmed' && ' · unconfirmed'}{(pick.region || pick.country) && ' · ' + (pick.region || pick.country)}</span>
            <span className="featured-window">{status(pick)} · {pick.start}–{pick.end}{pick.windowKind === 'Estimated' && ' (est.)'}</span>
            {pairing && <span className="pairing"><Utensils size={14}/>{pairing}</span>}
            {location && <span className="featured-spot"><MapPin size={15}/>{location}</span>}
          </span>
        </button> : undated ? <>
          <button className="featured-wine" onClick={()=>onOpen(undated)}>
            <span className="featured-label">{undated.photo
              ? <img src={'/api/photo/' + undated.photo} alt=""/>
              : <WineIcon size={42} strokeWidth={1}/>}</span>
            <span className="featured-copy">
              {undated.producer && <span>{undated.producer}</span>}
              <strong>{undated.name}</strong>
              {undated.vintage && <span>{undated.vintage}</span>}
              {undated.positions?.[0] && <span className="featured-spot"><MapPin size={15}/>
                {undated.positions[0].unit_name} · shelf {undated.positions[0].shelf}, slot {undated.positions[0].slot}
              </span>}
            </span>
          </button>
          <p>Add a drinking window so Cellar knows when to suggest this wine.</p>
          <button className="text-button window-action" onClick={()=>props.onWindow(undated)}>Add drinking window <ArrowRight size={16}/></button>
        </> : <p>{!owned.length ? 'Add a bottle to start your collection.' : owned.every(w => w.protected || w.sentimental)
          ? 'Your remaining bottles are reserved. You can still browse their locations.'
          : 'No available bottles are in their recorded drinking windows today.'}</p>}
        <button className="button choose-bottle" onClick={owned.length ? onChoose : onAdd}>
          <WineIcon size={19} strokeWidth={1.5}/>{owned.length ? 'Help me choose' : 'Add wine'}
        </button>
        {!owned.length && <button className="text-button" onClick={onChoose}>Help me choose</button>}
      </section>
      <CellarSummary {...props}/>
    </div>
    {pick && options.length > 1 && <CellarNote options={options} pick={pick} visit={discovery.visit} evidence={evidence} onOpen={onOpen}/>}
  </div>;
}
