import {restoreBlocker,occupiedMessage} from '../../../lib/backup';
// Private handlers. Authentication and same-origin checks run in worker/index.ts before dispatch.
import {finishSetup} from '../../../lib/onboarding';
import {researchPalate} from '../../../lib/palate-research';
import {lifeRecords,saveLifeRecord,capturePalate,snapshotSchema} from '../../../lib/cellar-life';
import {suggestDinner,planEvening} from '../../../lib/dinner-planner';
import {researchChoice,chooseAndRemember,choiceHistory,choiceSession,saveChoiceWine,labelChoicePlace,nearbyPlaces} from '../../../lib/choice-history';
import {readText} from '../../../lib/http';
import { env } from 'cloudflare:workers';
import {wineSchema, identity, csv, duplicateCandidates } from '../../../lib/domain';
import { inventory,importWines,importPackage,change,undo } from '../../../lib/store';
import {initializeStorage,saveUnit,deleteUnit,placeBottle,rateEvent,storageLayout} from '../../../lib/storage';
import { recognize,researchWine } from '../../../lib/recognition';
import {tasteProfile,tastePreferencesSchema} from '../../../lib/taste';
import {ownedMatches,openScannedBottle} from '../../../lib/scan-match';
import {assessPurchase} from '../../../lib/buying';
import {identifyForDrink} from '../../../lib/recognition';
import {recommendationHistory,saveRecommendationFeedback,pastSommelierPicks} from '../../../lib/recommendation-feedback';
import {editWine} from '../../../lib/edit-wine';
import { sommelier } from '../../../lib/sommelier';
import {readChoices,previewChoicePurchase,purchaseChoice} from '../../../lib/choose-wine';
export const dynamic='force-dynamic';
const json=(v:any,status=200)=>Response.json(v,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
export async function GET(req:Request){try{const wines=await inventory(env.DB);const events=(await env.DB.prepare('SELECT * FROM events ORDER BY created_at DESC,rowid DESC LIMIT 1000').all()).results;
 const settings=await env.DB.prepare('SELECT * FROM settings WHERE id=1').first()??{daily:0,monthly:0};const messages=(await env.DB.prepare('SELECT * FROM (SELECT *,rowid AS message_order FROM messages ORDER BY rowid DESC LIMIT 200) ORDER BY message_order').all()).results;
 const usage=(await env.DB.prepare("SELECT COALESCE(SUM(reserved),0) AS month,COALESCE(SUM(CASE WHEN substr(created_at,1,10)=? THEN reserved ELSE 0 END),0) AS day FROM usage WHERE substr(created_at,1,7)=?").bind(new Date().toISOString().slice(0,10),new Date().toISOString().slice(0,7)).first());
 if(new URL(req.url).searchParams.get('format')==='csv')return new Response(csv(wines),{headers:{'Content-Type':'text/csv','Content-Disposition':'attachment; filename="cellar.csv"','Cache-Control':'private,no-store'}});
 const {units,revision:storageRevision}=await storageLayout(env.DB);const placements=(await env.DB.prepare('SELECT p.*,u.name AS unit_name FROM placements p JOIN storage_units u ON p.unit_id=u.id ORDER BY p.unit_id,p.shelf,p.slot').all()).results;const storageEvents=(await env.DB.prepare('SELECT * FROM storage_events ORDER BY rowid DESC LIMIT 100').all()).results;
 const tasteEvents=(await env.DB.prepare("SELECT * FROM events WHERE kind='drink' ORDER BY rowid DESC LIMIT 1000").all()).results;
 const recommendations=await recommendationHistory(env.DB);const restoreReason=wines.length?occupiedMessage:await restoreBlocker(env.DB);
 return json({restoreReason,recommendationHistory:recommendations,tasteProfile:tasteProfile(wines,tasteEvents,(settings as any).taste_preferences,recommendations),wines,events,settings,messages,units,storageRevision,placements,storageEvents,usage,aiConfigured:!!env.OPENAI_API_KEY?.trim(),exportVersion:1,exportedAt:new Date().toISOString()});}catch(e){return json({error:e instanceof Error?e.message:'Request failed'},401)}}
export async function POST(req:Request){try{if(req.headers.get('origin')!==new URL(req.url).origin)return json({error:'Cross-origin request rejected'},403);
 if(Number(req.headers.get('content-length')??0)>2000000)return json({error:'Request too large'},413); const raw=await readText(req,2000000);const a=JSON.parse(raw);
 const capture=async()=>capturePalate(env.DB,await inventory(env.DB),(await env.DB.prepare("SELECT * FROM events WHERE kind='drink' ORDER BY rowid DESC").all<any>()).results);
 const captureAfterMutation=async()=>{try{await capture()}catch{console.error('Palate snapshot could not be recorded after a saved change.')}};
 switch(a.action){
 case 'finishSetup': await finishSetup(env.DB,a.setup);break;
 case 'lifeData': {await capture();return json({records:await lifeRecords(env.DB),snapshots:(await env.DB.prepare('SELECT * FROM palate_snapshots ORDER BY rowid').all<any>()).results.map(r=>({id:r.id,data:snapshotSchema.parse(JSON.parse(r.data)),createdAt:r.created_at})),events:(await env.DB.prepare('SELECT * FROM events ORDER BY rowid DESC').all()).results});}
 case 'saveLifeRecord': return json(await saveLifeRecord(env.DB,a.record,await inventory(env.DB),(await env.DB.prepare('SELECT * FROM events').all()).results));
 case 'planEvening': return json(await planEvening(env,a.turn));
 case 'suggestDinner': return json(await suggestDinner(env,a.plan));
 case 'choiceHistory': return json(await choiceHistory(env.DB,a.query??{}));
 case 'choiceSession': return json(await choiceSession(env.DB,a.id));
 case 'saveChoiceWine': return json(await saveChoiceWine(env.DB,a.wine));
 case 'labelChoicePlace': return json(await labelChoicePlace(env.DB,a.label));
 case 'nearbyPlaces': return json(await nearbyPlaces({coordinates:a.coordinates,kind:a.kind}));
 case 'pastSommelierPicks': return json(await pastSommelierPicks(env.DB,a.query??{}));
 case 'recommendationFeedback': return json(await saveRecommendationFeedback(env.DB,a.feedback));
 case 'tastePreferences': {await capture();const p=tastePreferencesSchema.parse(a.preferences);await env.DB.prepare('INSERT INTO settings(id,daily,monthly,taste_preferences) VALUES(1,0,0,?) ON CONFLICT(id) DO UPDATE SET taste_preferences=excluded.taste_preferences').bind(JSON.stringify(p)).run();await captureAfterMutation();break;}
 case 'identifyForDrink': {const r=await identifyForDrink(env,String(a.key??''));return json({...r,matches:ownedMatches(r.label,await inventory(env.DB))});}
 case 'openScannedBottle': return json(await openScannedBottle(env.DB,a.opening));
 case 'previewChoicePurchase': return json(await previewChoicePurchase(env,{scanId:a.scanId,choiceId:a.choiceId,localCurrency:a.localCurrency}));
 case 'purchaseChoice': {const {action,...input}=a;return json(await purchaseChoice(env,input));}
 case 'readChoices': return json(await readChoices(env,{photos:a.photos,text:a.text}));
 case 'researchChoice': return json(await researchChoice(env,a.wine));
 case 'chooseWine': {const {action,...input}=a;return json(await chooseAndRemember(env,input));}
 case 'assessPurchase': return json(await assessPurchase(env,a));
 case 'initializeStorage': await initializeStorage(env.DB);break;
 case 'saveUnit': await saveUnit(env.DB,a.unit,{position:a.position,revision:a.storageRevision});break;
 case 'deleteUnit': await deleteUnit(env.DB,a);break;
 case 'placeBottle': await placeBottle(env.DB,a);break;
 case 'rateEvent': await capture();await rateEvent(env.DB,a);await captureAfterMutation();break;
 case 'dismissRating': await env.DB.prepare("UPDATE events SET reminder_dismissed=1 WHERE id=? AND kind='drink'").bind(String(a.id)).run();break;
 case 'importPackage': if(a.confirmed!==true)throw Error('Confirm quantities before importing'); await importPackage(env.DB,a.wines);break;
 case 'import': await importWines(env.DB,a.wines);break;
 case 'change': await capture();await change(env.DB,a);await captureAfterMutation();break;
 case 'undo': await undo(env.DB,String(a.id));await captureAfterMutation();break;
 case 'edit': {await capture();const result=await editWine(env.DB,String(a.id),a.wine);await captureAfterMutation();return json(result);}
 case 'settings': {
   if (!env.OPENAI_API_KEY?.trim() && (a.daily>0 || a.monthly>0))
     throw Error('Configure your OpenAI API key before enabling AI spending.');
   if(!Number.isFinite(a.daily)||!Number.isFinite(a.monthly)||a.daily<0||a.monthly<0||a.daily>10||a.monthly>100)throw Error('Limits must be $0–10 daily and $0–100 monthly');await env.DB.prepare('INSERT INTO settings(id,daily,monthly) VALUES(1,?,?) ON CONFLICT(id) DO UPDATE SET daily=excluded.daily,monthly=excluded.monthly').bind(a.daily,a.monthly).run();break;}
 case 'palateResearch': return json(await researchPalate(env,String(a.id)));
 case 'research': return json(await researchWine(env,String(a.id),a.force===true));
 case 'recognize': {const result=await recognize(env,String(a.key??''));return json({...result,duplicates:result.wine?duplicateCandidates(result.wine,await inventory(env.DB)).map(w=>({id:w.id,name:w.name,producer:w.producer,vintage:w.vintage,quantity:w.quantity})):[]});}
 case 'saveScan': {const w=wineSchema.parse(a.wine);if(!w.sourceId?.startsWith('scan-')||!w.sourceMetadata?.recognition)throw Error('Recognition preview required');const already=await env.DB.prepare('SELECT wine_id FROM import_receipts WHERE source_id=?').bind(w.sourceId).first();if(already)return json({ok:true,alreadyImported:true});const existing=await inventory(env.DB);const candidates=duplicateCandidates(w,existing);const match=a.existingId?candidates.find(x=>x.id===a.existingId):null;if(a.existingId&&!match)throw Error('Selected wine is not a matching bottle');if(candidates.length&&!match&&a.separate!==true)throw Error('Confirm a duplicate match or choose a separate wine');const confirmed=match?{...w,name:match.name,producer:match.producer,vintage:match.vintage}:w;await importPackage(env.DB,[confirmed]);return json({ok:true});}
 case 'chat': return json(await sommelier(env,String(a.message??'')));
 default: throw Error('Unknown action');}
 return json({ok:true});}catch(e){const m=e instanceof Error?e.message:'Request failed';return json({error:m.includes('UNIQUE')?'A wine with that identity already exists':m},m==='Unauthorized'?401:400)}}
