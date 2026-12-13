import {z} from 'zod';
export const choiceModeSchema=z.enum(['cellar','restaurant','store','explore']);
export type ChoiceMode=z.infer<typeof choiceModeSchema>;
export const choiceCurrencySchema=z.enum(['USD','EUR','GBP','Unknown']);
export const photoKeySchema=z.string().regex(/^asset-[a-f0-9]{64}$/);
const text=(max:number)=>z.string().trim().max(max);
export const readChoicesSchema=z.object({photos:z.array(photoKeySchema).max(4).default([]),text:text(6000).default('')}).strict().refine(v=>v.photos.length>0||v.text.length>0,'Add a photo or paste a menu or wine list.');
const boxSchema=z.object({x:z.number().min(0).max(1),y:z.number().min(0).max(1),width:z.number().positive().max(1),height:z.number().positive().max(1)}).strict();
export const seenWineSchema=z.object({name:text(240).min(1),producer:text(160).nullable(),vintage:z.number().int().min(1800).max(2200).nullable(),grape:text(140).nullable(),type:z.enum(['Red','White','Rosé','Sparkling','Dessert','Fortified','Unknown']),region:text(180).nullable(),price:z.number().finite().min(0).max(1000000).nullable(),currency:choiceCurrencySchema,priceUnit:z.enum(['bottle','glass','unknown']),priceNote:text(400),confidence:z.enum(['high','medium','low']),photoIndex:z.number().int().min(0).max(3).nullable(),box:boxSchema.nullable(),where:text(240)}).strict();
export const seenChoicesSchema=z.object({wines:z.array(seenWineSchema).max(24),dishes:z.array(text(180).min(1)).max(24),warnings:z.array(text(400)).max(8)}).strict();
export type SeenWine=z.infer<typeof seenWineSchema>&{id:string};
export type ChoiceScan={id:string;photos:string[];wines:SeenWine[];dishes:string[];warnings:string[]};
export const chooseInputSchema=z.object({mode:choiceModeSchema,research:z.boolean().optional(),scanId:z.string().regex(/^[a-f0-9]{64}$/).nullable().default(null),meal:text(1000).default(''),localCurrency:z.enum(['USD','EUR','GBP']).nullable().default(null),budget:z.object({max:z.number().finite().positive().max(1000000),currency:z.enum(['USD','EUR','GBP'])}).strict().nullable().default(null),refinement:z.enum(['smoother','cheaper','different']).nullable().default(null),previousPickId:text(160).nullable().default(null)}).strict();
export type ChooseInput=z.infer<typeof chooseInputSchema>;
export const choiceAdviceSchema=z.object({summary:text(800),picks:z.array(z.object({id:text(160),tasteReason:text(700),mealReason:text(700),expect:text(700),uncertainty:text(500)}).strict()).max(3),styles:z.array(z.object({name:text(160),reason:text(700),askFor:text(400)}).strict()).max(3)}).strict();
export type ChoiceCandidate={id:string;wineId:string|null;name:string;producer:string;vintage:number|null;grape:string;type:string;region:string;quantity:number|null;location:string|null;photo:string|null;photoIndex:number|null;box:z.infer<typeof boxSchema>|null;where:string;price:{low:number;high:number;currency:string;label:string;source:string;url?:string|null}|null;priceNote:string;profile:Record<string,unknown>;personalRating:number|null;identityConfidence:'high'|'medium';budgetStatus:'within'|'unknown'|'not_set'};
export const explorationSchema=z.object({
  fit:z.enum(['Strong match','Good match','Mixed fit','Less likely','Uncertain','Style guide']),
  adventure:z.boolean(),
  source:z.object({
    url:z.string().url().max(1600).regex(/^https:\/\//i),
    note:text(700).min(1),
    vintage:z.number().int().min(1800).max(2200).nullable(),
  }).strict().nullable(),
}).strict();
export type Exploration=z.infer<typeof explorationSchema>;
export type ChoicePick=ChoiceCandidate&z.infer<typeof choiceAdviceSchema>['picks'][number]&{recommendationId?:string;exploration?:Exploration};
export type ChoiceResult={status:'ready'|'styles'|'no_match'|'needs_photo';summary:string;picks:ChoicePick[];styles:z.infer<typeof choiceAdviceSchema>['styles'];warnings:string[];taste:{ratedWines:number;confidence:string;hasPreferences:boolean};considered:number};
export const choicePurchaseSchema=z.object({scanId:z.string().regex(/^[a-f0-9]{64}$/),choiceId:z.string().regex(/^seen-\d{1,2}$/),requestId:z.string().uuid(),confirmed:z.literal(true),localCurrency:z.enum(['USD','EUR','GBP']).nullable().default(null),existingId:z.string().max(160).nullable().default(null),separate:z.boolean().default(false),labelPhoto:photoKeySchema.nullable().default(null)}).strict();
