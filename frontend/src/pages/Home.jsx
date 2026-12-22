import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../lib/api.js';
import { Hero, InProduction, MarqueeBoard, PlayShelf, PromoFeature, RateCard, Still, TicketExplainer, Timeline } from '../components/sections.jsx';
import { VideoModal } from '../components/ui.jsx';
import { usePricing } from '../lib/usePricing.js';
import { withLocalUnlocks } from '../lib/watchCodes.js';
import { useR2Promos } from '../lib/r2Media.js';
import R2VideoSection from '../components/R2VideoSection.jsx';

export default function Home() {
  const [films, setFilms] = useState([]);
  const [promos, setPromos] = useState([]);
  const [titles, setTitles] = useState([]);
  const [gallery, setGallery] = useState([]);
  const [video, setVideo] = useState(null);
  const pricing = usePricing();
  const displayPromos = useR2Promos(promos);

  useEffect(() => {
    api.films().then(setFilms).catch(() => {});
    api.promos().then(setPromos).catch(() => {});
    api.content().then((list) => setTitles(withLocalUnlocks(list))).catch(() => {});
    api.gallery().then(setGallery).catch(() => {});
  }, []);

  const featured = films.find((f) => f.featured && f.promos?.length) || films[0];

  return (
    <>
      <Hero film={featured} films={films} promos={displayPromos} onPlayPromo={setVideo} paused={!!video} />
      <MarqueeBoard films={films} />
      {films.length > 0 && <InProduction films={films} />}

      <section className="section prebook" aria-label="Pre-booking">
        <div className="wrap">
          <TicketExplainer pricing={pricing} />
          <R2VideoSection section="pre-book" positions={4} title="Pre-book previews" />
          <div style={{ marginTop: '2.5rem', display: 'flex', gap: '0.75rem', flexWrap: 'wrap' }}>
            <Link to="/prebook" className="btn btn--bulb">Choose a film to pre-book</Link>
            <Link to="/account" className="btn">My tickets</Link>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="promos-h">
        <div className="wrap">
          <div className="section-head section-head--split">
            <h2 id="promos-h">First looks, teasers and trailers</h2>
            <p>Every promo we release premieres here first. Free to watch, no account needed.</p>
          </div>
          <PromoFeature promos={displayPromos} onPlay={setVideo} />
        </div>
      </section>

      <section className="section" style={{ background: 'var(--velvet-deep)' }} aria-labelledby="play-h">
        <div className="wrap play-layout">
          <div>
            <h2 id="play-h" style={{ marginBottom: '1.25rem' }}>UCF Play</h2>
            <p className="muted" style={{ fontSize: 'var(--t-md)' }}>
              Our short films, features and web series, streaming on this site.{' '}
              {pricing.payOnline ? 'Pay once for a title and press play. No monthly plan.' : 'Pay on WhatsApp, get a 6-digit watch code, and press play. No account, no monthly plan.'}
            </p>
            <Link to="/play" className="btn btn--light" style={{ marginTop: '1rem' }}>Browse UCF Play</Link>
          </div>
          <RateCard pricing={pricing} />
        </div>
        <div style={{ marginTop: '4rem' }}>
          <PlayShelf items={titles} />
          <div className="wrap"><R2VideoSection section="ucf" positions={4} title="UCF Play previews" /></div>
        </div>
      </section>

      <section className="section" aria-labelledby="legacy-h">
        <div className="wrap legacy-grid">
          <div>
            <h2 id="legacy-h" style={{ marginBottom: '2rem' }}>Our story so far</h2>
            <Timeline />
          </div>
          <div>
            <div className="mosaic">
              {gallery.slice(0, 5).map((g) => <Still key={g.id} item={g} />)}
            </div>
            <R2VideoSection section="legacy" positions={6} title="Legacy videos" />
            <Link to="/legacy" className="btn" style={{ marginTop: '1.5rem' }}>Explore our legacy</Link>
          </div>
        </div>
      </section>

      <div className="wrap"><R2VideoSection section="other" positions={['about', 'videos']} title="More from UCF" /></div>

      <section className="cta-band" style={{ background: 'linear-gradient(180deg, var(--velvet), var(--curtain))' }}>
        <div className="wrap">
          <h2>Twelve seats. One thousand rupees.</h2>
          <Link to="/prebook" className="btn btn--bulb">Pre-book for ₹100</Link>
        </div>
      </section>

      <VideoModal video={video} onClose={() => setVideo(null)} />
    </>
  );
}
