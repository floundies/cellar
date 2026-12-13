import { MapPin, ShieldCheck, Wine as WineIcon } from 'lucide-react';
import { type Wine, status } from '../lib/domain';
import { vintageStatus } from '../lib/evidence';
import { highestRating, primaryPrice, formatRange } from '../lib/presentation';

export default function BottleRow({ wine, sort, onOpen }: {
  wine: Wine;
  sort: string;
  onOpen: (wine: Wine) => void;
}) {
  const w = wine;
  const price = sort === 'value' ? primaryPrice(w) : null;
  const rating = sort === 'rating' ? highestRating(w) : null;
  const reserved = w.protected || w.sentimental;

  return <button className="bottle-row" onClick={() => onOpen(w)}>
    <span className="row-label">{w.photo
      ? <img loading="lazy" src={'/api/photo/' + w.photo} alt=""/>
      : <WineIcon size={26} strokeWidth={1.2}/>}</span>
    <span className="row-info">
      {w.producer && <span>{w.producer}</span>}
      <strong>{w.name}</strong>
      <span>{w.vintage ?? 'Vintage unknown'}{w.vintage && vintageStatus(w) === 'Vintage unconfirmed' && ' · unconfirmed'}{(w.region || w.country) && ' · ' + (w.region || w.country)}</span>
      {w.positions?.length ? w.positions.map(p =>
        <span key={[p.unit_id,p.shelf,p.slot].join('/')} className="row-spot"><MapPin size={14}/>{p.unit_name} · shelf {p.shelf}, slot {p.slot}</span>
      ) : w.location && <span className="row-spot"><MapPin size={14}/>{w.location}</span>}
      {sort === 'value' && <span>{price ? formatRange(price) + ' · ' + price.label : 'Price not recorded'}</span>}
      {sort === 'personalRating' && <span>{w.personalRating == null ? 'Not yet rated' : 'Your rating ' + w.personalRating + '/5'}</span>}
      {sort === 'rating' && <span>{rating ? rating.value + ' · ' + rating.source + (rating.unverified ? ' · Unverified' : '') : 'No published rating'}</span>}
    </span>
    <span className="row-state">
      <span>{w.quantity} bottle{w.quantity !== 1 && 's'}</span>
      {reserved ? <span><ShieldCheck size={14}/> Reserved</span> : <span>{status(w) === 'Unknown' ? 'Window unknown' : status(w)}</span>}
    </span>
  </button>;
}
