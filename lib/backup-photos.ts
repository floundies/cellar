// Only known photo-reference fields are collected; menus, location data and notes stay private records.
export function visitBackupPhotos(backup:any,visit:(key:string)=>string){
 const tables=backup.tables;
 for(const row of tables.life_records??[]){if(row.kind==='memory'){const d=JSON.parse(row.data);d.photos=(d.photos??[]).map(visit);row.data=JSON.stringify(d);}}
 for(const row of tables.life_audit??[]){for(const key of ['before_data','after_data'])if(row[key]){const d=JSON.parse(row[key]);if(d.data?.photos){d.data.photos=d.data.photos.map(visit);row[key]=JSON.stringify(d);}}}
 for(const row of tables.wines??[]){if(row.photo)row.photo=visit(row.photo);const data=JSON.parse(row.data);for(const [name,key] of Object.entries(data.sourceMetadata?.storedImages??{}))if(typeof key==='string')data.sourceMetadata.storedImages[name]=visit(key);row.data=JSON.stringify(data);}
 for(const row of tables.recommendation_picks??[]){const data=JSON.parse(row.wine_data);if(data.photo)data.photo=visit(data.photo);row.wine_data=JSON.stringify(data);}
 for(const row of tables.choice_sessions??[]){if(row.scan_data){const scan=JSON.parse(row.scan_data);scan.photos=scan.photos.map(visit);row.scan_data=JSON.stringify(scan);}if(row.result_data){const result=JSON.parse(row.result_data);for(const p of result.picks??[])if(p.photo)p.photo=visit(p.photo);row.result_data=JSON.stringify(result);}}
}
export function backupPhotoKeys(backup:any){const keys=new Set<string>();visitBackupPhotos(structuredClone(backup),key=>{if(!/^[a-zA-Z0-9-]+$/.test(key))throw Error('Unexpected photo key');keys.add(key);return key;});return [...keys];}
export function remapBackupPhotos(backup:any,keys:Record<string,string>){visitBackupPhotos(backup,key=>{if(!keys[key])throw Error('Backup is missing a photograph');return keys[key];});}
