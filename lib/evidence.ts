import {z} from 'zod';
import {identity,type WineInput} from './domain';
function targetMatches(w:WineInput,target:any){return !target||target.identity===identity(w)&&!(target.bottleSizeMl!=null&&w.bottleSizeMl!=null&&target.bottleSizeMl!==w.bottleSizeMl);}
export function initialEvidenceMatches(w:WineInput){return targetMatches(w,(w.sourceMetadata?.recognition as any)?.recognized_for);}
// Research belongs to the identity/size that was researched, not a later edit.
export function researchForWine(w:WineInput):any{const r:any=w.sourceMetadata?.research;if(!r)return null;const target=r.researched_for;if(!targetMatches(w,target))return null;return r;}
export function vintageStatus(w:WineInput){if(w.vintage==null)return 'Unknown vintage';const m:any=w.sourceMetadata;if(m?.vintage_confirmed===false&&m.vintage===w.vintage)return 'Vintage unconfirmed';return 'Current cellar vintage';}
export function profileBasisLabel(basis:string){return basis==='sourced'?'Research sources · not your tasting notes':basis==='mixed'?'Research sources + inferred guidance · not your tasting notes':'Style guidance · inferred, not your tasting notes';}
export function noteContext(w:WineInput){const m:any=w.sourceMetadata,r=researchForWine(w),originalNote=typeof m?.notes==='string'?m.notes:'';const changedImport=m?.wine_name&&(m.vintage!==w.vintage||m.wine_name!==w.name||m.producer!==w.producer);const originalIdentityNote=!!w.notes&&w.notes===originalNote&&changedImport;const laterScanResearch=m?.recognition?.recognized_at&&r?.researched_at>m.recognition.recognized_at;const obsoletePriceClaim=laterScanResearch&&r?.facts?.price_low!=null&&/no price is given|excluded from price fields|older-vintage prices and ratings were excluded/i.test(w.notes);const historical=originalIdentityNote||obsoletePriceClaim;return {current:historical?'':w.notes,historical:historical?w.notes:'',research:historical?String(r?.facts?.notes??''):'',reason:originalIdentityNote?'Original import note predates the current cellar identity.':obsoletePriceClaim?'Earlier saved note predates the current price research.':''};}
export function windowComparison(w:WineInput){const f=researchForWine(w)?.facts;if(!f||f.window_start==null||f.window_end==null||f.window_start>f.window_end)return null;if(w.start===f.window_start&&w.end===f.window_end&&w.windowKind===f.window_kind)return null;return {start:f.window_start,end:f.window_end,kind:f.window_kind,source:f.window_source??'',note:'Research suggestion only; the saved cellar window is unchanged.'};}

export const levels = {
  body:['light','medium','full'],
  acidity:['low','medium','high'],
  tannins:['soft','balanced','firm'],
  sweetness:['dry','off-dry','sweet'],
  oak:['subtle','pronounced'],
  fruit:['red','dark','citrus','orchard','tropical'],
} as const;
export type Trait = keyof typeof levels;
export const traits = Object.keys(levels) as Trait[];
export const sourceKinds = ['Producer','Critic','Community'] as const;
export const reviewSchema = z.object({
  kind:z.enum(sourceKinds), publisher:z.string().trim().min(1).max(120),
  url:z.string().url().max(1600).regex(/^https:\/\//),
  vintage:z.number().int().min(1800).max(2200).nullable(),
  note:z.string().trim().max(500),
  score:z.number().nonnegative().finite().nullable(), scale:z.number().positive().max(100).nullable(),
  body:z.enum(levels.body).nullable(), acidity:z.enum(levels.acidity).nullable(),
  tannins:z.enum(levels.tannins).nullable(), sweetness:z.enum(levels.sweetness).nullable(),
  oak:z.enum(levels.oak).nullable(), fruit:z.enum(levels.fruit).nullable(),
}).strict();
export type Review = z.infer<typeof reviewSchema>;

export function reviewsForWine(w:WineInput) {
  const saved = w.sourceMetadata?.palateReviews as {identity?:string;rows?:unknown;date?:string}|undefined;
  if (saved?.identity!==identity(w) || !Array.isArray(saved.rows)) return [];
  return saved.rows.flatMap(raw=>{
    const result=reviewSchema.safeParse(raw);
    if (!result.success) return [];
    const r=result.data;
    return r.vintage==null || r.vintage===w.vintage ? [r] : [];
  });
}
