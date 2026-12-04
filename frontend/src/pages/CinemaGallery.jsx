import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Modal } from '../components/ui.jsx';
import { rooms, media, craft } from '../lib/cinemaGallery.js';
import '../styles/cinema-gallery.css';

const regions = ['All cinema','World','India','Technology'];
const licenseUrl = (license) => license === 'CC BY 4.0' ? 'https://creativecommons.org/licenses/by/4.0/' : license === 'CC BY-SA 4.0' ? 'https://creativecommons.org/licenses/by-sa/4.0/' : 'https://creativecommons.org/publicdomain/mark/1.0/';
const external = { target: '_blank', rel: 'noopener noreferrer' };
function Frame({ item, large = false }) {
  const [failed, setFailed] = useState(false);
  return <div className={'museum-frame' + (large ? ' museum-frame--large' : '')}>
    <div className="museum-frame__fallback" aria-hidden="true"><span>{item.year}</span><small>UCF / CINEMA ARCHIVE</small></div>
    {item.image && !failed && <img src={item.image.src} loading={large ? 'eager' : 'lazy'} decoding="async" alt={item.image.description + ' — ' + item.title} onError={() => setFailed(true)} />}
    <span className="museum-frame__tag">{item.region}</span>
  </div>;
}
function Credit({ image }) {
  if (!image) return null;
  return <small className="museum-credit">{image.description} · <a href={image.page} {...external}>{image.credit}</a> · <a href={licenseUrl(image.license)} {...external}>{image.license}</a> · displayed unmodified</small>;
}
export default function CinemaGallery() {
  const [region,setRegion] = useState('All cinema');
  const [query,setQuery] = useState('');
  const [era,setEra] = useState('all');
  const [selected,setSelected] = useState(null);
  const count = rooms.reduce((n,r) => n+r.items.length,0);
  const visible = rooms.filter(r => era === 'all' || r.id === era).map(r => ({...r,items:r.items.filter(i => (region === 'All cinema' || i.region === region) && [i.year,i.title,i.country,i.description,r.title].join(' ').toLowerCase().includes(query.trim().toLowerCase()))})).filter(r=>r.items.length);
  return <div className="page-top museum">
    <section className="museum-hero">
      <div className="museum-hero__art" aria-hidden="true"><img src={media.horse.src} alt="" onError={e=>{e.currentTarget.hidden=true;}} /></div>
      <div className="wrap museum-hero__content">
        <span className="museum-kicker">UNIVERSAL CINEMA FACTORY / THE GALLERY</span>
        <h1>Every frame.<br/><em>A new world.</em></h1>
        <p>From the first moving image to the future of filmmaking. A journey across time, continents and the extraordinary imagination of Indian cinema.</p>
        <a href="#museum-exhibits" className="btn btn--bulb">Begin the journey ↓</a>
        <span className="museum-hero__meta">1878 — 2026 · {count} exhibits · Six exhibition rooms</span>
      </div>
    </section>
    <section className="wrap museum-intro">
      <div><span className="museum-kicker">01 / THE EXHIBITION</span><h2>The journey of cinema</h2></div>
      <p className="muted">Cinema belongs to the world. Discover its beginnings, artistic movements, Indian regional voices, global breakthroughs and the craft that connects them.</p>
    </section>
    <section className="wrap museum-controls" id="museum-exhibits" aria-label="Explore the exhibition">
      <div className="museum-filters" role="group" aria-label="Filter by region">{regions.map(r=><button key={r} className="btn btn--sm" aria-pressed={region===r} onClick={()=>setRegion(r)}>{r === 'India' ? 'Indian cinema' : r === 'World' ? 'World cinema' : r}</button>)}</div>
      <div className="museum-search"><label>Search exhibits<input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder="Film, year, language…" /></label><label>Exhibition room<select value={era} onChange={e=>setEra(e.target.value)}><option value="all">All six rooms</option>{rooms.map(r=><option key={r.id} value={r.id}>{r.period} · {r.title}</option>)}</select></label></div>
      <p className="muted" aria-live="polite">{visible.reduce((n,r)=>n+r.items.length,0)} of {count} exhibits</p>
      {!visible.length && <div className="museum-empty"><p>No exhibits match your search.</p><button className="btn" onClick={()=>{setQuery('');setRegion('All cinema');setEra('all');}}>Reset filters</button></div>}
    </section>
    {visible.map(r=><section className="wrap museum-room" key={r.id} id={'room-'+r.id}>
      <header className="museum-room__head"><span className="museum-kicker">ROOM {String(rooms.findIndex(x=>x.id===r.id)+1).padStart(2,'0')} / {r.period}</span><h2>{r.title}</h2><p className="muted">{r.intro}</p></header>
      <div className="museum-grid">{r.items.map(i=><article className="museum-card" key={i.title}>
        <button className="museum-card__image" onClick={()=>setSelected(i)} aria-label={'Explore '+i.title}><Frame item={i}/></button>
        <div className="museum-card__body"><span className="museum-kicker">{i.year} · {i.country}</span><h3><button onClick={()=>setSelected(i)}>{i.title}</button></h3><p>{i.description}</p>
          <Credit image={i.image}/><a className="museum-source" href={i.source} {...external}>{i.image ? 'Explore the story' : 'Explore archival reference'} ↗</a>
        </div>
      </article>)}</div>
    </section>)}
    <section className="wrap museum-room"><header className="museum-room__head"><span className="museum-kicker">BEYOND THE SCREEN</span><h2>The art of making cinema</h2></header>
      <div className="museum-craft">{craft.map(([title,description,source],n)=><a key={title} href={source} {...external}><span className="museum-kicker">CRAFT / 0{n+1}</span><h3>{title}</h3><p>{description}</p><span>Explore ↗</span></a>)}</div>
    </section>
    <section className="wrap museum-end"><h2>The story continues.</h2><p className="muted">Explore Universal Cinema Factory’s own story, films, sets and memories in our studio legacy.</p><Link to="/legacy" className="btn">Explore our legacy</Link><p className="museum-credit">Archival media courtesy of credited creators and Wikimedia Commons. Where a reusable image has not been cleared, the exhibit provides a reference instead of reproducing a copyrighted still.</p></section>
    <Modal open={!!selected} onClose={()=>setSelected(null)} label={selected?.title || 'Cinema exhibit'}>{selected && <div className="museum-modal"><button className="btn btn--sm museum-modal__close" onClick={()=>setSelected(null)}>Close ×</button><Frame key={selected.title} item={selected} large/><div className="museum-card__body"><span className="museum-kicker">{selected.year} · {selected.country}</span><h2>{selected.title}</h2><p>{selected.description}</p><Credit image={selected.image}/><a className="museum-source" href={selected.source} {...external}>Explore the source ↗</a></div></div>}</Modal>
  </div>;
}
