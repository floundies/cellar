import {limits, checkArchive, checkRows, restoreBody} from '../lib/backup-limits';
import {backupPhotoKeys,remapBackupPhotos} from '../lib/backup-photos';
import {useState} from 'react';import {zipSync,unzipSync,strToU8,strFromU8} from 'fflate';import {Download,Upload} from 'lucide-react';
export default function BackupControls({empty,onRestored,onError}:{empty:boolean;onRestored:()=>void;onError:(s:string)=>void}){const [working,setWorking]=useState(false),[preview,setPreview]=useState<any>(null),[files,setFiles]=useState<Record<string,Uint8Array>|null>(null),[stage,setStage]=useState('');
 async function download() {
   setWorking(true);
   try {
     setStage('Preparing records…');
     const response = await fetch('/api/backup');
     const backup: any = await response.json();
     if (!response.ok) throw Error(backup.error);
     const keys = backupPhotoKeys(backup);
     const records = strToU8(JSON.stringify(backup));
     const entries: Record<string, Uint8Array> = { 'cellar-backup.json': records };
     let size = records.length;
     checkArchive(size, keys.length + 1);
     for (const [index, key] of keys.entries()) {
       setStage(`Backing up photograph ${index + 1} of ${keys.length}…`);
       const photo = await fetch('/api/photo/' + key);
       if (!photo.ok) throw Error('Could not download a photograph. No incomplete backup was saved.');
       const bytes = new Uint8Array(await photo.arrayBuffer());
       if (bytes.length > limits.photo) throw Error('A photograph exceeds the 6 MB restore limit.');
       size += bytes.length;
       checkArchive(size, keys.length + 1);
       entries['photos/' + key] = bytes;
     }
     const archive = zipSync(entries, { level: 1 });
     checkArchive(archive.length, keys.length + 1);
     const url = URL.createObjectURL(new Blob([new Uint8Array(archive)], {type:'application/zip'}));
     const link = document.createElement('a');
     link.href = url;
     link.download = 'cellar-backup-' + new Date().toISOString().slice(0,10) + '.zip';
     link.click();
     URL.revokeObjectURL(url);
     setStage('Complete backup downloaded.');
   } catch (e) {
     onError((e as Error).message);
     setStage('');
   } finally { setWorking(false); }
 }

 async function read(file: File) {
   setPreview(null);
   setFiles(null);
   setWorking(true);
   try {
     checkArchive(file.size, 1);
     let expanded = 0, fileCount = 0;
     const entries = unzipSync(new Uint8Array(await file.arrayBuffer()), {filter: entry => {
       expanded += entry.originalSize;
       checkArchive(expanded, ++fileCount);
       if (entry.name.startsWith('photos/') && entry.originalSize > limits.photo)
         throw Error('A photograph exceeds the 6 MB restore limit.');
       return entry.originalSize <= limits.request;
     }});
     checkArchive(Object.values(entries).reduce((n,b) => n + b.length, 0), fileCount);
     if (!entries['cellar-backup.json']) throw Error('Not a Cellar backup archive');
     const backup = JSON.parse(strFromU8(entries['cellar-backup.json']));
     if (backup.format !== 'cellar-backup' || backup.version !== 1 || !backup.tables?.wines)
       throw Error('Unsupported Cellar backup');
     checkRows(backup.tables);
     restoreBody(backup);
     for (const key of backupPhotoKeys(backup)) {
       const photo = entries['photos/' + key];
       if (!photo || photo.length > limits.photo) throw Error('A required photograph is missing or too large.');
     }
     setFiles(entries);
     setPreview(backup);
   } catch (e) { onError((e as Error).message); }
   finally { setWorking(false); }
 }

 async function restore() {
   if (!preview || !files) return;
   setWorking(true);
   try {
     const backup = structuredClone(preview);
     const keys: Record<string,string> = {};
     for (const key of backupPhotoKeys(backup)) {
       const bytes = files['photos/' + key];
       const response = await fetch('/api/assets', {
         method:'POST', headers:{'Content-Type':bytes[0]===137?'image/png':'image/jpeg'},
         body: new Blob([new Uint8Array(bytes)])
       });
       if (!response.ok) throw Error('Photo restore failed. ' + await response.text());
       keys[key] = ((await response.json()) as any).key;
     }
     remapBackupPhotos(backup, keys);
     const response = await fetch('/api/backup', {
       method:'POST', headers:{'Content-Type':'application/json'}, body:restoreBody(backup)
     });
     const result: any = await response.json();
     if (!response.ok) throw Error(result.error);
     setPreview(null);
     setFiles(null);
     setStage('Backup restored. AI limits are off until you re-enable them.');
     onRestored();
   } catch (e) { onError((e as Error).message); }
   finally { setWorking(false); }
 }
 return <div className="backup-controls"><div className="actions"><button className="outline" disabled={working} onClick={download}><Download size={17}/> Complete backup ZIP</button><label className={'outline '+(!empty?'disabled':'')}><Upload size={17}/> Restore backup<input disabled={!empty||working} type="file" accept=".zip" onChange={e=>e.target.files?.[0]&&read(e.target.files[0])}/></label></div><p className="subtle">Includes all records, history, research, storage layouts, original photos and labels. Secrets are excluded. Restore is available only in an empty cellar. AI spending stays disabled after restoration.</p>{stage&&<p role="status">{stage}</p>}{preview&&<div className="notice"><p>Restore {preview.tables.wines.length} wines and their complete history from {preview.created_at?.slice(0,10)}? Existing inventory cannot be overwritten.</p><button className="button" disabled={working} onClick={restore}>{working?'Restoring…':'Confirm restoration'}</button><button className="text-button" disabled={working} onClick={()=>{setPreview(null);setFiles(null)}}>Cancel</button></div>}</div>;
}
