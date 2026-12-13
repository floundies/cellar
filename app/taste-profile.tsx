import {useState} from 'react';
import TasteSetup from './taste-setup';
import PalateInsights from './palate-insights';
import type {Wine} from '../lib/domain';
export default function TasteProfile({profile,wines,onResearch,onSave,onOpenWine,busy}:{onResearch:(id:string)=>Promise<{count:number}>;profile:any;wines:Wine[];onSave:(p:any)=>Promise<any>;onOpenWine:(id:string)=>void;busy:boolean;}){
 const [editing,setEditing]=useState(false);
 const configured=Object.values(profile.preferences).some(v=>v!==''&&v!=='unknown'&&v!=='any');
 return <section className="taste-profile taste-profile--dashboard"><PalateInsights onResearch={onResearch} profile={profile} wines={wines} configured={configured} busy={busy} onAdjust={()=>setEditing(true)} onOpenWine={onOpenWine}/>
 {editing&&<TasteSetup preferences={profile.preferences} onSave={onSave} onClose={()=>setEditing(false)}/>}</section>;
}
