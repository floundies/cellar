import {applyTastingRating} from './store';
import {z} from 'zod';
export const unitSchema=z.object({id:z.string().max(100).optional(),name:z.string().trim().min(1).max(100),kind:z.enum(['rack','fridge']),shelves:z.number().int().min(1).max(30),slots:z.number().int().min(1).max(30),temperature:z.number().min(30).max(85).nullable().default(null),provisional:z.boolean().default(false)});
export const spotSchema=z.object({unit_id:z.string().min(1).max(100),shelf:z.number().int().min(1).max(30),slot:z.number().int().min(1).max(30)}).strict();
type StorageUnit={id:string;name:string;kind:'rack'|'fridge';shelves:number;slots:number;temperature:number|null;provisional:number;sort_order:number};
const orderSchema=z.object({position:z.number().int().min(0).max(10000).optional(),revision:z.number().int().min(0).optional()}).strict();
export async function storageLayout(db:D1Database){
 const result=await db.batch([db.prepare('SELECT * FROM storage_units ORDER BY sort_order,kind,name,id'),db.prepare('SELECT COALESCE(MAX(rowid),0) AS revision FROM storage_unit_edits')]);
 return {units:result[0].results as unknown as StorageUnit[],revision:Number((result[1].results[0] as any)?.revision??0)};
}
export async function initializeStorage(db:D1Database){if(await db.prepare('SELECT id FROM storage_units LIMIT 1').first())return;await db.batch([db.prepare("INSERT INTO storage_units(id,name,kind,shelves,slots,temperature,provisional,sort_order) VALUES('rack-main','Wine rack','rack',4,4,NULL,1,1) ON CONFLICT(id) DO NOTHING"),db.prepare("INSERT INTO storage_units(id,name,kind,shelves,slots,temperature,provisional,sort_order) VALUES('fridge-main','Wine fridge','fridge',4,4,NULL,1,0) ON CONFLICT(id) DO NOTHING")]);}
export async function saveUnit(db:D1Database,input:unknown,order:unknown={}){
 const u=unitSchema.parse(input),options=orderSchema.parse(order),current=await storageLayout(db);
 if(options.position!==undefined&&options.revision===undefined)throw Error('Reopen the storage editor before changing the order.');
 if(options.revision!==undefined&&options.revision!==current.revision)throw Error('Storage changed in another window. Close and reopen this editor before saving.');
 const id=u.id??crypto.randomUUID(),before=current.units.find(v=>v.id===id),others=current.units.filter(v=>v.id!==id);
 const position=options.position??(before?current.units.findIndex(v=>v.id===id):others.length);
 if(position>others.length)throw Error('Choose an available position in your cellar.');
 const orderedIds=others.map(v=>v.id);orderedIds.splice(position,0,id);
 const after={...u,id,provisional:u.provisional?1:0,sort_order:position};
 // The append-only audit also supplies a revision guard. Every following write
 // depends on that insert; a stale edit changes nothing. D1 batches are atomic.
 const statements=[db.prepare('INSERT INTO storage_unit_edits(id,unit_id,before_data,after_data,before_order,after_order) SELECT ?,?,?,?,?,? WHERE (SELECT COALESCE(MAX(rowid),0) FROM storage_unit_edits)=?').bind(crypto.randomUUID(),id,before?JSON.stringify(before):null,JSON.stringify(after),JSON.stringify(current.units.map(v=>v.id)),JSON.stringify(orderedIds),current.revision),
 db.prepare('INSERT INTO storage_units(id,name,kind,shelves,slots,temperature,provisional,sort_order) SELECT ?,?,?,?,?,?,?,? WHERE changes()=1 ON CONFLICT(id) DO UPDATE SET name=excluded.name,kind=excluded.kind,shelves=excluded.shelves,slots=excluded.slots,temperature=excluded.temperature,provisional=excluded.provisional,sort_order=excluded.sort_order').bind(id,u.name,u.kind,u.shelves,u.slots,u.temperature,u.provisional?1:0,position),
 ...orderedIds.map((unitId,index)=>db.prepare('UPDATE storage_units SET sort_order=? WHERE id=? AND changes()=1').bind(index,unitId))];
 const result=await db.batch(statements);
 if(!result[0].meta.changes)throw Error('Storage changed in another window. Close and reopen this editor before saving.');
 return id;
}
export async function placeBottle(db:D1Database,a:any){if(typeof a.wineId!=='string')throw Error('Wine required');const from=a.from?spotSchema.parse(a.from):null,to=a.to?spotSchema.parse(a.to):null;if(!from&&!to)throw Error('Choose a destination');if(from&&to&&JSON.stringify(from)===JSON.stringify(to))return;
 const statements:D1PreparedStatement[]=[];if(from){const row=await db.prepare('SELECT wine_id FROM placements WHERE unit_id=? AND shelf=? AND slot=?').bind(from.unit_id,from.shelf,from.slot).first<any>();if(row?.wine_id!==a.wineId)throw Error('Bottle moved already; refresh and try again');statements.push(db.prepare('DELETE FROM placements WHERE unit_id=? AND shelf=? AND slot=? AND wine_id=?').bind(from.unit_id,from.shelf,from.slot,a.wineId));}
 if(to){if(from)statements.push(db.prepare('INSERT INTO placements(unit_id,shelf,slot,wine_id) SELECT ?,?,?,? WHERE changes()=1').bind(to.unit_id,to.shelf,to.slot,a.wineId));else statements.push(db.prepare('INSERT INTO placements(unit_id,shelf,slot,wine_id) VALUES(?,?,?,?)').bind(to.unit_id,to.shelf,to.slot,a.wineId));}
 const description=(from?`From ${from.unit_id}, shelf ${from.shelf}, slot ${from.slot}`:'From unassigned')+(to?` to ${to.unit_id}, shelf ${to.shelf}, slot ${to.slot}`:' to unassigned');statements.push(db.prepare('INSERT INTO storage_events(id,wine_id,description) SELECT ?,?,? WHERE changes()=1').bind(crypto.randomUUID(),a.wineId,description));const result=await db.batch(statements);if(!result[0].meta.changes)throw Error('Bottle moved already; refresh and try again');}
export async function rateEvent(db: D1Database, input: unknown) {
  const { id, rating, notes } = z.object({
    id: z.string().min(1),
    rating: z.number().min(0).max(5),
    notes: z.string().max(2000).default(''),
  }).parse(input);
  const [event] = await db.batch([
    db.prepare(`UPDATE events SET rating=?, notes=?, reminder_dismissed=1
      WHERE id=? AND kind='drink' AND undone=0`).bind(rating, notes, id),
    applyTastingRating(db, id),
  ]);
  if (!event.meta.changes) throw Error('Only a consumed bottle can be rated here');
}
