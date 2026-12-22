import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform } from 'framer-motion';
import { FilmCard, Poster, ScreenButton, StatusChip, TitleCard, PreviewImage } from './ui.jsx';
import { canPrebook, inr, longDate } from '../lib/format.js';
import { useR2Slots, mergePromoSlots, uniquePromos, isRetiredPromo } from '../lib/r2Media.js';

const EASE = [0.22, 1, 0.36, 1];
const HERO_DURATION_MS = 30000;
const TEASER_DURATION_MS = 15000;
const KIND_LABEL = {
  trailer: 'Official Trailer',
  teaser: 'Official Teaser',
  'first-look': 'First Look',
  announcement: 'Launch Announcement',
  making: 'On Set Preview',
};
const KIND_PRIORITY = {
  trailer: 0,
  teaser: 1,
  'first-look': 2,
  announcement: 3,
  making: 4,
};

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

/* ---------------- Hero: studio screen (30s) + teaser/trailer launch stage (15s each) ---------------- */
export function Hero({ film, films = [], promos = [], onPlayPromo, paused = false }) {
  const ref = useRef(null);
  const videoRef = useRef(null);
  const heroCopyRef = useRef(null);
  const elapsedRef = useRef(0);
  const reduce = useReducedMotion();
  const [delay] = useState(() => (sessionStorage.getItem('ucf-leader') ? 0.15 : 2.35));
  const [leaderDone, setLeaderDone] = useState(() => Boolean(sessionStorage.getItem('ucf-leader')));
  const [mode, setMode] = useState('studio');
  const [teaserIndex, setTeaserIndex] = useState(0);
  const [elapsed, setElapsed] = useState(0);
  const [userPaused, setUserPaused] = useState(false);
  const [muted, setMuted] = useState(true);

  const { scrollYProgress: p } = useScroll({ target: ref, offset: ['start start', 'end end'] });
  const bar = useTransform(p, [0, 1], ['6vh', '19vh']);
  const scale = useTransform(p, [0, 1], [1, 1.16]);
  const copyO = useTransform(p, [0.45, 0.95], [1, 0]);
  const homeSlots = useR2Slots('home', ['main-teaser', '01', '02', '03', '04']);
  const studio = homeSlots[0];
  // A film pinned to follow the Studio video never takes over the Studio slot itself
  const originalPromo = film?.heroFirst ? undefined : film?.promos?.find(item => !isRetiredPromo(item, film.title));
  const promo = studio?.videoUrl ? { ...originalPromo, title: originalPromo?.title || 'Main teaser', videoUrl: studio.videoUrl, thumbnail: studio.thumbnail || originalPromo?.thumbnail } : originalPromo;

  const launchPromos = useMemo(() => {
    const filmMap = Object.fromEntries(films.map((f) => [f.slug, f]));
    const original = promos
      .filter((item) => item.videoUrl && !isRetiredPromo(item))
      .map((item) => ({ ...item, film: filmMap[item.filmSlug] }))
      .sort((a, b) => (KIND_PRIORITY[a.kind] ?? 5) - (KIND_PRIORITY[b.kind] ?? 5));
    // Films marked heroFirst play straight after the Studio video, ahead of everything else
    const pinned = original.filter(item => item.film?.heroFirst);
    const rest = original.filter(item => !item.film?.heroFirst);
    const uploads = rest.filter(item => item.source === 'r2');
    const catalogue = rest.filter(item => item.source !== 'r2');
    return uniquePromos([...pinned, ...uploads, ...mergePromoSlots(catalogue, homeSlots.slice(1), 'Teaser')]).filter(item => !isRetiredPromo(item));
  }, [films, promos, homeSlots]);

  const safeIndex = launchPromos.length ? teaserIndex % launchPromos.length : 0;
  const activeLaunch = launchPromos[safeIndex];
  const isLaunch = mode === 'launch' && Boolean(activeLaunch);

  // Fit the larger Studio headline to the actual remaining grid row, rather
  // than assuming a viewport width guarantees sufficient vertical space.
  // Measurements use layout dimensions, unaffected by the entrance animation.
  useLayoutEffect(() => {
    const el = heroCopyRef.current;
    if (!el) return;
    let frame = 0;
    let active = true;
    const fit = () => {
      frame = 0;
      if (!active) return;
      const studio = el.querySelector('.hero__studio');
      const title = studio?.querySelector('.hero__title');
      if (!title || !el.clientWidth || !el.clientHeight) return;
      title.style.removeProperty('font-size');
      const target = Math.floor(parseFloat(getComputedStyle(title).fontSize));
      if (!Number.isFinite(target)) return;
      const lines = [...title.querySelectorAll('.line')];
      const fits = (size) => {
        title.style.fontSize = size + 'px';
        return studio.offsetHeight <= el.clientHeight - 8 && lines.every(line => {
          const glyph = line.firstElementChild;
          const style = getComputedStyle(line);
          const available = line.clientWidth - parseFloat(style.paddingLeft || '0') - parseFloat(style.paddingRight || '0');
          return !glyph || glyph.offsetWidth <= available - 2;
        });
      };
      if (fits(target)) return;
      // On an unusually short screen keep a readable minimum, with the
      // existing internal-scroll fallback preserving access to every CTA.
      let lo = Math.min(32, target);
      let hi = target;
      while (hi - lo > 1) {
        const mid = Math.floor((lo + hi) / 2);
        if (fits(mid)) lo = mid;
        else hi = mid;
      }
      title.style.fontSize = lo + 'px';
    };
    const schedule = () => {
      if (!active || frame) return;
      frame = requestAnimationFrame(fit);
    };
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    const observe = () => {
      observer?.disconnect();
      observer?.observe(el);
      const sub = el.querySelector('.hero__studio .hero__sub');
      if (sub) observer?.observe(sub);
      schedule();
    };
    const mutation = new MutationObserver(observe);
    mutation.observe(el, { childList: true });
    window.addEventListener('resize', schedule);
    observe();
    if (frame) cancelAnimationFrame(frame);
    fit();
    document.fonts?.ready.then(schedule);
    return () => {
      active = false;
      if (frame) cancelAnimationFrame(frame);
      observer?.disconnect();
      mutation.disconnect();
      window.removeEventListener('resize', schedule);
    };
  }, []);

  // Let normal wheel scrolling reach Lenis unless the copy actually overflows.
  // Very short viewports retain access to all buttons using native inner scrolling.
  useEffect(() => {
    const el = heroCopyRef.current;
    if (!el) return;
    const check = () => {
      if (el.scrollHeight > el.clientHeight + 2) el.setAttribute('data-lenis-prevent', '');
      else el.removeAttribute('data-lenis-prevent');
    };
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(check) : null;
    const observe = () => {
      observer?.disconnect();
      observer?.observe(el);
      for (const child of el.children) observer?.observe(child);
      check();
    };
    const mutation = new MutationObserver(observe);
    mutation.observe(el, { childList: true });
    window.addEventListener('resize', check);
    observe();
    return () => {
      observer?.disconnect();
      mutation.disconnect();
      window.removeEventListener('resize', check);
      el.removeAttribute('data-lenis-prevent');
    };
  }, []);

  useEffect(() => {
    if (leaderDone) return;
    const t = setTimeout(() => setLeaderDone(true), 2350);
    return () => clearTimeout(t);
  }, [leaderDone]);

  useEffect(() => {
    if (!leaderDone || !launchPromos.length || paused || userPaused) return;
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      const dt = Math.min(now - last, 500);
      last = now;
      const duration = mode === 'studio' ? HERO_DURATION_MS : TEASER_DURATION_MS;
      const next = elapsedRef.current + dt;
      if (next >= duration) {
        elapsedRef.current = 0;
        setElapsed(0);
        if (mode === 'studio') {
          setMode('launch');
          setTeaserIndex(0);
        } else if (safeIndex + 1 < launchPromos.length) {
          setTeaserIndex(safeIndex + 1);
        } else {
          setMode('studio');
          setTeaserIndex(0);
        }
      } else {
        elapsedRef.current = next;
        setElapsed(next);
      }
    }, 100);
    return () => clearInterval(id);
  }, [leaderDone, launchPromos.length, paused, userPaused, mode, safeIndex]);

  useEffect(() => {
    if (!isLaunch || !videoRef.current) return;
    const el = videoRef.current;
    el.currentTime = 0;
    const playPromise = el.play();
    if (playPromise && typeof playPromise.catch === 'function') {
      playPromise.catch(() => {
        if (!muted) {
          setMuted(true);
          el.muted = true;
          el.play().catch(() => {});
        }
      });
    }
  }, [isLaunch, activeLaunch?.videoUrl, safeIndex, muted]);

  const selectMode = (nextMode) => {
    if (nextMode === 'launch' && !launchPromos.length) return;
    elapsedRef.current = 0;
    setElapsed(0);
    if (nextMode === 'launch') setTeaserIndex(0);
    setMode(nextMode);
  };

  const selectTeaser = (index) => {
    elapsedRef.current = 0;
    setElapsed(0);
    setMode('launch');
    setTeaserIndex(index);
  };

  const activeDuration = isLaunch ? TEASER_DURATION_MS : HERO_DURATION_MS;
  const progress = Math.min(1, Math.max(0, elapsed / activeDuration));
  const remainingSec = Math.max(1, Math.ceil((activeDuration - elapsed) / 1000));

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
    <section className="hero" ref={ref} aria-label={isLaunch ? 'Latest teaser and trailer launch' : 'Universal Cinema Factory'}>
      <div className="hero__stage">
        <motion.div className="hero__screen" style={reduce ? undefined : { scale }}>
          <AnimatePresence mode="sync">
            {isLaunch ? (
              <motion.video
                key={`launch-${activeLaunch.id || safeIndex}`}
                ref={videoRef}
                src={activeLaunch.videoUrl}
                poster={activeLaunch.thumbnail}
                autoPlay
                muted={muted}
                loop
                playsInline
                preload="auto"
                initial={reduce ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={reduce ? undefined : { opacity: 0 }}
                transition={{ duration: 0.55, ease: EASE }}
              />
            ) : promo ? (
              <motion.video
                key="studio-hero-video"
                src={promo.videoUrl}
                poster={promo.thumbnail}
                autoPlay
                muted
                loop
                playsInline
                preload="metadata"
                initial={reduce ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={reduce ? undefined : { opacity: 0 }}
                transition={{ duration: 0.55, ease: EASE }}
              />
            ) : (
              <div className="hero__fallback" />
            )}
          </AnimatePresence>
          <div className="hero__shade" />
        </motion.div>
        <motion.div className="hero__bar hero__bar--top" style={{ height: bar }} />
        <motion.div className="hero__bar hero__bar--bottom" style={{ height: bar }} />

        {launchPromos.length > 0 && (
          <div className="hero__topbar">
            <div className="hero__switcher" role="tablist" aria-label="Hero showcase mode">
              <button
                type="button"
                role="tab"
                aria-selected={!isLaunch}
                className={`hero__tab ${!isLaunch ? 'hero__tab--active' : ''}`}
                onClick={() => selectMode('studio')}
              >
                <span>01 Studio</span>
                {!isLaunch && <span className="hero__tab-bar" style={{ transform: `scaleX(${progress})` }} />}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={isLaunch}
                className={`hero__tab ${isLaunch ? 'hero__tab--active' : ''}`}
                onClick={() => selectMode('launch')}
              >
                <span>02 Latest Teaser Launch</span>
                {isLaunch && <span className="hero__tab-bar" style={{ transform: `scaleX(${progress})` }} />}
              </button>
            </div>

            <div className="hero__meta">
              {isLaunch ? (
                <>
                  <span className="chip chip--shooting">
                    <i aria-hidden="true" />
                    Teaser {safeIndex + 1}/{launchPromos.length} · {remainingSec}s
                  </span>
                  <button
                    type="button"
                    className="hero__ctrl"
                    onClick={() => setMuted((m) => !m)}
                    aria-label={muted ? 'Unmute teaser video' : 'Mute teaser video'}
                  >
                    {muted ? 'Unmute' : 'Mute'}
                  </button>
                  <button
                    type="button"
                    className="hero__ctrl"
                    onClick={() => setUserPaused((v) => !v)}
                  >
                    {userPaused ? 'Resume' : 'Pause'}
                  </button>
                </>
              ) : (
                <>
                  {promo?.videoUrl && (
                    <span className="chip hero__desktop-chip">
                      <i aria-hidden="true" />
                      Playing: {promo?.title}{originalPromo && film?.title ? ', ' + film.title : ''}
                    </span>
                  )}
                  <button
                    type="button"
                    className="hero__ctrl"
                    onClick={() => selectMode('launch')}
                  >
                    Teaser launch in {remainingSec}s →
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {!launchPromos.length && promo?.videoUrl && (
          <motion.div className="hero__reel" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: delay + 0.8 }}>
            <span className="chip"><i aria-hidden="true" />Playing: {promo?.title}, {film.title}</span>
          </motion.div>
        )}

        <motion.div className="hero__copy" ref={heroCopyRef} style={reduce ? undefined : { opacity: copyO }}>
          <AnimatePresence mode="wait">
            {isLaunch ? (
              <motion.div
                key={`launch-copy-${activeLaunch.id || safeIndex}`}
                className="hero__launch"
                initial={reduce ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                exit={reduce ? undefined : { opacity: 0, y: -12 }}
                transition={{ duration: 0.45, ease: EASE }}
              >
                <div className="hero__launch-tags">
                  <span className="chip chip--shooting">
                    <i aria-hidden="true" />
                    {KIND_LABEL[activeLaunch.kind] || 'New Launch'}
                  </span>
                  {activeLaunch.film?.status && <StatusChip status={activeLaunch.film.status} />}
                </div>
                <h2 className="hero__launch-title">{activeLaunch.filmTitle}</h2>
                <div className="hero__sub">
                  <p>
                    <strong>{activeLaunch.title}</strong>
                    {activeLaunch.film?.tagline ? ` — ${activeLaunch.film.tagline}` : ''}
                  </p>
                  <div className="hero__ctas">
                    <button
                      type="button"
                      className="btn btn--bulb"
                      onClick={() => onPlayPromo?.(activeLaunch)}
                    >
                      <span className="play-dot" aria-hidden="true" />
                      Watch full video
                    </button>
                    {activeLaunch.filmSlug && <Link to={`/films/${activeLaunch.filmSlug}`} className="btn">
                      {activeLaunch.film?.prebookOpen ? 'Pre-book for ₹100' : 'Explore film'}
                    </Link>}
                  </div>
                </div>
                <div className="hero__queue" role="list" aria-label="Latest teasers and trailers">
                  {launchPromos.map((item, idx) => {
                    const active = idx === safeIndex;
                    return (
                      <button
                        key={item.id || idx}
                        type="button"
                        role="listitem"
                        className={`hero__qitem ${active ? 'hero__qitem--active' : ''}`}
                        onClick={() => selectTeaser(idx)}
                      >
                        <span className="hero__qnum">{String(idx + 1).padStart(2, '0')}</span>
                        <span className="hero__qtext">
                          <strong>{item.filmTitle}</strong>
                          <small>{item.title}</small>
                        </span>
                        {active && (
                          <span className="hero__qprog" style={{ transform: `scaleX(${progress})` }} />
                        )}
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            ) : (
              <motion.div
                key="studio-copy"
                className="hero__studio"
                initial={reduce ? false : { opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={reduce ? undefined : { opacity: 0 }}
                transition={{ duration: 0.4, ease: EASE }}
              >
                <h1 className="hero__title">
                  {line('Universal', 0)}
                  {line('Cinema', 1)}
                  {line('Factory', 2)}
                </h1>
                <motion.div className="hero__sub" initial={reduce ? false : { opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.9, ease: EASE, delay: delay + 0.55 }}>
                  <p>Films made in Kerala for every screen. Pre-book our next film while it is still being shot.</p>
                  <div className="hero__ctas">
                    <Link to="/prebook" className="btn btn--bulb">Pre-book for ₹100</Link>
                    <Link to="/promos" className="btn"><span className="play-dot" aria-hidden="true" />Watch promos</Link>
                  </div>
                </motion.div>
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
        <span className="hero__scrollcue" aria-hidden="true">Scroll</span>
      </div>
    </section>
  );
}

/* ---------------- Marquee board with bulbs ---------------- */
export function MarqueeBoard({ films }) {
  const items = films.map((f) => {
    if (f.statusLine) return [f.title, f.statusLine.charAt(0).toLowerCase() + f.statusLine.slice(1)];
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
  const main = promos[Math.min(active, promos.length - 1)];
  return (
    <div className="promo-feature">
      <ScreenButton promo={main} onPlay={onPlay} large />
      <div className="promo-list">
        {promos.map((p, i) => (
          <button key={p.id || i} className="promo-row" aria-current={i === active} disabled={!!p.empty} onClick={() => (i === active ? onPlay(p) : setActive(i))}>
            <span className="thumb"><PreviewImage promo={p} /></span>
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
      {pricing.play && !pricing.play.launched && (
        <p className="muted" style={{ margin: 0, padding: '1rem 1.4rem' }}>
          Pre-launch price. Every title goes to {inr(pricing.play.launchPrice)} {pricing.play.launchAt ? `on ${longDate(pricing.play.launchAt)}` : 'at launch'}.
        </p>
      )}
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
  { year: 2010, title: 'A room above a printing press', text: 'Universal Cinema Factory starts in Kerala with three people and one camera.' },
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
