import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, CalendarDays, Camera, Heart, Images, LockKeyhole, Pause, Play, Shuffle } from 'lucide-react';
import { pickWallPhotos } from './memory-wall.js';
import './memory-wall.css';

export default function MemoryWall({ data, onSelect, onOpenCms, authenticated }) {
  const [photos, setPhotos] = useState(() => pickWallPhotos(data.memories));
  const canvas = useRef(null);
  const [motionPaused, setMotionPaused] = useState(false);
  useEffect(() => { setPhotos(pickWallPhotos(data.memories)); }, [data.memories]);
  const anniversary = new Date(`${data.settings.anniversary}T00:00:00Z`);
  const now = new Date();
  const days = Math.floor((Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) - anniversary.getTime()) / 86400000);
  const dateLabel = anniversary.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const parallax = event => {
    if (motionPaused || event.pointerType !== 'mouse' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    canvas.current.style.setProperty('--pointer-x', `${((event.clientX - rect.left) / rect.width - .5) * 14}px`);
    canvas.current.style.setProperty('--pointer-y', `${((event.clientY - rect.top) / rect.height - .5) * 12}px`);
    canvas.current.style.setProperty('--tilt-x', `${((event.clientY - rect.top) / rect.height - .5) * -8}deg`);
    canvas.current.style.setProperty('--tilt-y', `${((event.clientX - rect.left) / rect.width - .5) * 10}deg`);
  };
  const resetParallax = () => {
    for (const property of ['--pointer-x', '--pointer-y', '--tilt-x', '--tilt-y']) canvas.current.style.removeProperty(property);
  };
  return <section className={`memory-wall${motionPaused ? ' motion-paused' : ''}`} aria-label="Dinding kenangan kita" ref={canvas} onPointerMove={parallax} onPointerLeave={resetParallax}>
    <header className="wall-header">
      <a href="#/" className="brand" aria-label="Antara Kita, beranda"><Heart size={21} strokeWidth={1.4} /><span>antara<span className="brand-italic">kita</span>.</span></a>
      <span className="wall-header-note">a tiny universe of us</span>
      <button className="wall-private" onClick={onOpenCms}><LockKeyhole size={14} /><span>{authenticated ? 'Buka CMS' : 'Login CMS'}</span><ArrowUpRight size={14} /></button>
    </header>

    <div className="wall-atmosphere" aria-hidden="true">
      <div className="wall-depth depth-far"><span className="wall-aura aura-rose" /><span className="wall-aura aura-sage" /><span className="wall-aura aura-gold" /><span className="wall-stardust" /></div>
      <div className="wall-depth depth-middle"><span className="wall-orbit" /><span className="wall-orbit orbit-two" /><div className="wall-ring ring-one" /><div className="wall-ring ring-two" /></div>
      <div className="wall-depth depth-near">
        {[['12%', '37%', 42], ['88%', '57%', 55], ['44%', '15%', 27], ['58%', '82%', 34], ['25%', '88%', 24], ['77%', '10%', 31]].map(([left, top, size], i) => <span key={i} className="wall-floating-heart" style={{ left, top, '--size': `${size}px`, '--delay': `${-i * 2.7}s`, '--duration': `${12 + i * 2}s` }}><Heart fill="currentColor" strokeWidth={.7} /></span>)}
        <span className="wall-pearl pearl-one" /><span className="wall-pearl pearl-two" /><span className="wall-pearl pearl-three" />
        <span className="wall-sparkle sparkle-a">✧</span><span className="wall-sparkle sparkle-b">✧</span><span className="wall-sparkle sparkle-c">✳</span>
      </div>
    </div>
    <button className="wall-motion" aria-pressed={motionPaused} onClick={() => { resetParallax(); setMotionPaused(value => !value); }}>{motionPaused ? <Play size={12} /> : <Pause size={12} />}<span>{motionPaused ? 'Putar animasi' : 'Jeda animasi'}</span></button>

    <div className="wall-photos" aria-label="Foto acak dari album kenangan">
      {photos.map(({ memory, index }, slot) => {
        const media = memory.media[index];
        return <div key={`${memory.id}-${index}`} className={`wall-photo-position wall-slot-${slot}`}>
          <button className="wall-photo" onClick={() => onSelect({ ...memory, initialIndex: index })} aria-label={`Buka album ${memory.title}, ${memory.media.length} foto atau video`}>
            <span className="wall-tape" aria-hidden="true" />
            <span className="wall-photo-image">{media.type === 'video' ? <><video src={`${media.url}#t=0.1`} preload="metadata" muted playsInline /><span className="wall-video"><Play size={20} fill="currentColor" /></span></> : <img src={media.url} alt={media.name} draggable="false" />}<span className="wall-photo-count"><Images size={12} />{memory.media.length}</span></span>
            <span className="wall-photo-caption">{memory.title}<Heart size={12} /></span>
            <span className="wall-photo-location">{memory.location}</span>
          </button>
        </div>;
      })}
    </div>

    <div className="wall-center">
      <span className="wall-love-mark" aria-hidden="true"><Heart size={30} strokeWidth={1.15} /><span>✧</span></span>
      <p className="wall-eyebrow">IN ALL THE WORLD, IT'S YOU.</p>
      <h1 className="wall-names">{data.settings.names.split('&').map((name, i) => <React.Fragment key={i}>{i > 0 && <span className="wall-name-divider">&amp;</span>}<span className="wall-person-name">{name.trim()}</span></React.Fragment>)}</h1>
      <p className="wall-tagline">{data.settings.tagline}</p>
      <div className="wall-anniversary"><span /><Heart size={11} /><p><strong>{Math.abs(days).toLocaleString('id-ID')}</strong> {days < 0 ? 'hari menuju cerita kita' : 'hari memilih satu sama lain'}</p><span /></div>
      <p className="wall-since">sejak {dateLabel}</p>
      <p className="wall-instruction">{photos.length ? 'sentuh satu foto, buka lagi ceritanya' : 'cerita pertama kita menunggu untuk disimpan'}<span aria-hidden="true">♡</span></p>
      {!photos.length && <button className="text-button" onClick={onOpenCms}>Simpan kenangan pertama <ArrowUpRight size={15} /></button>}
    </div>

    <footer className="wall-footer">
      <span className="wall-footer-note">little moments, forever ours.</span>
      <nav className="wall-dock" aria-label="Jelajahi ruang kita"><a href="#/kenangan"><Camera size={16} /><span>Semua Kenangan</span></a><span className="wall-dock-divider" /><a href="#/jadwal"><CalendarDays size={16} /><span>Date Schedule</span></a><span className="wall-dock-divider" /><a href="#/tentang"><Heart size={16} /><span>Tentang Kita</span></a></nav>
      <button className="wall-shuffle" onClick={() => setPhotos(pickWallPhotos(data.memories))} disabled={!photos.length} title="Acak foto kenangan"><Shuffle size={15} /><span>Acak foto</span></button>
    </footer>
  </section>;
}
