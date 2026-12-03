import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { FilmCard, Poster, ScreenButton, TitleCard } from './ui.jsx';
import { canPrebook, inr, longDate } from '../lib/format.js';

const EASE = [0.22, 1, 0.36, 1];

export const useMedia = (q) => {
  const [m, setM] = useState(() => window.matchMedia(q).matches);
  useEffect(() => {
    const mq = window.matchMedia(q);
    const on = () => setM(mq.matches);
    mq.addEventListener('change', on);
    return () => mq.removeEventListener('change', on);
  }, [q]);
  return m;
};

/* ---------------- Hero: a letterboxed screen that tightens to scope as you scroll ---------------- */
export function Hero({ film }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const [delay] = useState(() => (sessionStorage.getItem('ucf-leader') ? 0.15 : 2.35));
  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const bar = useTransform(p, [0, 1], ['6vh', '19vh']);
  const scale = useTransform(p, [0, 1], [1, 1.16]);
  const copyY = useTransform(p, [0, 0.9], [0, -90]);
  const copyO = useTransform(p, [0.45, 0.95], [1, 0]);
  const promo = film?.promos?.[0];

  const line = (text, i) => (
    <span className="line">
      <motion.span
        initial={reduce ? false : { y: '105%' }}
        animate={{ y: 0 }}
        transition={{ duration: 1.1, ease: EASE, delay: delay + i * 0.12 }}
      >
        {text}
      </motion.span>
    </span>
  );

  return (
    <section className="hero" ref={ref} aria-label="Universal Cinema Factory">
      <div className="hero__stage">
        <motion.div className="hero__screen" style={reduce ? undefined : { scale }}>
          {promo ? (
            <video src={promo.videoUrl} poster={promo.thumbnail} autoPlay muted loop playsInline preload="metadata" />
          ) : (
            <div className="hero__fallback" />
          )}
          <div className="hero__shade" />
        </motion.div>
        <motion.div className="hero__bar hero__bar--top" style={{ height: bar }} />
        <motion.div className="hero__bar hero__bar--bottom" style={{ height: bar }} />

        {film && (
          <motion.div className="hero__reel" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: delay + 0.8 }}>
            <span className="chip"><i aria-hidden="true" />Playing: {promo?.title}, {film.title}</span>
          </motion.div>
        )}

        <motion.div className="hero__copy" style={reduce ? undefined : { y: copyY, opacity: copyO }}>
          <h1 className="hero__title">
            {line('Universal', 0)}
            {line('Cinema', 1)}
            {line('Factory', 2)}
          </h1>
          <motion.div className="hero__sub" initial={reduce ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: delay + 0.55 }}>
            <p>Films made in Kozhikode for every screen. Pre-book our next film while it is still being shot.</p>
            <div className="hero__ctas">
              <Link to="/prebook" className="btn btn--bulb">Pre-book for ₹100</Link>
              <Link to="/promos" className="btn"><span className="play-dot" aria-hidden="true" />Watch promos</Link>
            </div>
          </motion.div>
        </motion.div>
        <span className="hero__scrollcue" aria-hidden="true">Scroll</span>
      </div>
    </section>
  );
}

/* ---------------- Marquee board with bulbs ---------------- */
export function MarqueeBoard({ films }) {
  const items = films.map((f) => {
    if (f.status === 'release_confirmed') return [f.title, `opens ${longDate(f.releaseDate)}`];
    if (f.status === 'shooting') return [f.title, 'is shooting now'];
    if (f.status === 'post_production') return [f.title, 'is in the edit'];
    if (f.status === 'released') return [f.title, 'is in theatres'];
    return [f.title, 'is coming soon'];
  });
  const row = (k) => (
    <div className="board__item" key={k} aria-hidden={k > 0}>
      {items.map(([t, s], i) => (
        <span key={i} style={{ display: 'contents' }}>
          <span><b>{t}</b> {s}</span>
          <span className="board__dot" />
        </span>
      ))}
    </div>
  );
  if (!films.length) return null;
  return (
    <div className="board" role="marquee" aria-label="Studio news">
      <div className="board__track">{[0, 1].map(row)}</div>
    </div>
  );
}

