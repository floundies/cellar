import {DatabaseSync} from 'node:sqlite';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import ts from 'typescript';
export const modules=['domain','evidence','store','storage','presentation','wine-profile','taste-language','recommendation-feedback','chat-context','palate-comparison','palate-research','taste','recognition','budget','wine-research','sommelier-context','sommelier','choice-schema','choice-copy','explore-wines'];
mkdirSync('work/sommelier-tests',{recursive:true});
for(const name of modules){let out=ts.transpileModule(readFileSync('lib/'+name+'.ts','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText;for(const dep of modules)out=out.replaceAll(`'./${dep}'`,`'./${dep}.mjs'`);writeFileSync('work/sommelier-tests/'+name+'.mjs',out);}
export function isolatedDB(){const sql=new DatabaseSync(':memory:');sql.exec('PRAGMA foreign_keys=ON');for(const f of ['0000_cellar.sql','0001_imports.sql','0002_storage_journal.sql','0003_conversation_cards.sql','0004_taste_preferences.sql','0005_wine_edits.sql','0006_storage_order.sql','0007_recommendation_feedback.sql','0008_choice_history.sql','0009_cellar_life.sql'])sql.exec(readFileSync('drizzle/'+f,'utf8').replaceAll('--> statement-breakpoint',''));const db={prepare(query){let values=[];const api={bind(...v){values=v;return api},async all(){return {results:sql.prepare(query).all(...values)}},async first(){return sql.prepare(query).get(...values)??null},async run(){const r=sql.prepare(query).run(...values);return {meta:{changes:Number(r.changes)}}},_run(){if(/^SELECT\b/i.test(query))return {results:sql.prepare(query).all(...values),meta:{changes:0}};const r=sql.prepare(query).run(...values);return {meta:{changes:Number(r.changes)},results:[]}}};return api},async batch(items){sql.exec('BEGIN');try{const out=items.map(s=>s._run());sql.exec('COMMIT');return out}catch(e){sql.exec('ROLLBACK');throw e}}};return {db,sql};}
const {identity}=await import('../work/sommelier-tests/domain.mjs');
export async function seed(sql,wines,events=[]){
 for(const w of wines){sql.prepare('INSERT INTO wines(id,identity,data,photo) VALUES(?,?,?,?)').run(w.id,identity(w),JSON.stringify(w),w.photo??null);sql.prepare('INSERT INTO inventory(wine_id,quantity,version) VALUES(?,?,?)').run(w.id,w.quantity,w.version??0);}
 const units=new Map();
 for(const w of wines)for(const p of w.positions??[]){const u=units.get(p.unit_id)??{name:p.unit_name,shelves:0,slots:0};u.shelves=Math.max(u.shelves,p.shelf);u.slots=Math.max(u.slots,p.slot);units.set(p.unit_id,u);}
 for(const [id,u] of units)sql.prepare('INSERT INTO storage_units(id,name,kind,shelves,slots) VALUES(?,?,?,?,?)').run(id,u.name,/fridge/i.test(u.name)?'fridge':'rack',u.shelves,u.slots);
 for(const w of wines)for(const p of w.positions??[])sql.prepare('INSERT INTO placements(wine_id,unit_id,shelf,slot) VALUES(?,?,?,?)').run(w.id,p.unit_id,p.shelf,p.slot);
 for(const e of events)sql.prepare('INSERT INTO events(id,wine_id,kind,before_qty,after_qty,version,rating,notes) VALUES(?,?,?,?,?,?,?,?)').run(e.id??crypto.randomUUID(),e.wine_id,e.kind??'drink',1,0,1,e.rating,e.notes??'');
}
