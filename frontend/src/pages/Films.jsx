import { useEffect, useState } from 'react';
import { Link, Navigate, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { usePricing } from '../lib/usePricing.js';
import { STAGES, STATUS, canPrebook, inr, longDate } from '../lib/format.js';
import { FilmCard, Loading, Poster, PreviewImage, ScreenButton, StatusChip, VideoModal } from '../components/ui.jsx';
import { TicketExplainer } from '../components/sections.jsx';
import PrebookPay from '../components/PrebookPay.jsx';
import ComingSoonPage from '../components/ComingSoonPage.jsx';
import { useR2Promos } from '../lib/r2Media.js';
import R2VideoSection from '../components/R2VideoSection.jsx';
import '../styles/promos-page.css';

export function FilmsPage() {
  const [films, setFilms] = useState(null);
  useEffect(() => { api.films().then(setFilms); }, []);
  return (
    <div className="page-top section">
      <div className="wrap">
        <h1 className="page-title">Films</h1>
        <p className="muted" style={{ fontSize: 'var(--t-md)', marginBottom: '3rem' }}>Everything we have announced, are shooting, or are about to release.</p>
        <R2VideoSection section="films" positions={4} title="Film previews" />
        {!films ? <Loading /> : (
          <div className="title-grid" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(min(100%, 280px), 1fr))' }}>
            {films.map((f) => <FilmCard key={f.id} film={f} />)}
          </div>
        )}
      </div>
    </div>
  );
}

/** The booking panel shown beside a film. Handles every stage of the film's life. */
export function BookCard({ film }) {
  const pricing = usePricing();
  const navigate = useNavigate();
  const [mode, setMode] = useState(null); // reservation | full | code
  const total = pricing.reservation + pricing.balance;
  const pay = (
    <PrebookPay film={film} mode={mode} open={!!mode} onClose={() => setMode(null)} onDone={() => navigate('/account')} />
  );

  if (film.status === 'announced' || !film.prebookOpen) {
    return (
      <aside className="book-card">
        <h3>Pre-booking opens when filming starts</h3>
        <p style={{ margin: 0 }}>Watch the promos for now. We open reservations at {inr(pricing.reservation)} on the first day of the shoot.</p>
      </aside>
    );
  }
  if (film.status === 'released') {
    return (
      <aside className="book-card">
        <h3>In theatres now</h3>
        <p style={{ margin: 0 }}>Pre-booking has closed. If you pre-booked, your tickets are in your account.</p>
        <Link to="/account" className="btn btn--light">My tickets</Link>
      </aside>
    );
  }

  const dated = film.status === 'release_confirmed';
  return (
    <aside className="book-card" aria-label="Pre-book this film">
      <h3>Pre-book {film.comingSoon ? 'our next film' : film.title}</h3>
      <div className="book-card__row"><span>Reserve now</span><b>{inr(pricing.reservation)}</b></div>
      <div className="book-card__row"><span>{dated ? `Balance, before ${longDate(film.releaseDate)}` : 'Balance, when the date is set'}</span><b>{inr(pricing.balance)}</b></div>
      <hr />
      <div className="book-card__row"><span>You get</span><b>{pricing.ticketsPerBooking} tickets</b></div>
      <button className="btn btn--light btn--block" onClick={() => setMode('reservation')}>
        Reserve for {inr(pricing.reservation)}
      </button>
      {dated && (
        <button className="btn btn--bulb btn--block" onClick={() => setMode('full')}>
          Pay {inr(total)} now and get {pricing.ticketsPerBooking} tickets
        </button>
      )}
      <button className="btn btn--ghost btn--block" onClick={() => setMode('code')}>I have a booking code</button>
      <small>{pricing.payOnline ? 'Pay by UPI, card, netbanking or wallet.' : 'Pay on WhatsApp by UPI.'} {film.bookingsCount ? `${film.bookingsCount.toLocaleString('en-IN')} people have pre-booked. ` : ''}Tickets work at any partner theatre near you.</small>
      {pay}
    </aside>
  );
}

const RENAMED = { 'ninth-reel': 'premadavanam', 'monsoon-ledger': 'sardar-modi', 'kalari-nights': '3k-krishna-kuchela-kamsa', 'the-last-ferry-to-beypore': 'amma-return', 'coming-soon': 'amma-return' };

export function FilmPage() {
  const { slug } = useParams();
  if (RENAMED[slug]) return <Navigate to={`/films/${RENAMED[slug]}`} replace />;
  return <FilmDetail slug={slug} />;
}