/* ---------------- In production: horizontal reel pinned while scrolling ---------------- */
export function InProduction({ films }) {
  const desktop = useMedia('(min-width: 860px)');
  const reduce = useReducedMotion();
  const pinned = desktop && !reduce;
  const sectionRef = useRef(null);
  const trackRef = useRef(null);
  const [dist, setDist] = useState(0);

  useLayoutEffect(() => {
    if (!pinned || !trackRef.current) return;
    const measure = () => setDist(Math.max(0, trackRef.current.scrollWidth - window.innerWidth));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(trackRef.current);
    window.addEventListener('resize', measure);
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, [pinned, films.length]);

  const { scrollYProgress } = useScroll({ target: sectionRef, offset: ['start start', 'end end'] });
  const x = useTransform(scrollYProgress, [0, 1], [0, -dist]);

  return (
    <section ref={sectionRef} className={`reel ${pinned ? '' : 'reel--static'}`} style={pinned ? { height: `calc(100vh + ${dist}px)` } : undefined} aria-labelledby="inprod">
      <div className="reel__sticky">
        <motion.div ref={trackRef} className="reel__track" style={pinned ? { x } : undefined}>
          <div className="reel__intro">
            <h2 id="inprod">On the floor right now</h2>
            <p>Every film we are making, from announcement to opening day. Pre-booking opens the day cameras roll.</p>
            <Link to="/films" className="btn" style={{ justifySelf: 'start', width: 'fit-content' }}>See all films</Link>
          </div>
          {films.map((f) => <FilmCard key={f.id} film={f} />)}
        </motion.div>
      </div>
    </section>
  );
}

/* ---------------- Pre-booking: the twelve-stub ticket ---------------- */
export function TicketExplainer({ pricing, compact = false }) {
  const ref = useRef(null);
  const reduce = useReducedMotion();
  const total = pricing.ticketsPerBooking || 12;
  const [lit, setLit] = useState(reduce ? total : 0);
  const { scrollYProgress } = useScroll({ target: ref, offset: ['start 85%', 'center 45%'] });
  useMotionValueEvent(scrollYProgress, 'change', (v) => !reduce && setLit(Math.round(Math.min(1, Math.max(0, v)) * total)));
  const sum = pricing.reservation + pricing.balance;

  return (
    <div className="prebook__pin">
      {!compact && (
        <div className="section-head section-head--split">
          <h2>Back the film early. Watch it twelve times.</h2>
          <p>
            Reserve your place with {inr(pricing.reservation)} while the film is being shot. When we announce the release date, pay the
            remaining {inr(pricing.balance)} and get {total} tickets to use at any partner theatre near you.
          </p>
        </div>
      )}
      <ol className="steps">
        <li>
          <h3>Reserve for {inr(pricing.reservation)}</h3>
          <p>Open as soon as filming starts. Your reservation is saved to your account.</p>
        </li>
        <li>
          <h3>Pay {inr(pricing.balance)} at release</h3>
          <p>We tell you the release date. Pay the balance any time before the film opens.</p>
        </li>
        <li>
          <h3>Use {total} tickets</h3>
          <p>Each ticket has its own code. Show it at a partner theatre, one ticket per seat.</p>
        </li>
      </ol>

      <div className="ticket" ref={ref}>
        <div className="ticket__main">
          <span className="ticket__brand">Universal Cinema Factory pre-booking pass</span>
          <div className="ticket__price">
            {inr(sum)}
            <small>for {total} tickets, about {inr(Math.round(sum / total))} a seat</small>
          </div>
          <div className="ticket__split">
            <span><b>{inr(pricing.reservation)}</b>while shooting</span>
            <span><b>{inr(pricing.balance)}</b>when the date is set</span>
          </div>
        </div>
        <div className="ticket__stubs" aria-label={`${total} tickets`}>
          {Array.from({ length: total }, (_, i) => (
            <div key={i} className={`stub ${i < lit ? 'stub--on' : ''}`} style={{ '--tilt': `${((i * 7) % 5) - 2}deg` }}>
              <span>Admit one</span>
              <b>{String(i + 1).padStart(2, '0')}</b>
            </div>
          ))}
        </div>
      </div>
      <p className="ticket__note">Tickets are valid for this film only, at any partner theatre during its theatrical run.</p>
    </div>
  );
}

/* ---------------- Promos ---------------- */
export function PromoFeature({ promos, onPlay }) {
  const [active, setActive] = useState(0);
  if (!promos.length) return null;
  const main = promos[active];
  return (
    <div className="promo-feature">
      <ScreenButton promo={main} onPlay={onPlay} large />
      <div className="promo-list">
        {promos.slice(0, 5).map((p, i) => (
          <button key={p.id || i} className="promo-row" aria-current={i === active} onClick={() => (i === active ? onPlay(p) : setActive(i))}>
            <span className="thumb"><Poster wide title={p.filmTitle} palette={p.palette} image={p.thumbnail} /></span>
            <span>
              <strong>{p.title}</strong>
              <small>{p.filmTitle}</small>
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ---------------- UCF Play rate card ---------------- */
export function RateCard({ pricing }) {
  const rows = [
    ['Short film', pricing.content.short, 'One short, watch it as often as you like.'],
    ['Feature film', pricing.content.film, 'A full-length film from our catalogue.'],
    ['Web series', pricing.content.series, 'Every episode of the series, one price.'],
  ];
  return (
    <div className="ratecard">
      {rows.map(([name, price, note]) => (
        <div className="ratecard__row" key={name}>
          <h3>{name}</h3>
          <span className="ratecard__price">{inr(price)}</span>
          <p>{note}</p>
        </div>
      ))}
    </div>
  );
}

export function PlayShelf({ items }) {
  return (
    <div className="title-row">
      {items.map((c) => <TitleCard key={c.id} item={c} />)}
    </div>
  );
}

/* ---------------- Legacy ---------------- */
export const MILESTONES = [
  { year: 2010, title: 'A room above a printing press', text: 'Universal Cinema Factory starts in Kozhikode with three people and one camera.' },
  { year: 2012, title: 'First feature', text: 'Our first film opens in 40 theatres across Kerala.' },
  { year: 2019, title: 'State recognition', text: 'Our crew is honoured at the state film awards.' },
  { year: 2023, title: 'Salt & Saffron', text: 'Our biggest release so far, now streaming on UCF Play.' },
  { year: 2026, title: 'UCF Play and pre-booking', text: 'Audiences can back our films while we shoot them.' },
];

export function Timeline() {
  return (
    <ol className="timeline">
      {MILESTONES.map((m) => (
        <li key={m.year}>
          <time>{m.year}</time>
          <div>
            <h4>{m.title}</h4>
            <p>{m.text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}

export function Still({ item, onOpen }) {
  const [broken, setBroken] = useState(false);
  return (
    <button className="still" onClick={() => onOpen?.(item)} aria-label={`${item.title}, ${item.year}`}>
      {!broken && <img src={item.image} alt={item.caption || item.title} loading="lazy" onError={() => setBroken(true)} />}
      <span className="still__cap"><b>{item.title}</b>{item.year}</span>
    </button>
  );
}

export const openFilms = (films) => films.filter(canPrebook);
