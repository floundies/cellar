import { wineSchema } from './domain';
export function mapPackageWine(w:any){
 const p=w.price??{}, d=w.drinking_window??{};
 return {...wineSchema.parse({name:w.wine_name,bottleSizeMl:w.bottle_size_ml??null,producer:w.producer??'',vintage:w.vintage??null,country:w.country??'',region:w.region??'',grape:(w.grape_varieties??[]).join(', '),type:({red:'Red',white:'White',rose:'Rosé','rosé':'Rosé',sparkling:'Sparkling',dessert:'Dessert',fortified:'Fortified'} as any)[w.wine_type]??'Unknown',quantity:w.quantity??1,location:w.storage_location??'',value:null,purchasePrice:p.currency==='USD'?p.purchase_price??null:null,priceSource:p.source??'',start:d.start_year??null,end:d.end_year??null,windowKind:d.start_year?'Estimated':'Unknown',windowSource:[d.basis,d.verification_status].filter(Boolean).join('; '),protected:w.protected===true,sentimental:w.sentimental===true,notes:w.notes??'',personalRating:w.personal_rating??null}),sourceId:String(w.id),sourceMetadata:w};
}
