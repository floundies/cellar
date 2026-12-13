import {uploadBottlePhoto} from './photo-upload';
import type {ChoicePick} from '../lib/choice-schema';
// Save a private label crop for a purchased bottle; retain the full source image separately.
export async function purchasedLabelPhoto(pick:ChoicePick){
 if(!pick.photo||!pick.box)return null;
 const image=new Image();image.src='/api/photo/'+pick.photo;await image.decode();
 const b=pick.box,x=Math.round(b.x*image.naturalWidth),y=Math.round(b.y*image.naturalHeight),width=Math.round(b.width*image.naturalWidth),height=Math.round(b.height*image.naturalHeight);
 if(width<1||height<1)return null;
 const canvas=document.createElement('canvas'),scale=Math.min(1,1200/Math.max(width,height));canvas.width=Math.max(1,Math.round(width*scale));canvas.height=Math.max(1,Math.round(height*scale));
 const context=canvas.getContext('2d');if(!context)throw Error('Could not prepare this bottle’s label photo.');
 context.drawImage(image,x,y,width,height,0,0,canvas.width,canvas.height);
 const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Could not prepare this bottle’s label photo.')),'image/jpeg',.9));
 return uploadBottlePhoto(new File([blob],'purchased-bottle-label.jpg',{type:'image/jpeg'}));
}
