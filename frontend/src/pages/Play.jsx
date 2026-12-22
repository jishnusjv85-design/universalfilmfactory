import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useApp } from '../lib/store.jsx';
import { usePricing } from '../lib/usePricing.js';
import { TYPE_LABEL, inr } from '../lib/format.js';
import { Loading, Poster, TitleCard, VideoModal } from '../components/ui.jsx';
import PayCodeModal from '../components/PayCodeModal.jsx';
import { forgetCode, saveCode, savedCode, tierName, withLocalUnlocks } from '../lib/watchCodes.js';
import { RateCard } from '../components/sections.jsx';
import R2VideoSection from '../components/R2VideoSection.jsx';

const TABS = [
  ['', 'Everything'],
  ['short', 'Short films'],
  ['film', 'Feature films'],
  ['series', 'Web series'],
];

export function PlayPage() {
  const [type, setType] = useState('');
  const [items, setItems] = useState(null);
  const pricing = usePricing();
  useEffect(() => {
    setItems(null);
    api.content(type).then((list) => setItems(withLocalUnlocks(list)));
  }, [type]);
  return (
    <div className="page-top section">
      <div className="wrap">
        <div className="play-layout" style={{ marginBottom: '4rem' }}>
          <div>
            <h1 className="page-title">UCF Play</h1>
            <p className="muted" style={{ fontSize: 'var(--t-md)' }}>{pricing.payOnline ? 'Pay once for a title and it plays right here. No subscription.' : 'Pay on WhatsApp, get a 6-digit watch code, and the title plays right here. No account, no subscription.'}</p>
            <ol className="howto">
              <li>Choose a title and tap Unlock.</li>
              <li>{pricing.payOnline ? 'Sign in and pay by UPI, card, netbanking or wallet.' : 'Pay on WhatsApp by UPI.'}</li>
              <li>{pricing.payOnline ? 'It plays straight away and stays in your library.' : 'Enter the 6-digit code we send you.'}</li>
            </ol>
          </div>
          <RateCard pricing={pricing} />
        </div>
        <div className="tabs" role="group" aria-label="Filter by type">
          {TABS.map(([v, l]) => <button key={v} className="tab" aria-pressed={type === v} onClick={() => setType(v)}>{l}</button>)}
        </div>
        {!type && <R2VideoSection section="ucf" positions={4} title="UCF Play previews" />}
        {(!type || type === 'short') && <R2VideoSection section="short-videos" positions={6} title="Short video previews" />}
        {(!type || type === 'film') && <R2VideoSection section="films" positions={4} title="Film previews" />}
        {(!type || type === 'series') && <R2VideoSection section="web-series" positions={4} title="Web series previews" />}
        {!items ? <Loading /> : (
          <div className="title-grid">{items.map((c) => <TitleCard key={c.id} item={c} />)}</div>
        )}
      </div>
    </div>
  );
}

/** Pay online, or on WhatsApp with a 6-digit watch code */
function UnlockModal({ item, pricing, user, onPayOnline, open, onClose, onUnlocked }) {
  const kind = tierName(item.type);
  return (
    <PayCodeModal
      open={open}
      onClose={onClose}
      amount={item.price}
      heading={`Watch ${item.title}`}
      onPayOnline={pricing.payOnline ? onPayOnline : undefined}
      payLabel={user ? undefined : `Sign in to pay ${inr(item.price)}`}
      testPayments={pricing.testPayments}
      steps={pricing.payOnline ? [
        `Pay ${inr(item.price)} by UPI, card, netbanking or wallet.`,
        'The title plays here straight away and stays in your library.',
      ] : [
        `Pay ${inr(item.price)} on WhatsApp by UPI.`,
        'We send you a 6-digit watch code.',
        `Enter it below. A code works on any one ${kind} at ${inr(item.price)}.`,
      ]}
      message={`Hi Universal Cinema Factory, I want to watch "${item.title}" (${TYPE_LABEL[item.type]}, ${inr(item.price)}) on UCF Play. Please share the payment details.`}
      whatsapp={pricing.whatsapp}
      onRedeem={async (code) => {
        const media = await api.redeem(item.slug, code);
        saveCode(item.slug, code);
        onUnlocked(media);
      }}
    />
  );
}

