import {z} from 'zod';
import {identity,wineSchema} from './domain';
import {tastePreferencesSchema} from './taste';
import {storageLayout,unitSchema} from './storage';

const unit=unitSchema.pick({kind:true,name:true,shelves:true,slots:true,temperature:true}).strict();
const setupSchema=z.object({
  requestId:z.string().uuid(),
  revision:z.number().int().nonnegative(),
  newUnits:z.array(unit).max(2),
  wine:z.object({
    name:z.string().trim().min(1).max(160),producer:z.string().trim().max(160),
    vintage:z.number().int().min(1800).max(2200).nullable(),
    type:z.enum(['Red','White','Rosé','Sparkling','Dessert','Fortified','Unknown']),
  }).strict().nullable(),
  spot:z.object({index:z.number().int().nonnegative(),shelf:z.number().int().positive(),slot:z.number().int().positive()}).strict().nullable(),
  tastes:z.object({
    sweetness:tastePreferencesSchema.shape.sweetness.removeDefault().optional(),
    body:tastePreferencesSchema.shape.body.removeDefault().optional(),
    acidity:tastePreferencesSchema.shape.acidity.removeDefault().optional(),
  }).strict(),
  previousTastes:z.string().nullable(),
}).strict();

const stale='Your cellar changed while setup was open. Reload to see the latest collection.';

// All setup writes share one D1 transaction. A stale request fails the settings
// primary-key check before it can add layouts, replace preferences or add stock.
export async function finishSetup(db:D1Database,input:unknown){
  const parsed=setupSchema.safeParse(input);
  if(!parsed.success)throw Error('Check the details of your storage, bottle and taste choices.');
  const {requestId,revision,newUnits,wine,spot,tastes,previousTastes}=parsed.data;
  const current=await db.prepare('SELECT onboarding_id,taste_preferences FROM settings WHERE id=1').first<{onboarding_id:string|null;taste_preferences:string}>();
  if(current?.onboarding_id===requestId)return;
  const layout=await storageLayout(db);
  const existing=layout.units;
  if(current?.onboarding_id||revision!==layout.revision||(existing.length&&newUnits.length)||
    (current?.taste_preferences??null)!==previousTastes||new Set(newUnits.map(u=>u.kind)).size!==newUnits.length)
    throw Error(stale);
  const additions=newUnits.map((u,i)=>({...u,id:crypto.randomUUID(),sort_order:i,provisional:0}));
  const units=[...existing,...additions];
  const target=spot?units[spot.index]:null;
  if(spot&&(!target||!wine||spot.shelf>target.shelves||spot.slot>target.slots))throw Error('Choose a slot in your layout.');
  const preferences=previousTastes??'{}';
  const next=Object.keys(tastes).length?JSON.stringify(tastePreferencesSchema.parse({...JSON.parse(preferences),...tastes})):preferences;
  const statements=[db.prepare(`INSERT INTO settings(id,daily,monthly,onboarding_id,taste_preferences)
    SELECT CASE WHEN NOT EXISTS(SELECT 1 FROM wines)
      AND NOT EXISTS(SELECT 1 FROM settings WHERE onboarding_id IS NOT NULL)
      AND (SELECT taste_preferences FROM settings WHERE id=1) IS ?
      AND (SELECT COALESCE(MAX(rowid),0) FROM storage_unit_edits)=?
      AND (SELECT COUNT(*) FROM storage_units)=? THEN 1 ELSE -1 END,0,0,?,?
    ON CONFLICT(id) DO UPDATE SET onboarding_id=excluded.onboarding_id,taste_preferences=excluded.taste_preferences`)
    .bind(previousTastes,revision,existing.length,requestId,next)];
  for(const u of additions){
    const order=additions.slice(0,u.sort_order).map(v=>v.id);
    statements.push(db.prepare('INSERT INTO storage_units(id,name,kind,shelves,slots,temperature,provisional,sort_order) VALUES(?,?,?,?,?,?,0,?)')
      .bind(u.id,u.name,u.kind,u.shelves,u.slots,u.temperature,u.sort_order),
      db.prepare('INSERT INTO storage_unit_edits(id,unit_id,before_data,after_data,before_order,after_order) VALUES(?,?,NULL,?,?,?)')
        .bind(crypto.randomUUID(),u.id,JSON.stringify(u),JSON.stringify(order),JSON.stringify([...order,u.id])));
  }
  if(wine){
    const w=wineSchema.parse(wine),id=crypto.randomUUID();
    statements.push(db.prepare('INSERT INTO wines(id,identity,data) VALUES(?,?,?)').bind(id,identity(w),JSON.stringify(w)),
      db.prepare('INSERT INTO inventory(wine_id,quantity,version) VALUES(?,1,1)').bind(id),
      db.prepare("INSERT INTO events(id,wine_id,kind,before_qty,after_qty,version) VALUES(?,?,'purchase',0,1,1)").bind(crypto.randomUUID(),id));
    if(spot&&target)statements.push(
      db.prepare('INSERT INTO placements(unit_id,shelf,slot,wine_id) VALUES(?,?,?,?)').bind(target.id,spot.shelf,spot.slot,id),
      db.prepare('INSERT INTO storage_events(id,wine_id,description) VALUES(?,?,?)')
        .bind(crypto.randomUUID(),id,`From unassigned to ${target.name}, shelf ${spot.shelf}, slot ${spot.slot}`));
  }
  try{await db.batch(statements)}
  catch(err){
    if((await db.prepare('SELECT onboarding_id FROM settings WHERE id=1').first<{onboarding_id:string}>())?.onboarding_id===requestId)return;
    if(String(err).includes('CHECK constraint'))throw Error(stale);
    throw Error('Could not save setup. Check your connection and try again.');
  }
}
