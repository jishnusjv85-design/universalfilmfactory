import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useApp } from '../lib/store.jsx';
import { usePricing } from '../lib/usePricing.js';
import { TYPE_LABEL, inr } from '../lib/format.js';
import { Loading, Modal, Poster, TitleCard, VideoModal } from '../components/ui.jsx';
import { forgetCode, saveCode, savedCode, tierName, whatsappLink, withLocalUnlocks } from '../lib/watchCodes.js';
import { RateCard } from '../components/sections.jsx';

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
            <p className="muted" style={{ fontSize: 'var(--t-md)' }}>Pay on WhatsApp, get a 6-digit watch code, and the title plays right here. No account, no subscription.</p>
            <ol className="howto">
              <li>Choose a title and tap Unlock.</li>
              <li>Pay on WhatsApp by UPI.</li>
              <li>Enter the 6-digit code we send you.</li>
            </ol>
          </div>
          <RateCard pricing={pricing} />
        </div>
        <div className="tabs" role="group" aria-label="Filter by type">
          {TABS.map(([v, l]) => <button key={v} className="tab" aria-pressed={type === v} onClick={() => setType(v)}>{l}</button>)}
        </div>
        {!items ? <Loading /> : (
          <div className="title-grid">{items.map((c) => <TitleCard key={c.id} item={c} />)}</div>
        )}
      </div>
    </div>
  );
}

const WhatsAppIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
  </svg>
);

/** Pay on WhatsApp, then enter the 6-digit watch code */
function UnlockModal({ item, whatsapp, open, onClose, onUnlocked }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const kind = tierName(item.type);
  const message = `Hi Universal Cinema Factory, I want to watch "${item.title}" (${TYPE_LABEL[item.type]}, ${inr(item.price)}) on UCF Play. Please share the payment details.`;

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const media = await api.redeem(item.slug, code);
      saveCode(item.slug, code);
      setCode('');
      onUnlocked(media);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} label={`Unlock ${item.title}`}>
      <div className="unlock">
        <button className="close-btn unlock__close" onClick={onClose} aria-label="Close">×</button>
        <span className="unlock__price">{inr(item.price)}</span>
        <h2>Watch {item.title}</h2>
        <ol className="unlock__steps">
          <li>Pay {inr(item.price)} on WhatsApp by UPI.</li>
          <li>We send you a 6-digit watch code.</li>
          <li>Enter it below. A code works on any one {kind} at {inr(item.price)}.</li>
        </ol>
        <a className="btn btn--whatsapp btn--block" href={whatsappLink(whatsapp, message)} target="_blank" rel="noopener noreferrer">
          <WhatsAppIcon />
          Pay {inr(item.price)} on WhatsApp
        </a>
        <form className="unlock__form" onSubmit={submit}>
          <label htmlFor="watch-code">Already have a code?</label>
          <div className="unlock__row">
            <input
              id="watch-code"
              className="code-input"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="000000"
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              aria-describedby={error ? 'code-error' : undefined}
            />
            <button className="btn btn--bulb" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Unlock'}</button>
          </div>
          {error && <p id="code-error" className="form-error" role="alert">{error}</p>}
        </form>
      </div>
    </Modal>
  );
}

export function TitlePage() {
  const { slug } = useParams();
  const { user, toast } = useApp();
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
                <p>{item.type === 'series' ? `All ${item.episodeCount} episodes for ${inr(item.price)}` : `Watch for ${inr(item.price)}`}. Pay on WhatsApp, enter your code, watch.</p>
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
      <UnlockModal item={item} whatsapp={pricing.whatsapp} open={unlockOpen} onClose={() => setUnlockOpen(false)} onUnlocked={unlocked} />
      <VideoModal video={trailer} onClose={() => setTrailer(null)} />
    </div>
  );
}
