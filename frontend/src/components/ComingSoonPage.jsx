import { useEffect, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { usePricing } from '../lib/usePricing.js';
import { canPrebook, inr } from '../lib/format.js';
import { whatsappLink } from '../lib/watchCodes.js';
import { VideoModal } from './ui.jsx';
import { WhatsAppIcon } from './PayCodeModal.jsx';
import PrebookPay from './PrebookPay.jsx';

const EASE = [0.22, 1, 0.36, 1];

function useCountdown(target) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!target) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [target]);
  if (!target) return null;
  const ms = new Date(target).getTime() - now;
  if (Number.isNaN(ms) || ms <= 0) return null;
  const s = Math.floor(ms / 1000);
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60 };
}

/** Full-screen teaser page shown instead of the film page while a film is kept under wraps */
export default function ComingSoonPage({ film }) {
  const pricing = usePricing();
  const reduce = useReducedMotion();
  const [video, setVideo] = useState(null);
  const [booking, setBooking] = useState(false);
  const left = useCountdown(film.launchAt);
  const promo = film.promos?.[0];
  const letters = (word, delay) =>
    word.split('').map((ch, i) => (
      <motion.span
        key={i}
        style={{ display: 'inline-block' }}
        initial={reduce ? false : { y: '110%', opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        transition={{ duration: 0.9, ease: EASE, delay: delay + i * 0.06 }}
      >
        {ch}
      </motion.span>
    ));
  const pad = (n) => String(n).padStart(2, '0');

  return (
    <section className="soon" aria-labelledby="soon-title">
      <div className="soon__curtain" aria-hidden="true">
        {film.backdrop && <img src={film.backdrop} alt="" />}
      </div>
      <div className="soon__beam" aria-hidden="true" />

      <div className="soon__inner">
        <motion.p className="soon__presents" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 1, delay: 0.2 }}>
          Universal Cinema Factory presents
        </motion.p>

        <h1 id="soon-title" className="soon__title">
          <span className="soon__line">{letters('Coming', 0.35)}</span>
          <span className="soon__line soon__line--amber">{letters('Soon', 0.75)}</span>
        </h1>

        <motion.div className="soon__meta" initial={reduce ? false : { opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: 1.15 }}>
          {film.statusLine && <span className="soon__when"><i aria-hidden="true" />{film.statusLine}</span>}
          {film.tagline && <p className="soon__tag">{film.tagline}</p>}

          {left && (
            <div className="soon__count" role="timer" aria-label="Time until launch">
              {[['Days', left.d], ['Hours', left.h], ['Minutes', left.m], ['Seconds', left.s]].map(([l, v]) => (
                <div key={l}><b>{pad(v)}</b><span>{l}</span></div>
              ))}
            </div>
          )}

          <div className="soon__actions">
            {promo && (
              <button className="btn btn--bulb" onClick={() => setVideo({ ...promo, filmTitle: 'Coming Soon' })}>
                <span className="play-dot" aria-hidden="true" />Watch the teaser
              </button>
            )}
            <a
              className="btn"
              href={whatsappLink(pricing.whatsapp, 'Hi Universal Cinema Factory, please notify me on WhatsApp when your new film launches.')}
              target="_blank"
              rel="noopener noreferrer"
            >
              <WhatsAppIcon />Notify me on WhatsApp
            </a>
          </div>
          {canPrebook(film) && (
            <button className="soon__prebook" onClick={() => setBooking(true)}>
              Pre-book now for {inr(pricing.reservation)} and get {pricing.ticketsPerBooking} tickets for {inr(pricing.reservation + pricing.balance)}
            </button>
          )}
        </motion.div>
      </div>

      <VideoModal video={video} onClose={() => setVideo(null)} />
      <PrebookPay film={film} mode="reservation" open={booking} onClose={() => setBooking(false)} />
    </section>
  );
}
