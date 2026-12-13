import { wineSchema, identity, adjustment, type Wine } from './domain';
export async function inventory(db:D1Database):Promise<Wine[]> {const {results}=await db.prepare('SELECT w.*, i.quantity, i.version FROM wines w JOIN inventory i ON i.wine_id=w.id ORDER BY w.created_at DESC').all<any>();const {results:positions}=await db.prepare('SELECT p.*,u.name AS unit_name FROM placements p JOIN storage_units u ON p.unit_id=u.id').all<any>();return results.map(r=>({...JSON.parse(r.data),id:r.id,photo:r.photo,quantity:r.quantity,version:r.version,positions:positions.filter(p=>p.wine_id===r.id)}));}
export async function importWines(db:D1Database, input:unknown) {
 if(!Array.isArray(input)||!input.length||input.length>100)throw Error('Import between 1 and 100 wines');
 const rows=input.map(w=>wineSchema.parse(w));const seen=new Set<string>();
 for(const w of rows){const key=identity(w);if(seen.has(key))throw Error('Duplicate wines in this import. Combine their quantities first.');seen.add(key);}
 const statements=rows.flatMap(w=>{const id=crypto.randomUUID(),key=identity(w);return [
 db.prepare('INSERT INTO wines (id,identity,data) VALUES (?,?,?) ON CONFLICT(identity) DO NOTHING').bind(id,key,JSON.stringify(w)),
 db.prepare('INSERT INTO inventory (wine_id,quantity) SELECT id,0 FROM wines WHERE identity=? ON CONFLICT(wine_id) DO NOTHING').bind(key),
 db.prepare("INSERT INTO events(id,wine_id,kind,before_qty,after_qty,version) SELECT ?,w.id,'purchase',i.quantity,i.quantity+?,i.version+1 FROM wines w JOIN inventory i ON w.id=i.wine_id WHERE w.identity=?").bind(crypto.randomUUID(),w.quantity,key),
 db.prepare('UPDATE inventory SET quantity=quantity+?,version=version+1 WHERE wine_id=(SELECT id FROM wines WHERE identity=?)').bind(w.quantity,key)];});
 await db.batch(statements);
}
// Run immediately after the guarded event or inventory write in the same batch.
// Re-rating a tasting must keep the original pre-tasting score for undo.
export function applyTastingRating(db: D1Database, eventId: string) {
  return db.prepare(`
    UPDATE wines SET data=json_set(data,
      '$.ratingUndo', json_object('event', ?, 'previous',
        CASE WHEN json_extract(data,'$.ratingUndo.event')=?
          THEN json_extract(data,'$.ratingUndo.previous')
          ELSE json_extract(data,'$.personalRating') END),
      '$.personalRating', (SELECT rating FROM events WHERE id=?),
      '$.editRevision', COALESCE(json_extract(data,'$.editRevision'),0)+1)
    WHERE changes()=1 AND id=(
      SELECT wine_id FROM events WHERE id=? AND kind='drink' AND undone=0 AND rating IS NOT NULL
    )`).bind(eventId, eventId, eventId, eventId);
}

