import {useState} from 'react';

export function usePhotoBatch() {
  const [progress, setProgress] = useState<{stage: string; photos: Blob[]} | null>(null);

  async function upload(files: File[]) {
    const keys: string[] = [];
    const photos: Blob[] = [];
    setProgress({stage: files.length === 1 ? 'Preparing your photo…' : 'Preparing your photos…', photos: []});
    try {
      for (const file of files) {
        const key = await uploadBottlePhoto(file, photo => {
          photos.push(photo);
          const stage = files.length === 1 ? 'Saving your photo privately…'
            : `Saving photo ${photos.length} of ${files.length}…`;
          setProgress({stage, photos: [...photos]});
        });
        keys.push(key);
      }
      return keys;
    } finally {
      setProgress(null);
    }
  }
  return {progress, upload};
}

export async function uploadBottlePhoto(file:File, onPrepared?:(photo:Blob)=>void){if(file.size>25000000)throw Error('Choose a photo under 25 MB');const url=URL.createObjectURL(file);let blob:Blob;try{const image=new Image();image.src=url;await image.decode();if(image.naturalWidth*image.naturalHeight>60000000)throw Error('Photo dimensions are too large');const canvas=document.createElement('canvas');const scale=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight));canvas.width=Math.round(image.naturalWidth*scale);canvas.height=Math.round(image.naturalHeight*scale);const ctx=canvas.getContext('2d');if(!ctx)throw Error('Could not prepare photograph');ctx.drawImage(image,0,0,canvas.width,canvas.height);blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(b=>b?resolve(b):reject(Error('Could not prepare photograph')),'image/jpeg',.85));}finally{URL.revokeObjectURL(url)}onPrepared?.(blob);const response=await fetch('/api/assets',{method:'POST',headers:{'Content-Type':'image/jpeg'},body:blob});if(!response.ok)throw Error(await response.text());return ((await response.json()) as {key:string}).key;}
