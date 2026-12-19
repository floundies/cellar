import { useLayoutEffect, useRef } from 'react';
import CellarDialog from './cellar-dialog';

type Progress = { stage: string; photos?: (Blob | string)[] };

// A prepared image is available before the server returns its private photo key.
function Preview({ photo, index }: { photo: Blob | string; index: number }) {
  const image = useRef<HTMLImageElement>(null);
  useLayoutEffect(() => {
    if (typeof photo === 'string') return;
    const url = URL.createObjectURL(photo);
    image.current!.src = url;
    return () => URL.revokeObjectURL(url);
  }, [photo]);

  return <img ref={image} className="scan-preview" alt={`Selected photo ${index + 1}`}
    src={typeof photo === 'string' ? '/api/photo/' + photo : undefined}/>;
}

// Use a native modal for page-level tasks so navigation and the form behind it
// are inert, while keeping drafts, scroll position and focus intact.
export function PhotoProgressDialog({ title, ...progress }: Progress & { title: string }) {
  return <CellarDialog label={title}>
    <section className="modal photo-progress-dialog">
      <header><h2>{title}</h2></header>
      <ScanProgress {...progress}/>
    </section>
  </CellarDialog>;
}

export default function ScanProgress({ stage, photos = [] }: Progress) {
  return <div className="scan-flow">
    {photos.length > 0 && <div className="scan-photos" data-count={photos.length}>
      {photos.map((photo, index) => <Preview photo={photo} index={index} key={index}/>)}
    </div>}
    <ResearchIndicator stage={stage}/>
  </div>;
}

function ResearchIndicator({ stage }: { stage: string }) {
  return (
    <div className="label-research" role="status" aria-atomic="true">
      <svg viewBox="0 0 104 96" aria-hidden="true" fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M41 9h12v23c0 9 12 10 12 23v28q0 5-5 5H34q-5 0-5-5V55c0-13 12-14 12-23Z"
          fill="var(--wine)" fillOpacity=".12" stroke="var(--wine)" strokeWidth="2.4"/>
        <path d="M41 10h12v15H41z" fill="var(--wine)"/>
        <path d="M40 9h14" stroke="var(--wine)" strokeWidth="5"/>
        <path d="M41 21h12" stroke="var(--paper)" strokeWidth="1.5"/>
        <path d="M35 52c1-6 10-10 11-17" stroke="var(--wine)" strokeOpacity=".35" strokeWidth="2"/>
        <rect x="33" y="56" width="28" height="23" rx="1" fill="var(--paper)" stroke="var(--brass)"/>
        <path d="m47 60 3 3-3 3-3-3Z" fill="var(--brass)"/>
        <path d="M39 70h16m-12 4h8" stroke="var(--wine)" strokeWidth="1.6"/>
        <g className="label-lens">
          <path d="m70 68 14 14" stroke="var(--ink)" strokeWidth="4"/>
          <path d="m75 73 10 10" stroke="var(--brass)" strokeWidth="7"/>
          <circle cx="59" cy="57" r="16" fill="var(--surface)" fillOpacity=".58" stroke="var(--paper)" strokeWidth="6"/>
          <circle cx="59" cy="57" r="16" stroke="var(--ink)" strokeWidth="3"/>
          <path d="M49 55a10 10 0 0 1 8-8" stroke="var(--brass)" strokeWidth="2"/>
        </g>
      </svg>
      <p>{stage}</p>
    </div>
  );
}