export async function change(db:D1Database, a:any) {
 const w=(await inventory(db)).find(w=>w.id===a.id);if(!w)throw Error('Wine not found');
 if(w.version!==a.version)throw Error('Inventory changed. Refresh and try again.');const next=adjustment(w,a.kind,a.amount,a.override===true);
 const rating=a.rating==null?null:Number(a.rating);if(rating!=null&&(!Number.isFinite(rating)||rating<0||rating>5))throw Error('Rating must be 0–5');
 const eventId = crypto.randomUUID();
 const notes=String(a.notes??'').slice(0,2000);
 const r=await db.batch([
 db.prepare('INSERT INTO events(id,wine_id,kind,before_qty,after_qty,version,notes,rating) SELECT ?,wine_id,?,quantity,?,version+1,?,? FROM inventory WHERE wine_id=? AND version=?').bind(eventId,a.kind,next,notes,rating,w.id,w.version),
 db.prepare('DELETE FROM placements WHERE wine_id=? AND rowid IN (SELECT rowid FROM placements WHERE wine_id=? ORDER BY unit_id,shelf DESC,slot DESC LIMIT MAX(0,(SELECT COUNT(*) FROM placements WHERE wine_id=?)-?)) AND EXISTS(SELECT 1 FROM inventory WHERE wine_id=? AND version=?)').bind(w.id,w.id,w.id,next,w.id,w.version),
 db.prepare('UPDATE inventory SET quantity=?,version=version+1 WHERE wine_id=? AND version=?').bind(next,w.id,w.version),
 applyTastingRating(db, eventId)]);
 if(!r[2].meta.changes)throw Error('Inventory changed. Refresh and try again.');
}
export async function undo(db:D1Database,id:string) {
 const e=await db.prepare('SELECT * FROM events WHERE id=? AND undone=0').bind(id).first<any>();if(!e)throw Error('This change cannot be undone');
 const r=await db.batch([
 db.prepare("INSERT INTO events(id,wine_id,kind,before_qty,after_qty,version,notes) SELECT ?,wine_id,'undo',quantity,?,version+1,? FROM inventory WHERE wine_id=? AND version=? AND quantity=?").bind(crypto.randomUUID(),e.before_qty,`Undo ${e.id}`,e.wine_id,e.version,e.after_qty),
 db.prepare('UPDATE events SET undone=1 WHERE id=? AND EXISTS(SELECT 1 FROM inventory WHERE wine_id=? AND version=? AND quantity=?)').bind(id,e.wine_id,e.version,e.after_qty),
 db.prepare('DELETE FROM placements WHERE wine_id=? AND rowid IN (SELECT rowid FROM placements WHERE wine_id=? ORDER BY unit_id,shelf DESC,slot DESC LIMIT MAX(0,(SELECT COUNT(*) FROM placements WHERE wine_id=?)-?)) AND EXISTS(SELECT 1 FROM inventory WHERE wine_id=? AND version=? AND quantity=?)').bind(e.wine_id,e.wine_id,e.wine_id,e.before_qty,e.wine_id,e.version,e.after_qty),
 db.prepare('UPDATE inventory SET quantity=?,version=version+1 WHERE wine_id=? AND version=? AND quantity=?').bind(e.before_qty,e.wine_id,e.version,e.after_qty),
 // A later manual correction or a different rating owns the summary now.
 db.prepare(`UPDATE wines SET data=json_remove(json_set(data,
    '$.personalRating', json_extract(data,'$.ratingUndo.previous'),
    '$.ratingRestored', 1,
    '$.editRevision', COALESCE(json_extract(data,'$.editRevision'),0)+1
  ), '$.ratingUndo')
  WHERE changes()=1 AND id=? AND json_extract(data,'$.ratingUndo.event')=?`).bind(e.wine_id,id)]);

 if(!r[3].meta.changes)throw Error('Undo newer changes to this wine first');
}

export async function importPackage(db:D1Database,input:unknown){
 if(!Array.isArray(input)||!input.length||input.length>100)throw Error('Import 1–100 wines');
 const rows=input.map(w=>wineSchema.parse(w));const seen=new Set<string>();
 const statements:D1PreparedStatement[]=[];
 for(const w of rows){if(!w.sourceId||!w.sourceMetadata)throw Error('Package source metadata required');if(seen.has(w.sourceId))throw Error('Duplicate package source ID');seen.add(w.sourceId);
 const id=crypto.randomUUID(),key=identity(w),src=w.sourceId;
 statements.push(
 db.prepare('INSERT INTO wines(id,identity,data) SELECT ?,?,? WHERE NOT EXISTS(SELECT 1 FROM import_receipts WHERE source_id=?) ON CONFLICT(identity) DO NOTHING').bind(id,key,JSON.stringify(w),src),
 db.prepare('UPDATE wines SET photo=? WHERE identity=? AND photo IS NULL').bind(String((w.sourceMetadata as any).storedImages?.label??''),key),
 db.prepare('INSERT INTO inventory(wine_id,quantity) SELECT id,0 FROM wines WHERE identity=? ON CONFLICT(wine_id) DO NOTHING').bind(key),
 db.prepare("INSERT INTO events(id,wine_id,kind,before_qty,after_qty,version,notes) SELECT ?,w.id,'import',i.quantity,i.quantity+?,i.version+1,'Confirmed package import' FROM wines w JOIN inventory i ON w.id=i.wine_id WHERE w.identity=? AND NOT EXISTS(SELECT 1 FROM import_receipts WHERE source_id=?)").bind(crypto.randomUUID(),w.quantity,key,src),
 db.prepare('UPDATE inventory SET quantity=quantity+?,version=version+1 WHERE wine_id=(SELECT id FROM wines WHERE identity=?) AND NOT EXISTS(SELECT 1 FROM import_receipts WHERE source_id=?)').bind(w.quantity,key,src),
 db.prepare('INSERT INTO import_receipts(source_id,wine_id) SELECT ?,id FROM wines WHERE identity=? ON CONFLICT(source_id) DO NOTHING').bind(src,key));
 }
 await db.batch(statements);
}
