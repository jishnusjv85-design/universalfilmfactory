import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useApp } from '../lib/store.jsx';
import { usePricing } from '../lib/usePricing.js';
import { TYPE_LABEL, inr } from '../lib/format.js';
import { Loading, Poster, TitleCard, VideoModal } from '../components/ui.jsx';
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
    api.content(type).then(setItems);
  }, [type]);
  return (
    <div className="page-top section">
      <div className="wrap">
        <div className="play-layout" style={{ marginBottom: '4rem' }}>
          <div>
            <h1 className="page-title">UCF Play</h1>
            <p className="muted" style={{ fontSize: 'var(--t-md)' }}>Pay once for a title and watch it here, on any device, as often as you like. No subscription to cancel.</p>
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

export function TitlePage() {
  const { slug } = useParams();
  const { user, unlock } = useApp();
  const [item, setItem] = useState(null);
  const [media, setMedia] = useState(null);
  const [ep, setEp] = useState(0);
  const [trailer, setTrailer] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = () =>
    api.contentItem(slug).then((c) => {
      setItem(c);
      if (c.owned || user?.role === 'admin') api.stream(slug).then(setMedia).catch(() => {});
    }).catch((e) => setError(e.message));
  useEffect(() => { load(); /* eslint-disable-next-line */ }, [slug, user]);

  const buy = async () => {
    setBusy(true);
    if (await unlock(item)) await load();
    setBusy(false);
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
                <p>{item.type === 'series' ? `All ${item.episodeCount} episodes for ${inr(item.price)}` : `Watch for ${inr(item.price)}`}</p>
                <button className="btn btn--bulb" disabled={busy} onClick={buy}>{user ? `Unlock for ${inr(item.price)}` : `Sign in to unlock for ${inr(item.price)}`}</button>
                {item.trailerUrl && <button className="btn" onClick={() => setTrailer({ title: `${item.title} trailer`, videoUrl: item.trailerUrl, thumbnail: item.thumbnail })}>Watch the free trailer</button>}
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
            <div><dt>Price</dt><dd>{item.owned ? 'In your library' : inr(item.price)}</dd></div>
          </dl>
          <Link to="/play" className="btn btn--ghost" style={{ paddingLeft: 0 }}>Back to UCF Play</Link>
        </div>
      </div>
      <VideoModal video={trailer} onClose={() => setTrailer(null)} />
    </div>
  );
}
