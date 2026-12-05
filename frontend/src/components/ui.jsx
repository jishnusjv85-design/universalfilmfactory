import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { STATUS, TYPE_LABEL, filmLine, inr } from '../lib/format.js';

/* Reel mark: a film reel seen head-on */
export const ReelMark = ({ size = 34 }) => (
  <svg viewBox="0 0 64 64" width={size} height={size} aria-hidden="true">
    <circle cx="32" cy="32" r="28" fill="none" stroke="#FFB547" strokeWidth="4" />
    <circle cx="32" cy="32" r="4.5" fill="#FFB547" />
    <g fill="#FFB547">
      <circle cx="32" cy="15" r="6" />
      <circle cx="32" cy="49" r="6" />
      <circle cx="15" cy="32" r="6" />
      <circle cx="49" cy="32" r="6" />
    </g>
  </svg>
);

/* Official UCF logo (transparent cut-out, for dark backgrounds) */
export const Logo = ({ className = '', size = 'sm' }) => (
  <img
    className={className}
    src={size === 'lg' ? '/brand/ucf-logo-640.webp' : '/brand/ucf-logo-240.webp'}
    width={size === 'lg' ? 640 : 240}
    height={size === 'lg' ? 469 : 176}
    alt="Universal Cinema Factory"
    decoding="async"
  />
);

const hash = (s = '') => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7);
const ARTS = ['sun', 'beams', 'arch'];

/** Generated key art. Shows a real image on top when one is provided and loads. */
export function Poster({ title, palette = ['#3a0d1c', '#f2c14e'], image, video, credit, wide = false, className = '' }) {
  const [broken, setBroken] = useState(false);
  const [videoFailed, setVideoFailed] = useState(false);
  const reduce = useReducedMotion();
  const art = ARTS[hash(title) % ARTS.length];
  const showVideo = video && !videoFailed && !reduce;
  return (
    <div className={`poster ${wide ? 'poster--wide' : ''} ${className}`} style={{ '--p1': palette[0], '--p2': palette[1] }}>
      <div className={`poster__art poster__art--${art}`} />
      {image && !broken && <img src={image} alt="" loading="lazy" onError={() => setBroken(true)} />}
      {showVideo && (
        <video className="poster__video" src={video} poster={image} autoPlay muted loop playsInline preload="metadata" aria-hidden="true" tabIndex={-1} onError={() => setVideoFailed(true)} />
      )}
      {(!image || broken) && !showVideo && (
        <>
          <span className="poster__mark">Universal Cinema Factory</span>
          <span className="poster__title">{title}</span>
          {credit && <span className="poster__credit">{credit}</span>}
        </>
      )}
    </div>
  );
}

export function StatusChip({ status }) {
  return (
    <span className={`chip chip--${status}`}>
      <i aria-hidden="true" />
      {STATUS[status]?.label}
    </span>
  );
}

export function FilmCard({ film }) {
  return (
    <Link to={`/films/${film.slug}`} className="film-card">
      <div className="film-card__poster">
        <Poster title={film.title} palette={film.palette} image={film.poster} video={film.posterVideo} credit={film.genre?.join(' / ')} />
        {!film.comingSoon && <StatusChip status={film.status} />}
      </div>
      <div>
        {!film.comingSoon && <h3>{film.title}</h3>}
        <p className="film-card__line">{filmLine(film)}</p>
      </div>
    </Link>
  );
}

export function TitleCard({ item }) {
  return (
    <Link to={`/play/${item.slug}`} className="title-card">
      <div className="title-card__top">
        <Poster title={item.title} palette={item.palette} />
        <span className={`title-card__price ${item.owned ? 'title-card__price--owned' : ''}`}>
          {item.owned ? 'Owned' : inr(item.price)}
        </span>
      </div>
      <div>
        <h4>{item.title}</h4>
        <small>
          {TYPE_LABEL[item.type]}, {item.duration}
        </small>
      </div>
    </Link>
  );
}

/** Accessible modal rendered into <body>; closes on Escape and backdrop click */
export function Modal({ open, onClose, children, label }) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    document.documentElement.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.documentElement.style.overflow = '';
    };
  }, [open, onClose]);
  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div className="modal-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={label}
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.98, opacity: 0 }}
            transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            style={{ width: '100%', display: 'grid', placeItems: 'center' }}
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body
  );
}

export function VideoModal({ video, onClose }) {
  return (
    <Modal open={!!video} onClose={onClose} label={video?.title}>
      {video && (
        <div className="video-modal">
          <div className="video-modal__bar">
            <div>
              <h3>{video.title}</h3>
              {video.filmTitle && <span className="muted">{video.filmTitle}</span>}
            </div>
            <button className="close-btn" onClick={onClose} aria-label="Close video">×</button>
          </div>
          <video src={video.videoUrl} poster={video.thumbnail} controls autoPlay playsInline />
        </div>
      )}
    </Modal>
  );
}

/** Tile picture for a video: its thumbnail, else a frame from the video itself (R2 uploads), else generated art */
export function PreviewImage({ promo }) {
  const [failed, setFailed] = useState(false);
  if (!promo.thumbnail && promo.videoUrl && promo.source === 'r2' && !failed) {
    return (
      <div className="poster poster--wide poster--frame">
        <video src={`${promo.videoUrl}#t=1`} muted playsInline preload="metadata" aria-hidden="true" tabIndex={-1} onError={() => setFailed(true)} />
      </div>
    );
  }
  return <Poster wide title={promo.filmTitle || promo.title} palette={promo.palette} image={promo.thumbnail} />;
}

export function ScreenButton({ promo, onPlay, large }) {
  return (
    <button className="screen-btn" disabled={!!promo.empty} onClick={() => onPlay(promo)} aria-label={promo.empty ? `${promo.title}, coming soon` : `Play ${promo.title}`}>
      <PreviewImage promo={promo} />
      <span className="screen-btn__shade" />
      <span className="screen-btn__label">
        <span>
          {large && <span>{promo.filmTitle}</span>}
          <h3>{promo.title}</h3>
        </span>
        {!promo.empty && <span className="play-ring" aria-hidden="true"><span className="play-dot" /></span>}
      </span>
    </button>
  );
}

export const Loading = () => <p className="muted" style={{ padding: '2rem 0' }}>Loading…</p>;
