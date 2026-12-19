import {useEffect, useRef, useState} from 'react';
import CellarBrand from './cellar-brand';

type Props = {ready: boolean; setOpening: (open: boolean) => void};

export default function CellarOpening({ready, setOpening}: Props) {
  const film = useRef<HTMLVideoElement>(null);
  const [finished, setFinished] = useState(false);
  const leaving = ready && finished;

  useEffect(() => {
    const video = film.current!;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (motion.matches) {
      setFinished(true);
      return;
    }

    // Keep the poster if the browser blocks autoplay or the movie stalls.
    let active = true;
    const finish = () => {
      if (!active) return;
      active = false;
      video.pause();
      setFinished(true);
    };
    const startLimit = window.setTimeout(finish, 1500);
    const stopLimit = window.setTimeout(finish, 5000);
    const playing = () => window.clearTimeout(startLimit);
    video.addEventListener('playing', playing);
    video.addEventListener('ended', finish);
    video.addEventListener('error', finish);
    motion.addEventListener('change', finish);
    video.muted = true;
    video.src = '/brand/cellar-doors.mp4';
    video.play().catch(finish);

    return () => {
      active = false;
      window.clearTimeout(startLimit);
      window.clearTimeout(stopLimit);
      video.removeEventListener('playing', playing);
      video.removeEventListener('ended', finish);
      video.removeEventListener('error', finish);
      motion.removeEventListener('change', finish);
      video.pause();
    };
  }, []);

  useEffect(() => {
    if (!leaving) return;
    const delay = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 320;
    const timer = window.setTimeout(() => setOpening(false), delay);
    return () => window.clearTimeout(timer);
  }, [leaving, setOpening]);

  useEffect(() => {
    if (!ready) return;
    const skip = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFinished(true);
    };
    window.addEventListener('keydown', skip);
    return () => window.removeEventListener('keydown', skip);
  }, [ready]);

  return (
    <div className={'cellar-opening' + (leaving ? ' is-leaving' : '')}>
      <video ref={film} muted playsInline aria-hidden="true" poster="/brand/cellar-doors.webp"/>
      <div className="opening-title">
        <CellarBrand/>
        <p>A bottle for every occasion.</p>
      </div>
      {!ready && <div className="opening-status" role="status">Opening your cellar…</div>}
      {ready && <button className="opening-skip" aria-label="Skip opening" onClick={() => setFinished(true)}/>}
    </div>
  );
}
