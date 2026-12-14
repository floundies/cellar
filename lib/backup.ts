import {limits,checkRows,restoreBody} from './backup-limits';
import {z} from 'zod';import {wineSchema,identity} from './domain';
export const tableColumns={life_records:['id','kind','data','revision','active','created_at','updated_at'],life_audit:['id','record_id','before_data','after_data','created_at'],palate_snapshots:['id','fingerprint','data','created_at'],choice_sessions:['id','request_data','result_data','scan_data','status','search_text','created_at'],choice_saved_wines:['session_id','pick_id','active','saved_at','updated_at'],recommendation_picks:['id','source','source_ref','wine_id','wine_data','meal','reason','created_at'],recommendation_feedback:['id','recommendation_id','verdict','tags','notes','created_at'],wine_edits:['id','wine_id','created_at','before_data','changes'],wines:['id','identity','data','photo','created_at'],inventory:['wine_id','quantity','version'],events:['id','wine_id','kind','before_qty','after_qty','version','notes','rating','created_at','undone','reminder_dismissed'],settings:['id','daily','monthly','taste_preferences'],usage:['id','created_at','reserved','input_tokens','output_tokens'],messages:['id','role','content','created_at','recommendations'],storage_units:['id','name','kind','shelves','slots','temperature','provisional','sort_order'],storage_unit_edits:['id','unit_id','before_data','after_data','before_order','after_order','created_at'],placements:['unit_id','shelf','slot','wine_id'],storage_events:['id','wine_id','description','created_at'],import_receipts:['source_id','wine_id','imported_at']} as const;
export async function backup(db: D1Database) {
  const names = Object.keys(tableColumns) as (keyof typeof tableColumns)[];
  const result = await db.batch(names.map(name => db.prepare(`SELECT * FROM ${name} LIMIT ${limits.table + 1}`)));
  const tables = Object.fromEntries(names.map((name, index) => [name, result[index].results]));
  checkRows(tables);
  const snapshot = { format:'cellar-backup', version:1, created_at:new Date().toISOString(), tables };
  restoreBody(snapshot);
  return snapshot;
}
const row=z.record(z.string(),z.union([z.string(),z.number().finite(),z.null()]));const schema=z.object({format:z.literal('cellar-backup'),version:z.literal(1),tables:z.object(Object.fromEntries(Object.keys(tableColumns).map(k=>[k,['wine_edits','storage_unit_edits','recommendation_picks','recommendation_feedback','choice_sessions','choice_saved_wines','life_records','life_audit','palate_snapshots'].includes(k)?z.array(row).max(limits.table).default([]):z.array(row).max(limits.table)])) as any)});
// Empty storage can be removed by the owner. Its audit trail stays append-only.
// Use the same conditions for Settings, the pre-upload check and the D1 transaction.
const protectedTables = [
  'wines', 'inventory', 'placements', 'events', 'storage_events', 'import_receipts',
  'wine_edits', 'recommendation_picks', 'recommendation_feedback', 'choice_sessions',
  'choice_saved_wines', 'life_records', 'life_audit', 'palate_snapshots', 'messages',
] as const satisfies readonly (keyof typeof tableColumns)[];
const hasRecords = protectedTables.map(name => `EXISTS(SELECT 1 FROM ${name})`).join(' OR ');
const hasStorage = 'EXISTS(SELECT 1 FROM storage_units)';
export const occupiedMessage = 'Restore needs an empty cellar. Use a fresh installation to keep your existing records safe.';
export async function restoreBlocker(db:D1Database): Promise<string | null> {
  const state = await db.prepare(`SELECT (${hasRecords}) AS occupied, ${hasStorage} AS storage`)
    .first<{occupied:number; storage:number}>();
  if (!state || state.occupied) return occupiedMessage;
  if (state.storage) return 'Your backup includes its own layout. In Cellar, edit and delete each empty rack or fridge first, or restore to a fresh installation.';
  return null;
}

