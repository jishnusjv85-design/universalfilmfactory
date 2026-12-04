import { useEffect, useState } from 'react';
import { api } from '../lib/api.js';
import { Loading, Modal } from '../components/ui.jsx';
import { Still, Timeline } from '../components/sections.jsx';
import R2VideoSection from '../components/R2VideoSection.jsx';

const CATS = { 'on-set': 'On set', premiere: 'Premieres', awards: 'Awards', 'behind-the-scenes': 'Behind the scenes', history: 'History' };

export default function GalleryPage() {
  const [items, setItems] = useState(null);
  const [cat, setCat] = useState('all');
  const [open, setOpen] = useState(null);
  useEffect(() => { api.gallery().then(setItems); }, []);
  const cats = [...new Set((items || []).map((i) => i.category))];
  const shown = (items || []).filter((i) => cat === 'all' || i.category === cat);

  return (
    <div className="page-top">
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap legacy-grid">
          <div>
            <h1 className="page-title">Our legacy</h1>
            <p className="muted" style={{ fontSize: 'var(--t-md)' }}>Sets, premieres, award nights and the people who made them, since our first day in Kerala.</p>
          </div>
          <Timeline />
        </div>
      </section>
      <section className="section" style={{ paddingTop: 0 }}>
        <div className="wrap">
          <R2VideoSection section="legacy" positions={6} title="Legacy videos" />
          <div className="tabs" role="group" aria-label="Filter photos">
            <button className="tab" aria-pressed={cat === 'all'} onClick={() => setCat('all')}>All photos</button>
            {cats.map((c) => <button key={c} className="tab" aria-pressed={cat === c} onClick={() => setCat(c)}>{CATS[c] || c}</button>)}
          </div>
          {!items ? <Loading /> : (
            <div className="masonry">{shown.map((g) => <Still key={g.id} item={g} onOpen={setOpen} />)}</div>
          )}
        </div>
      </section>
      <Modal open={!!open} onClose={() => setOpen(null)} label={open?.title}>
        {open && (
          <figure className="lightbox" style={{ margin: 0 }}>
            <img src={open.image} alt={open.caption || open.title} />
            <p><strong style={{ color: 'var(--light)' }}>{open.title}, {open.year}.</strong> {open.caption}</p>
            <button className="btn" style={{ marginTop: '1rem' }} onClick={() => setOpen(null)}>Close</button>
          </figure>
        )}
      </Modal>
    </div>
  );
}