function FilmDetail({ slug }) {
  const [film, setFilm] = useState(null);
  const [error, setError] = useState('');
  const [video, setVideo] = useState(null);
  useEffect(() => { api.film(slug).then(setFilm).catch((e) => setError(e.message)); }, [slug]);
  if (error) return <div className="page-top section wrap"><h1 className="page-title">Not found</h1><p>{error}</p><Link className="btn" to="/films">See all films</Link></div>;
  if (!film) return <div className="page-top wrap"><Loading /></div>;
  if (film.comingSoon) return <ComingSoonPage film={film} />;
  const stageIndex = STAGES.indexOf(film.status);

  return (
    <>
      <section className="film-hero">
        <div className="film-hero__bg"><Poster title={film.title} palette={film.palette} image={film.backdrop} video={film.backdropVideo} /></div>
        <div className="wrap">
          <StatusChip status={film.status} />
          <h1>{film.title}</h1>
          <p className="film-hero__tag">{film.tagline}</p>
          <div style={{ display: 'flex', gap: '0.75rem', flexWrap: 'wrap', marginTop: '1.5rem' }}>
            {film.promos?.[0] && (
              <button className="btn btn--light" onClick={() => setVideo({ ...film.promos[0], filmTitle: film.title })}>
                <span className="play-dot" aria-hidden="true" />Play {film.promos[0].title.toLowerCase()}
              </button>
            )}
            {canPrebook(film) && <a href="#book" className="btn btn--bulb">Pre-book</a>}
          </div>
        </div>
      </section>

      <section className="section" style={{ paddingTop: '3rem' }}>
        <div className="wrap film-body">
          <div>
            <p style={{ fontSize: 'var(--t-md)' }}>{film.synopsis}</p>
            <dl className="facts">
              <div><dt>Director</dt><dd>{film.director}</dd></div>
              <div><dt>Cast</dt><dd>{film.cast?.join(', ')}</dd></div>
              <div><dt>Genre</dt><dd>{film.genre?.join(', ')}</dd></div>
              <div><dt>Language</dt><dd>{film.language}</dd></div>
              {film.releaseDate && <div><dt>Release</dt><dd>{longDate(film.releaseDate)}</dd></div>}
            </dl>
            <h3 style={{ fontSize: 'var(--t-lg)' }}>Where the film is now</h3>
            <ol className="stages">
              {STAGES.map((s, i) => (
                <li key={s} className={i < stageIndex ? 'done' : i === stageIndex ? 'now' : ''}>{STATUS[s].label}</li>
              ))}
            </ol>
            {film.promos?.length > 0 && (
              <>
                <h3 style={{ fontSize: 'var(--t-lg)', marginBottom: '1.25rem' }}>Promos</h3>
                <div className="promo-grid">
                  {film.promos.map((p, i) => (
                    <ScreenButton key={i} promo={{ ...p, filmTitle: film.title, palette: film.palette }} onPlay={setVideo} />
                  ))}
                </div>
              </>
            )}
          </div>
          <div id="book"><BookCard film={film} /></div>
        </div>
      </section>
      <VideoModal video={video} onClose={() => setVideo(null)} />
    </>
  );
}

