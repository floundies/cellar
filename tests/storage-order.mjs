import {db,sql} from './core.mjs';
import {isolatedDB} from './sommelier-fixture.mjs';
import {DatabaseSync} from 'node:sqlite';import {readFileSync,writeFileSync,readdirSync} from 'node:fs';import ts from 'typescript';import assert from 'node:assert/strict';
const modules=['choice-schema','choice-history-schema','cellar-life','discovery-catalog','presentation','store','storage','backup-limits','backup','palate-comparison','taste','taste-language','recommendation-feedback','evidence','wine-profile','domain'];for(const name of modules){let out=ts.transpileModule(readFileSync('lib/'+name+'.ts','utf8'),{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText;for(const dep of modules)out=out.replaceAll(`'./${dep}'`,`'./${dep}.mjs'`);writeFileSync('work/tests/'+name+'.mjs',out);}
const {initializeStorage,storageLayout,saveUnit,deleteUnit,placeBottle}=await import('../work/tests/storage.mjs'),{backup,restore,restoreBlocker}=await import('../work/tests/backup.mjs');
const legacy=new DatabaseSync(':memory:');for(const f of readdirSync('drizzle').filter(f=>f.endsWith('.sql')&&f<'0006').sort())legacy.exec(readFileSync('drizzle/'+f,'utf8').replaceAll('--> statement-breakpoint',''));
for(const [id,name,kind] of [['r','Wine rack','rack'],['w','Wine fridge','fridge'],['f','Food fridge','fridge']])legacy.prepare('INSERT INTO storage_units(id,name,kind,shelves,slots) VALUES(?,?,?,1,3)').run(id,name,kind);legacy.exec(readFileSync('drizzle/0006_storage_order.sql','utf8').replaceAll('--> statement-breakpoint',''));assert.deepEqual(legacy.prepare('SELECT name FROM storage_units ORDER BY sort_order,kind,name,id').all().map(u=>u.name),['Food fridge','Wine fridge','Wine rack']);
await initializeStorage(db);await initializeStorage(db);let layout=await storageLayout(db);assert.deepEqual(layout.units.map(u=>u.name),['Wine fridge','Wine rack']);const foodId=await saveUnit(db,{name:'Food fridge',kind:'fridge',shelves:1,slots:3,temperature:40});layout=await storageLayout(db);assert.equal(layout.units.at(-1).id,foodId);
const wineId=sql.prepare("SELECT id FROM wines WHERE json_extract(data,'$.name')='Integrity fixture'").get().id;await placeBottle(db,{wineId,to:{unit_id:'fridge-main',shelf:4,slot:3}});
const protectedState=()=>JSON.stringify({wines:sql.prepare('SELECT * FROM wines ORDER BY id').all(),stock:sql.prepare('SELECT * FROM inventory ORDER BY wine_id').all(),placements:sql.prepare('SELECT * FROM placements ORDER BY unit_id,shelf,slot').all(),journal:sql.prepare('SELECT * FROM events ORDER BY id').all(),moves:sql.prepare('SELECT * FROM storage_events ORDER BY id').all()});const before=protectedState();const edit=u=>({...u,provisional:!!u.provisional});
await saveUnit(db,edit(layout.units.find(u=>u.id===foodId)),{position:0,revision:layout.revision});layout=await storageLayout(db);assert.equal(layout.units[0].id,foodId);await saveUnit(db,edit(layout.units[0]),{position:2,revision:layout.revision});layout=await storageLayout(db);assert.equal(layout.units.at(-1).id,foodId);assert.deepEqual(layout.units.map(u=>u.sort_order),[0,1,2]);assert.equal(protectedState(),before);
const audit=sql.prepare('SELECT * FROM storage_unit_edits ORDER BY rowid DESC LIMIT 1').get();assert.equal(audit.unit_id,foodId);assert.equal(JSON.parse(audit.before_order)[0],foodId);assert.equal(JSON.parse(audit.after_order).at(-1),foodId);assert.equal(JSON.parse(audit.after_data).temperature,40);
const stable=JSON.stringify(layout),audits=sql.prepare('SELECT COUNT(*) n FROM storage_unit_edits').get().n;await assert.rejects(saveUnit(db,edit(layout.units[0]),{position:1,revision:layout.revision-1}),/another window/);await assert.rejects(saveUnit(db,edit(layout.units[0]),{position:1}),/Reopen/);await assert.rejects(saveUnit(db,edit(layout.units[0]),{position:20,revision:layout.revision}),/available position/);await assert.rejects(saveUnit(db,edit(layout.units[0]),{position:1.5,revision:layout.revision}));assert.equal(JSON.stringify(await storageLayout(db)),stable);assert.equal(sql.prepare('SELECT COUNT(*) n FROM storage_unit_edits').get().n,audits);
// A failed resize rolls back the revision/audit and every order change.
await assert.rejects(saveUnit(db,{...edit(layout.units[0]),shelves:1,slots:1,name:'Should not commit'},{position:2,revision:layout.revision}),/Move bottles|capacity/);
assert.equal(JSON.stringify(await storageLayout(db)),stable);assert.equal(sql.prepare('SELECT COUNT(*) n FROM storage_unit_edits').get().n,audits);
// Two editors using the same revision cannot overwrite each other's ordering.
const food=edit(layout.units.find(u=>u.id===foodId));const concurrent=await Promise.allSettled([saveUnit(db,food,{position:0,revision:layout.revision}),saveUnit(db,food,{position:1,revision:layout.revision})]);assert.equal(concurrent.filter(r=>r.status==='fulfilled').length,1);assert.equal(concurrent.filter(r=>r.status==='rejected').length,1);layout=await storageLayout(db);assert.equal(layout.revision,audits+1);
const foodIndex=layout.units.findIndex(u=>u.id===foodId);await saveUnit(db,{...edit(layout.units[foodIndex]),name:'A food fridge'});layout=await storageLayout(db);assert.equal(layout.units[foodIndex].id,foodId);assert.equal(layout.units[foodIndex].temperature,40);
const extra=await saveUnit(db,{name:'A new rack',kind:'rack',shelves:1,slots:2});layout=await storageLayout(db);assert.equal(layout.units.at(-1).id,extra);assert.equal(protectedState(),before);
// The order and audit round-trip; old backups without ordering remain restorable.
const snapshot=await backup(db),fresh=isolatedDB();await restore(fresh.db,snapshot);const restored=await storageLayout(fresh.db);assert.deepEqual(restored.units,layout.units);assert.equal(restored.revision,layout.revision);assert.equal(fresh.sql.prepare('SELECT COUNT(*) n FROM storage_unit_edits').get().n,layout.revision);
const oldBackup=structuredClone(snapshot);delete oldBackup.tables.storage_unit_edits;for(const u of oldBackup.tables.storage_units)delete u.sort_order;const oldTarget=isolatedDB();await restore(oldTarget.db,oldBackup);assert.equal((await storageLayout(oldTarget.db)).units.length,layout.units.length);assert((await storageLayout(oldTarget.db)).units.every(u=>u.sort_order===0));
console.log('Passed legacy-order migration, new units append, move first/last, persistent ranks, exact audit, unchanged bottles/photos/ratings/protection/slots/journal, stale edit and invalid position rejection, atomic resize rollback, concurrent reorder protection, rename stability, complete backup round-trip and legacy backup restore.');

// A fridge-only owner can delete the starter rack. All unrelated slots survive.
const originalStock=()=>JSON.stringify({
  stock:sql.prepare('SELECT * FROM inventory ORDER BY wine_id').all(),
  wines:sql.prepare('SELECT * FROM wines ORDER BY id').all(),
  journal:sql.prepare('SELECT * FROM events ORDER BY id').all(),
});
const inventoryBefore=originalStock();
const removeRack={id:'rack-main',storageRevision:layout.revision,confirmed:true,placements:[]};
await assert.rejects(deleteUnit(db,{...removeRack,confirmed:false}),/confirm/);
await assert.rejects(deleteUnit(db,{...removeRack,storageRevision:layout.revision-1}),/changed/);
await assert.rejects(deleteUnit(db,{...removeRack,id:'missing'}),/changed/);
await deleteUnit(db,removeRack);
assert.equal(protectedState(),before);
await assert.rejects(deleteUnit(db,removeRack),/changed/);
const afterRack=await storageLayout(db);
assert.deepEqual(afterRack.units.map(u=>u.id),layout.units.filter(u=>u.id!=='rack-main').map(u=>u.id));
assert.deepEqual(afterRack.units.map(u=>u.sort_order),[0,1,2]);
const fridge={id:'fridge-main',storageRevision:afterRack.revision,confirmed:true,placements:[[4,3,wineId]]};
await assert.rejects(deleteUnit(db,{...fridge,placements:[]}),/changed/);
await assert.rejects(deleteUnit(db,{...fridge,placements:[[4,2,wineId]]}),/changed/);
assert.deepEqual(await storageLayout(db),afterRack);
assert.equal(protectedState(),before);
// A failure part way through removal rolls back the audit and placement changes.
sql.exec("CREATE TRIGGER fail_delete BEFORE DELETE ON storage_units BEGIN SELECT RAISE(ABORT,'blocked'); END");
await assert.rejects(deleteUnit(db,fridge),/blocked/);
sql.exec('DROP TRIGGER fail_delete');
assert.equal(protectedState(),before);
assert.deepEqual(await storageLayout(db),afterRack);
await deleteUnit(db,fridge);
assert.equal(originalStock(),inventoryBefore);
assert.equal(sql.prepare('SELECT COUNT(*) n FROM placements WHERE unit_id=?').get(fridge.id).n,0);
assert.match(sql.prepare('SELECT description FROM storage_events ORDER BY rowid DESC LIMIT 1').get().description,/Wine fridge.*unassigned/);
assert.equal(JSON.parse(sql.prepare('SELECT after_data FROM storage_unit_edits ORDER BY rowid DESC LIMIT 1').get().after_data).deleted,true);
const afterFridge=await storageLayout(db);
const target=isolatedDB();
await restore(target.db,await backup(db));
assert.deepEqual(await storageLayout(target.db),afterFridge);
for(const u of afterFridge.units)await deleteUnit(db,{id:u.id,confirmed:true,placements:[],storageRevision:(await storageLayout(db)).revision});
assert.equal((await storageLayout(db)).units.length,0);
await saveUnit(db,{name:'Kitchen fridge',kind:'fridge',shelves:3,slots:4,temperature:49});
assert.deepEqual((await storageLayout(db)).units.map(u=>u.kind),['fridge']);
assert.equal(originalStock(),inventoryBefore);
console.log('Passed empty and occupied deletion, stale placements, atomic rollback, audit, restore, last unit and fridge-only setup.');

// Empty storage must be explicitly removed. The audit survives the restore.
const recovery=isolatedDB();
const bareRack={name:'Temporary rack',kind:'rack',shelves:2,slots:2};
const temporary=await saveUnit(recovery.db,bareRack);
assert.match(await restoreBlocker(recovery.db),/empty rack/);
await assert.rejects(restore(recovery.db,snapshot),/empty rack/);
await deleteUnit(recovery.db,{id:temporary,confirmed:true,placements:[],storageRevision:1});
const edits=()=>recovery.sql.prepare('SELECT * FROM storage_unit_edits ORDER BY rowid').all();
const history=edits();
assert.equal(history.length,2);
assert.equal(await restoreBlocker(recovery.db),null);
await restore(recovery.db,snapshot);
assert.deepEqual(edits().slice(0,2),history);
assert.equal(edits().length,history.length+snapshot.tables.storage_unit_edits.length);
assert.deepEqual((await storageLayout(recovery.db)).units,layout.units);
assert.match(await restoreBlocker(recovery.db),/empty cellar/);

// A layout created after preflight must survive the transactional check.
const racingCellar=isolatedDB();
const racingDB={...racingCellar.db,async batch(items){
  await saveUnit(racingCellar.db,bareRack);
  return racingCellar.db.batch(items);
}};
await assert.rejects(restore(racingDB,snapshot),/empty rack/);
assert.deepEqual((await storageLayout(racingCellar.db)).units.map(u=>u.name),[bareRack.name]);
assert.equal(racingCellar.sql.prepare('SELECT count(*) AS n FROM wines').get().n,0);
console.log('Passed restore after deleting storage, retained audits and concurrent layout protection.');