export async function restore(db:D1Database,input:unknown){const b=schema.parse(input),t:any=b.tables;checkRows(t);for(const w of t.wines){const parsed=wineSchema.parse(JSON.parse(w.data));if(identity(parsed)!==w.identity)throw Error('Wine identity does not match backup data');}const wineIds=new Set(t.wines.map((w:any)=>w.id));for(const i of t.inventory){if(!wineIds.has(i.wine_id)||!Number.isInteger(i.quantity)||i.quantity<0||i.quantity>10000||!Number.isInteger(i.version)||i.version<0)throw Error('Invalid inventory in backup');}if(t.inventory.length!==t.wines.length)throw Error('Every backed-up wine needs one inventory record');for(const e of t.events){if(!['drink','gift','purchase','import','undo','remove'].includes(e.kind)||!wineIds.has(e.wine_id)||e.before_qty<0||e.after_qty<0||e.rating!=null&&(e.rating<0||e.rating>5))throw Error('Invalid journal in backup');}
 const {recommendationWineSchema,feedbackSchema}=await import('./recommendation-feedback');const picks=new Set(t.recommendation_picks.map((r:any)=>r.id));for(const r of t.recommendation_picks){if(!['chooser','sommelier'].includes(r.source)||r.wine_id!=null&&!wineIds.has(r.wine_id))throw Error('Invalid recommendation in backup');recommendationWineSchema.parse(JSON.parse(r.wine_data));}for(const r of t.recommendation_feedback){if(!picks.has(r.recommendation_id))throw Error('Invalid recommendation feedback in backup');feedbackSchema.parse({requestId:r.id,recommendationId:r.recommendation_id,verdict:r.verdict,tags:JSON.parse(r.tags),notes:r.notes});}
 const {historyRequestSchema,archivedResultSchema,archivedScanSchema}=await import('./choice-history-schema');const sessions=new Map(t.choice_sessions.map((s:any)=>[s.id,s]));for(const s of t.choice_sessions){if(!['pending','ready','failed'].includes(s.status))throw Error('Invalid lookup status in backup');historyRequestSchema.parse(JSON.parse(s.request_data));if(s.result_data)archivedResultSchema.parse(JSON.parse(s.result_data));if(s.status==='ready'&&!s.result_data)throw Error('Completed lookup has no result');if(s.scan_data)archivedScanSchema.parse(JSON.parse(s.scan_data));}for(const w of t.choice_saved_wines){const s:any=sessions.get(w.session_id);if(!s||![0,1].includes(w.active)||!s.result_data||!archivedResultSchema.parse(JSON.parse(s.result_data)).picks.some(p=>p.id===w.pick_id))throw Error('Invalid saved wine in backup');}
 const {lifeSchemas,snapshotSchema}=await import('./cellar-life');const lifeIds=new Set(t.life_records.map((r:any)=>r.id));for(const r of t.life_records){if(!Object.hasOwn(lifeSchemas,r.kind)||!Number.isInteger(r.revision)||r.revision<1||![0,1].includes(r.active))throw Error('Invalid private record in backup');const d=(lifeSchemas as any)[r.kind].parse(JSON.parse(r.data));if(r.kind==='memory'&&d.wineIds.some((id:string)=>!wineIds.has(id)))throw Error('Memory wine missing from backup');if(r.kind==='origin'&&!wineIds.has(d.wineId)&&!t.life_records.some((m:any)=>m.kind==='memory'&&'memory-'+m.id===d.wineId))throw Error('Map origin wine missing from backup');if(r.kind==='party'&&d.courses.some((c:any)=>c.wineId&&!wineIds.has(c.wineId)))throw Error('Planned wine missing from backup');}for(const r of t.life_audit){if(!lifeIds.has(r.record_id))throw Error('Private edit has no record');JSON.parse(r.after_data);if(r.before_data)JSON.parse(r.before_data);}for(const r of t.palate_snapshots)snapshotSchema.parse(JSON.parse(r.data));
 const order:(keyof typeof tableColumns)[]=['wines','inventory','storage_units','placements','events','storage_events','import_receipts','wine_edits','storage_unit_edits','recommendation_picks','recommendation_feedback','choice_sessions','choice_saved_wines','life_records','life_audit','palate_snapshots','settings','usage','messages'];
 const blocked = await restoreBlocker(db);
 if (blocked) throw Error(blocked);
 // settings.id must be 1. If another tab added records or a layout, abort the whole batch.
 const statements:D1PreparedStatement[]=[db.prepare(`
   INSERT INTO settings(id,daily,monthly)
   SELECT CASE WHEN (${hasRecords}) OR ${hasStorage} THEN -1 ELSE 1 END,0,0
   ON CONFLICT(id) DO UPDATE SET daily=0,monthly=0
 `)];
 for(const name of order){const columns=tableColumns[name];for(const r of t[name]){if(name==='settings'){if(r.taste_preferences!=null){const {tastePreferencesSchema}=await import('./taste');tastePreferencesSchema.parse(JSON.parse(String(r.taste_preferences)));statements.push(db.prepare('UPDATE settings SET taste_preferences=? WHERE id=1').bind(String(r.taste_preferences)));}continue;}if(name==='usage'||name==='storage_unit_edits'){statements.push(db.prepare(`INSERT INTO ${name}(${columns.join(',')}) VALUES(${columns.map(()=>'?').join(',')}) ON CONFLICT(id) DO NOTHING`).bind(...columns.map(c=>r[c]??null)));continue;}statements.push(db.prepare(`INSERT INTO ${name}(${columns.join(',')}) VALUES(${columns.map(()=>'?').join(',')})`).bind(...columns.map(c=>(name==='choice_sessions'&&c==='status'&&r[c]==='pending'?'failed':r[c])??(name==='messages'&&c==='recommendations'?'[]':name==='storage_units'&&c==='sort_order'?0:null))));}}
 try {
   await db.batch(statements);
 } catch (error) {
   const reason = await restoreBlocker(db);
   if (reason) throw Error(reason);
   throw error;
 }
 return {ok:true,wines:t.wines.length};
}
