import {z} from 'zod';
import {feedbackTags} from './taste-language';
export const feedbackSchema=z.object({requestId:z.string().uuid(),recommendationId:z.string().uuid(),verdict:z.enum(['loved','okay','not_for_me','not_tried']),tags:z.array(z.enum(['too_sweet','not_sweet_enough','too_heavy','too_light','too_tannic','too_sharp','too_oaky','great_pairing'])).max(6).default([]),notes:z.string().trim().max(1000).default('')}).strict();
export const recommendationWineSchema=z.object({name:z.string().min(1).max(2000),producer:z.string().max(2000),vintage:z.number().int().min(1800).max(2200).nullable(),grape:z.string().max(2000),type:z.string().max(100),region:z.string().max(2000).default(''),photo:z.string().max(200).nullable()}).strict();
export type RecommendationWine=z.infer<typeof recommendationWineSchema>;
export type RecommendationHistory={id:string;source:string;wineId:string|null;wine:RecommendationWine;meal:string;reason:string;createdAt:string;feedback:null|{verdict:z.infer<typeof feedbackSchema>['verdict'];tags:string[];notes:string;createdAt:string}};
export async function recordRecommendations(db:D1Database,source:'chooser'|'sommelier',sourceRef:string,rows:{wineId:string|null;wine:Omit<RecommendationWine,'region'> & {region?:string};meal:string;reason:string}[]){
 const ids=rows.map(()=>crypto.randomUUID());if(!rows.length)return ids;
 await db.batch(rows.map((row,i)=>db.prepare('INSERT INTO recommendation_picks(id,source,source_ref,wine_id,wine_data,meal,reason) VALUES(?,?,?,?,?,?,?)').bind(ids[i],source,sourceRef,row.wineId,JSON.stringify(recommendationWineSchema.parse(row.wine)),row.meal.slice(0,1000),row.reason.slice(0,1400))));return ids;
}
// A single exploration can add 24 unrated picks. Keep prior reactions in the bounded taste context.
export async function recommendationHistory(db:D1Database,limit=60):Promise<RecommendationHistory[]>{
 const r=await db.prepare('SELECT r.*,f.verdict,f.tags,f.notes,f.created_at AS feedback_at FROM recommendation_picks r LEFT JOIN recommendation_feedback f ON f.rowid=(SELECT MAX(f2.rowid) FROM recommendation_feedback f2 WHERE f2.recommendation_id=r.id) ORDER BY (f.verdict IS NOT NULL) DESC,COALESCE(f.created_at,r.created_at) DESC,COALESCE(f.rowid,0) DESC,r.rowid DESC LIMIT ?').bind(Math.min(100,Math.max(1,limit))).all<any>();
 return r.results.map(r=>({id:r.id,source:r.source,wineId:r.wine_id,wine:recommendationWineSchema.parse(JSON.parse(r.wine_data)),meal:r.meal,reason:r.reason,createdAt:r.created_at,feedback:r.verdict?{verdict:r.verdict,tags:JSON.parse(r.tags),notes:r.notes,createdAt:r.feedback_at}:null}));
}
export async function saveRecommendationFeedback(db:D1Database,raw:unknown){
 const input=feedbackSchema.parse(raw);input.tags=[...new Set(input.tags)];if(input.verdict==='not_tried'){input.tags=[];input.notes='';}
 if(!await db.prepare('SELECT id FROM recommendation_picks WHERE id=?').bind(input.recommendationId).first())throw Error('This recommendation is no longer available. Refresh and try again.');
 const previous=await db.prepare('SELECT * FROM recommendation_feedback WHERE id=?').bind(input.requestId).first<any>();
 if(previous){if(previous.recommendation_id!==input.recommendationId||previous.verdict!==input.verdict||previous.tags!==JSON.stringify(input.tags)||previous.notes!==input.notes)throw Error('Feedback changed during saving. Please try again.');return {ok:true,alreadySaved:true};}
 await db.prepare('INSERT INTO recommendation_feedback(id,recommendation_id,verdict,tags,notes) VALUES(?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(input.requestId,input.recommendationId,input.verdict,JSON.stringify(input.tags),input.notes).run();const saved=await db.prepare('SELECT * FROM recommendation_feedback WHERE id=?').bind(input.requestId).first<any>();if(!saved||saved.recommendation_id!==input.recommendationId||saved.verdict!==input.verdict||saved.tags!==JSON.stringify(input.tags)||saved.notes!==input.notes)throw Error('Feedback changed during saving. Please try again.');return {ok:true};
}
export function feedbackEvidence(history:RecommendationHistory[]){
 const tried=history.filter(r=>r.feedback&&r.feedback.verdict!=='not_tried');const labels=Object.fromEntries(feedbackTags);
 return {triedCount:tried.length,recent:tried.slice(0,8).map(r=>({recommendationId:r.id,wineId:r.wineId,name:r.wine.name.slice(0,160),producer:r.wine.producer.slice(0,100),grape:r.wine.grape.slice(0,100),type:r.wine.type,verdict:r.feedback!.verdict,tags:r.feedback!.tags.map(t=>labels[t as keyof typeof labels]??t),notes:r.feedback!.notes.slice(0,300),meal:r.meal.slice(0,180)}))};
}

export async function pastSommelierPicks(db:D1Database,raw:unknown){
 const q=z.object({search:z.string().trim().max(200).default(''),before:z.number().int().positive().nullable().default(null)}).strict().parse(raw);
 const where=["r.source='sommelier'"],args:(string|number)[]=[];
 if(q.search){where.push("(r.wine_data LIKE ? ESCAPE '\\' OR r.reason LIKE ? ESCAPE '\\' OR r.meal LIKE ? ESCAPE '\\')");const term='%'+q.search.replace(/[\\%_]/g,'\\$&')+'%';args.push(term,term,term);}
 if(q.before){where.push('r.rowid<?');args.push(q.before);}
 const rows=await db.prepare('SELECT r.*,r.rowid AS cursor,f.verdict,f.tags,f.notes,f.created_at AS feedback_at FROM recommendation_picks r LEFT JOIN recommendation_feedback f ON f.rowid=(SELECT MAX(f2.rowid) FROM recommendation_feedback f2 WHERE f2.recommendation_id=r.id) WHERE '+where.join(' AND ')+' ORDER BY r.rowid DESC LIMIT 26').bind(...args).all<any>();
 return {items:rows.results.slice(0,25).map(r=>({id:r.id,source:r.source,wineId:r.wine_id,wine:recommendationWineSchema.parse(JSON.parse(r.wine_data)),meal:r.meal,reason:r.reason,createdAt:r.created_at,feedback:r.verdict?{verdict:r.verdict,tags:JSON.parse(r.tags),notes:r.notes,createdAt:r.feedback_at}:null})),next:rows.results.length>25?rows.results[24].cursor:null};
}
