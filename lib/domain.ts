import { z } from 'zod';
const text = z.string().trim().max(2000);
const year = z.number().int().min(1800).max(2200).nullable().default(null);
export const priceIds=['manual','research','import','member','purchase'] as const;
export const priceMatch=z.enum(['exact_wine','same_wine_unspecified_vintage','same_wine_other_vintage','style_comparable','none']);
export const priceCorrectionSchema=z.object({id:z.enum(priceIds),low:z.number().finite().min(0).max(1000000),high:z.number().finite().min(0).max(1000000),currency:z.enum(['USD','EUR','GBP','CAD','AUD']),source:z.string().trim().max(500).default(''),url:z.string().url().max(2000).refine(v=>v.startsWith('https://'),'Use an HTTPS source link').nullable().default(null),note:z.string().trim().max(1000).default(''),match:priceMatch.default('same_wine_unspecified_vintage'),availability:z.enum(['unknown','in_stock','out_of_stock']).default('unknown'),date:z.string().max(40).default('')}).strict().refine(p=>p.low<=p.high,{message:'The low price must not exceed the high price'});
// An unsaved form can start blank. Persisted wines always require a name.
export const wineDraftSchema = z.object({
 editRevision:z.number().int().min(0).default(0),
 priceCorrections:z.array(priceCorrectionSchema).max(5).default([]).refine(p=>new Set(p.map(x=>x.id)).size===p.length,'Each price can have only one correction'),
 valuationSource:z.enum(['auto',...priceIds]).default('auto'),
 name: text.default(''), producer: text.default(''), vintage: year,
 country: text.default(''), region: text.default(''), grape: text.default(''),
 bottleSizeMl: z.number().int().min(50).max(30000).nullable().default(null),
 type: z.enum(['Red','White','Rosé','Sparkling','Dessert','Fortified','Unknown']).default('Unknown'),
 quantity: z.number().int().min(0).max(10000).default(1), location: text.default(''),
 value: z.number().min(0).max(1000000).nullable().default(null), currency: z.literal('USD').default('USD'),
 purchasePrice: z.number().min(0).nullable().default(null), priceSource: text.default(''),
 start: year, end: year, windowSource: text.default(''), windowKind: z.enum(['Unknown','Estimated','Published']).default('Unknown'),
 protected: z.boolean().default(false), sentimental: z.boolean().default(false), notes: text.default(''),
 sourceId: z.string().max(200).optional(), sourceMetadata: z.record(z.string(),z.unknown()).optional(),
 personalRating: z.number().min(0).max(5).nullable().default(null),
});
export const wineSchema = wineDraftSchema.extend({name:text.min(1,'Enter a wine name')}).refine(w=>!w.start || !w.end || w.start<=w.end,{message:'Drinking window ends before it starts'});
export type WineInput = z.infer<typeof wineSchema>;
export type Wine = WineInput & {id:string; version:number; photo:string|null; ratingRestored?:number; positions?:{unit_id:string;unit_name:string;shelf:number;slot:number}[]};
export function identity(w: WineInput) { return [w.producer,w.name,w.vintage??'unknown'].map(x=>String(x).normalize('NFKC').trim().toLowerCase().replace(/\s+/g,' ')).join('|'); }
export function status(w: Pick<WineInput,'start'|'end'>, year = new Date().getFullYear()) {
 if (!w.start || !w.end) return 'Unknown';
 if(year<w.start)return 'Still maturing'; if(year>w.end)return 'Past window'; if(year>=w.end-1)return 'Drink soon'; return 'In its window';
}
export function adjustment(w: Wine, kind:string, amount:number, override:boolean) {
 if(!['drink','gift','purchase','remove'].includes(kind)||!Number.isInteger(amount)||amount<1||amount>10000)throw Error('Invalid inventory action');
 if(kind!=='purchase'&&(w.protected||w.sentimental)&&!override)throw Error('Confirm opening a protected or sentimental bottle');
 const next=w.quantity+(kind==='purchase'?amount:-amount); if(next<0||next>10000)throw Error('Quantity must stay between 0 and 10,000'); return next;
}
export function csv(rows: Wine[]) {const keys=['name','producer','vintage','quantity','country','region','grape','type','location','value','purchasePrice','priceSource','start','end','windowKind','windowSource','protected','sentimental','personalRating','notes'];return [keys,...rows.map(w=>keys.map(k=>{let v=String((w as any)[k]??'');if(/^[=+@\-\t\r]/.test(v))v="'"+v;return '"'+v.replaceAll('"','""')+'"'}))].map(r=>r.join(',')).join('\r\n');}
export function duplicateCandidates(w:WineInput, wines:Wine[]){const normalize=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();const tokens=(s:string)=>new Set(normalize(s).split(' ').filter(x=>!['docg','doc','igt','dop','igp','wine','red','white'].includes(x)));return wines.filter(x=>{if(identity(x)===identity(w))return true;if(x.vintage!==w.vintage||!w.producer||normalize(x.producer)!==normalize(w.producer))return false;const a=tokens(w.name),b=tokens(x.name);const shared=[...a].filter(t=>b.has(t)).length;return shared>=2&&shared/Math.min(a.size,b.size)>=.7;});}