export function PrebookPage() {
  const [films, setFilms] = useState(null);
  const pricing = usePricing();
  useEffect(() => { api.films().then(setFilms); }, []);
  const open = (films || []).filter(canPrebook);
  const soon = (films || []).filter((f) => f.status === 'announced');

  return (
    <div className="page-top">
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <h1 className="page-title">Pre-book</h1>
          <TicketExplainer pricing={pricing} compact />
          <R2VideoSection section="pre-book" positions={4} title="Pre-book previews" />
        </div>
      </section>
      <section className="section" style={{ background: 'var(--velvet-deep)' }}>
        <div className="wrap">
          <div className="section-head"><h2>Open for pre-booking</h2></div>
          {!films ? <Loading /> : open.length === 0 ? (
            <div className="empty"><p>No film is open for pre-booking right now. Pre-booking opens on the first day of every shoot.</p></div>
          ) : (
            <div className="stack" style={{ gap: '3rem' }}>
              {open.map((f) => (
                <div key={f.id} className="film-body" style={{ alignItems: 'center' }}>
                  <Link to={`/films/${f.slug}`} style={{ display: 'grid', gridTemplateColumns: 'minmax(120px, 200px) 1fr', gap: '1.5rem', alignItems: 'end' }}>
                    <Poster title={f.title} palette={f.palette} image={f.poster} />
                    <div>
                      <StatusChip status={f.status} />
                      <h3 style={{ margin: '0.75rem 0 0.5rem' }}>{f.title}</h3>
                      <p className="muted" style={{ margin: 0 }}>{f.tagline}</p>
                    </div>
                  </Link>
                  <BookCard film={f} />
                </div>
              ))}
            </div>
          )}
          {soon.length > 0 && (
            <p className="muted" style={{ marginTop: '3rem' }}>
              Coming next: {soon.map((f) => f.title).join(', ')}. Pre-booking opens when filming starts.
            </p>
          )}
        </div>
      </section>
      <section className="section">
        <div className="wrap">
          <div className="section-head"><h2>Questions</h2></div>
          <dl className="stack" style={{ maxWidth: '70ch' }}>
            {[
              ['What happens to my ₹100 if I never pay the balance?', 'Your reservation stays open until the film releases. If you do not pay the balance by then, the reservation lapses. Check the refund terms in your account before you book.'],
              ['Which theatres accept the tickets?', 'Any partner theatre showing the film. The list is published with the release date.'],
              ['Can I use all 12 tickets at once?', 'Yes. Bring friends and family and show one code per seat, or use them across several shows.'],
              ['Can I book more than once?', 'Yes. Each booking gives you another set of 12 tickets.'],
            ].map(([q, a]) => (
              <div key={q} style={{ borderTop: '1px solid var(--light-faint)', paddingTop: '1rem' }}>
                <dt style={{ fontWeight: 600, marginBottom: '0.35rem' }}>{q}</dt>
                <dd className="muted" style={{ margin: 0 }}>{a}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>
    </div>
  );
}

const promoKey = p => p.id || p.videoUrl;
const promoKind = { teaser: 'Teaser', trailer: 'Trailer', 'first-look': 'First look', announcement: 'Announcement', making: 'On set preview' };

export function PromosPage() {
  const [promos, setPromos] = useState(null);
  const [film, setFilm] = useState('all');
  const [selected, setSelected] = useState(null);
  const [video, setVideo] = useState(null);
  useEffect(() => { api.promos().then(setPromos).catch(() => setPromos([])); }, []);
  const displayPromos = useR2Promos(promos || []).filter(p => p.videoUrl && !p.empty);
  const films = [...new Set(displayPromos.map(p => p.filmTitle).filter(Boolean))];
  const shown = displayPromos.filter(p => film === 'all' || p.filmTitle === film);
  const main = shown.find(p => promoKey(p) === selected) || shown[0];
  return (
    <div className="page-top trailers-page">
      <div className="wrap">
        <header className="trailers-page__head">
          <div><h1 className="trailers-page__title">Trailers</h1><p className="muted">First looks, teasers and trailers.</p></div>
          {films.length > 1 && <label className="trailers-page__filter">Browse by film
            <select value={film} onChange={e=>{setFilm(e.target.value);setSelected(null);}}>
              <option value="all">All films</option>
              {films.map(f=><option key={f} value={f}>{f}</option>)}
            </select>
          </label>}
        </header>
        {!main ? (!promos ? <Loading /> : <p className="muted">No trailers in this selection.</p>) : (
          <div className="trailers-page__showcase">
            <section className="trailers-page__featured" aria-label="Featured trailer">
              <ScreenButton key={promoKey(main)} promo={main} onPlay={setVideo} large />
              <div className="trailers-page__featured-meta">
                <div><span className="trailers-page__eyebrow">{promoKind[main.kind] || 'Promo'}</span>
                  <h2>{main.title}</h2><p className="muted">{main.filmTitle || 'Universal Cinema Factory'}</p></div>
                <button type="button" className="btn btn--bulb btn--sm" onClick={()=>setVideo(main)}><span className="play-dot" aria-hidden="true"/>Watch now</button>
              </div>
              {main.filmSlug && <Link to={`/films/${main.filmSlug}`} className="trailers-page__film-link">Explore film ↗</Link>}
            </section>
            <aside className="trailers-page__playlist" aria-label="Trailer playlist">
              <div className="trailers-page__playlist-head"><h2>Up next</h2><span className="muted">{shown.length} {shown.length === 1 ? 'video' : 'videos'}</span></div>
              <div className="trailers-page__rows">
                {shown.map((p,i)=>{
                  const active=promoKey(p)===promoKey(main);
                  return <button type="button" key={promoKey(p)} className="promo-row trailers-page__row" aria-current={active ? 'true' : undefined} aria-label={(active ? 'Play ' : 'Select ')+p.title} onClick={()=>active ? setVideo(p) : setSelected(promoKey(p))}>
                    <span className="thumb"><PreviewImage key={promoKey(p)} promo={p}/><span className="trailers-page__thumb-play" aria-hidden="true"><span className="play-dot"/></span></span>
                    <span className="trailers-page__row-copy"><strong>{p.title}</strong><small>{p.filmTitle || 'Universal Cinema Factory'}</small><span className="trailers-page__row-kind">{active ? 'Selected · Watch now' : promoKind[p.kind] || 'Promo'}</span></span>
                  </button>;
                })}
              </div>
            </aside>
          </div>
        )}
      </div>
      <VideoModal video={video} onClose={()=>setVideo(null)} />
    </div>
  );
}