export function TitlePage() {
  const { slug } = useParams();
  const { user, toast, unlock } = useApp();
  const pricing = usePricing();
  const [item, setItem] = useState(null);
  const [media, setMedia] = useState(null);
  const [viaCode, setViaCode] = useState(false);
  const [ep, setEp] = useState(0);
  const [trailer, setTrailer] = useState(null);
  const [unlockOpen, setUnlockOpen] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let live = true;
    setMedia(null);
    setEp(0);
    api.contentItem(slug).then((c) => {
      if (!live) return;
      setItem(c);
      if (c.owned || user?.role === 'admin') {
        api.stream(slug).then((m) => live && setMedia(m)).catch(() => {});
        return;
      }
      const code = savedCode(slug);
      if (code) {
        api.stream(slug, code)
          .then((m) => { if (live) { setMedia(m); setViaCode(true); } })
          .catch(() => forgetCode(slug));
      }
    }).catch((e) => setError(e.message));
    return () => { live = false; };
  }, [slug, user]);

  const unlocked = (m) => {
    setMedia(m);
    setViaCode(true);
    setUnlockOpen(false);
    toast(`Unlocked. Enjoy ${item.title}.`, 'success');
  };

  const payOnline = async () => {
    setUnlockOpen(false); // the payment window opens on its own
    if (!(await unlock(item))) return;
    try {
      setMedia(await api.stream(slug));
      setItem((x) => ({ ...x, owned: true }));
    } catch (e) {
      toast(e.message, 'error');
    }
  };

  if (error) return <div className="page-top section wrap"><h1 className="page-title">Not found</h1><p>{error}</p><Link className="btn" to="/play">Back to UCF Play</Link></div>;
  if (!item) return <div className="page-top wrap"><Loading /></div>;

  const current = media?.type === 'series' ? media.episodes[ep] : media;

  return (
    <div className="page-top section">
      <div className="wrap film-body">
        <div>
          {media ? (
            <div className="player">
              <video key={current?.videoUrl} src={current?.videoUrl} poster={item.thumbnail} controls playsInline controlsList="nodownload" />
            </div>
          ) : (
            <div className="locked">
              <Poster wide title={item.title} palette={item.palette} />
              <div className="locked__inner">
                <h2 style={{ fontSize: 'var(--t-xl)' }}>{item.title}</h2>
                <p>{item.type === 'series' ? `All ${item.episodeCount} episodes for ${inr(item.price)}` : `Watch for ${inr(item.price)}`}. {pricing.payOnline ? 'Pay once and it plays here.' : 'Pay on WhatsApp, enter your code, watch.'}</p>
                <div style={{ display: 'flex', gap: '0.6rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                  <button className="btn btn--bulb" onClick={() => setUnlockOpen(true)}>Unlock for {inr(item.price)}</button>
                  <button className="btn" onClick={() => setUnlockOpen(true)}>I have a code</button>
                </div>
                {item.trailerUrl && (
                  <button className="btn btn--ghost" onClick={() => setTrailer({ title: `${item.title} trailer`, videoUrl: item.trailerUrl, thumbnail: item.thumbnail })}>
                    <span className="play-dot" aria-hidden="true" />Watch the free trailer
                  </button>
                )}
              </div>
            </div>
          )}
          {media?.type === 'series' && (
            <div className="episodes">
              {media.episodes.map((e, i) => (
                <button key={e._id || i} className="episode" aria-current={i === ep} onClick={() => setEp(i)}>
                  <b>{e.number}</b>
                  <span>{e.title}</span>
                  <small>{e.duration}</small>
                </button>
              ))}
            </div>
          )}
        </div>
        <div>
          <span className="chip"><i aria-hidden="true" />{TYPE_LABEL[item.type]}</span>
          <h1 style={{ fontSize: 'clamp(2.8rem, 7vw, 5rem)', textTransform: 'uppercase', margin: '1rem 0' }}>{item.title}</h1>
          <p style={{ fontSize: 'var(--t-md)' }}>{item.synopsis}</p>
          <dl className="facts">
            <div><dt>Length</dt><dd>{item.duration}</dd></div>
            <div><dt>Genre</dt><dd>{item.genre?.join(', ')}</dd></div>
            <div><dt>Year</dt><dd>{item.year}</dd></div>
            <div><dt>Price</dt><dd>{item.owned ? 'In your library' : viaCode ? 'Unlocked with your code' : inr(item.price)}</dd></div>
          </dl>
          <Link to="/play" className="btn btn--ghost" style={{ paddingLeft: 0 }}>Back to UCF Play</Link>
        </div>
      </div>
      <UnlockModal item={item} pricing={pricing} user={user} onPayOnline={payOnline} open={unlockOpen} onClose={() => setUnlockOpen(false)} onUnlocked={unlocked} />
      <VideoModal video={trailer} onClose={() => setTrailer(null)} />
    </div>
  );
}
