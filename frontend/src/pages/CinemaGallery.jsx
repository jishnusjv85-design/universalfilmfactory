import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Modal } from '../components/ui.jsx';
import { rooms, media, craft } from '../lib/cinemaGallery.js';
import '../styles/cinema-gallery.css';

const regions = ['All cinema', 'World', 'India', 'Technology'];
const external = { target: '_blank', rel: 'noopener noreferrer' };
const licenseUrl = (license) => license === 'CC BY 4.0' ? 'https://creativecommons.org/licenses/by/4.0/' : license === 'CC BY-SA 4.0' ? 'https://creativecommons.org/licenses/by-sa/4.0/' : 'https://creativecommons.org/publicdomain/mark/1.0/';

const TRIVIA = {
  'The Horse in Motion': 'Muybridge used a line of tripwires to trigger 12 cameras in sequence. The experiment settled a popular argument: for a brief instant, all four of a galloping horse’s hooves leave the ground.',
  'Roundhay Garden Scene': 'The surviving clip lasts only about two seconds. Louis Le Prince filmed it in Leeds before the Lumière brothers’ public screenings, making it one of cinema’s earliest surviving moving images.',
  'Workers Leaving the Lumière Factory': 'The Lumière brothers sent operators around the world with their Cinématographe. The same small machine could record, print and project film for an audience.',
  'Cinema arrives in Bombay': 'On 7 July 1896, moving pictures were shown at Watson’s Hotel in Bombay. The programme included Lumière films and helped establish filmgoing in India.',
  'A Trip to the Moon': 'Méliès built the famous moon face as a theatrical set and used substitution splices to make people and objects appear to vanish. His studio treated editing as stage magic.',
  'Raja Harishchandra': 'Dadasaheb Phalke made the film almost entirely with Indian crew and performers. Because women did not act in early Indian films, a man played the role of Taramati.',
  'The Kid': 'Chaplin’s first feature-length film balances slapstick with social tenderness. Jackie Coogan’s performance helped establish the child star as a major screen presence.',
  'Metropolis': 'The futuristic city was built from miniatures, matte paintings and forced perspective. Its robot design became one of cinema’s most recognisable images of artificial life.',
  'Alam Ara': 'The film’s famous song “De De Khuda Ke Naam Par” helped begin India’s long relationship with the sung dialogue and musical storytelling of popular cinema.',
  'Pather Panchali': 'Ray financed parts of the production himself and shot over an extended period. The film’s natural locations and non-professional performers became central to its quiet realism.',
  'Mother India': 'The film was nominated for the Academy Award for Best Foreign Language Film. Its central mother figure became one of the most enduring archetypes in Indian popular culture.',
  'Mughal-e-Azam': 'The lavish production took years to complete. Its colour song sequence “Jab Pyar Kiya To Darna Kya” became a landmark of Indian set design and cinematography.',
  'Sholay': 'Although inspired by the western, samurai and dacoit-film traditions, Sholay created a distinctly Indian mix of friendship, revenge, comedy and music that shaped the masala film.',
  'Jurassic Park': 'The film combined practical animatronics with early digital effects. The decision to show less of the dinosaurs often made them feel more convincing and frightening.',
  'Toy Story': 'Pixar’s first feature was also the first fully computer-animated feature film. Its production required new tools for modelling, lighting, rendering and digital character animation.',
  'Baahubali': 'The two-part epic was made simultaneously in Telugu and Tamil and became a major example of how regional Indian production could travel across language markets.',
  'Parasite': 'Bong Joon-ho’s production design uses stairs, windows and levels to make social class visible in the architecture of the story.',
  'RRR': '“Naatu Naatu” became the first Indian song to win the Academy Award for Best Original Song, bringing a Telugu-language film moment to a global audience.',
  'All We Imagine as Light': 'Payal Kapadia became the first Indian filmmaker to win the Grand Prix at Cannes for a feature film, a major moment for contemporary independent Indian cinema.',
};

const triviaFor = (item) => TRIVIA[item.title] || `${item.title} sits within the ${item.country} tradition of cinema. Its story is part of the larger shift described in this exhibition: new tools and local voices continually expanding what a film can be.`;
const roomNumber = (room) => String(rooms.findIndex((entry) => entry.id === room.id) + 1).padStart(2, '0');

function Frame({ item, large = false }) {
  const [failed, setFailed] = useState(false);
  return <div className={'museum-frame' + (large ? ' museum-frame--large' : '')}>
    <div className="museum-frame__fallback" aria-hidden="true"><span>{item.year}</span><small>UCF / CINEMA ARCHIVE</small></div>
    {item.image && !failed && <img src={item.image.src} loading={large ? 'eager' : 'lazy'} decoding="async" fetchPriority={large ? 'high' : 'low'} alt={item.image.description + ' — ' + item.title} onError={() => setFailed(true)} />}
    <span className="museum-frame__tag">{item.region}</span>
  </div>;
}

function Credit({ image }) {
  if (!image) return null;
  return <small className="museum-credit">{image.description} · <a href={image.page} {...external}>{image.credit}</a> · <a href={licenseUrl(image.license)} {...external}>{image.license}</a> · displayed unmodified</small>;
}

function AmbientSound() {
  const [playing, setPlaying] = useState(false);
  const audioRef = useState({ context: null, gain: null, oscillators: [] })[0];
  const toggle = () => {
    if (playing) {
      audioRef.gain?.gain.exponentialRampToValueAtTime(0.0001, audioRef.context.currentTime + 0.8);
      window.setTimeout(() => audioRef.context?.suspend(), 850);
      setPlaying(false);
      return;
    }
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const context = audioRef.context || new AudioContext();
    const gain = audioRef.gain || context.createGain();
    gain.gain.setValueAtTime(0.0001, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.025, context.currentTime + 1.8);
    if (!audioRef.oscillators.length) {
      [110, 164.81].forEach((frequency, index) => {
        const oscillator = context.createOscillator();
        oscillator.type = index ? 'sine' : 'triangle';
        oscillator.frequency.value = frequency;
        oscillator.detune.value = index ? -4 : 3;
        oscillator.connect(gain);
        oscillator.start();
        audioRef.oscillators.push(oscillator);
      });
      gain.connect(context.destination);
    }
    audioRef.context = context;
    audioRef.gain = gain;
    context.resume();
    setPlaying(true);
  };
  return <button className={'museum-sound' + (playing ? ' museum-sound--on' : '')} onClick={toggle} aria-pressed={playing}><span aria-hidden="true">{playing ? '◼' : '◉'}</span>{playing ? 'Ambient sound on' : 'Play ambient sound'}</button>;
}

function Timeline({ activeRoom, onSelect }) {
  return <section className="museum-timeline" aria-label="Cinema history timeline">
    <div className="museum-timeline__head"><div><span className="museum-kicker">02 / THE TIMELINE</span><h2>Move through<br />the decades.</h2></div><p>Choose an era to jump through the exhibition. Your position stays visible as you explore.</p></div>
    <div className="museum-timeline__rail">{rooms.map((room, index) => <button key={room.id} className={'museum-timeline__stop' + (activeRoom === room.id ? ' museum-timeline__stop--active' : '')} onClick={() => onSelect(room.id)}><span className="museum-timeline__dot">{String(index + 1).padStart(2, '0')}</span><strong>{room.period}</strong><small>{room.title}</small></button>)}</div>
  </section>;
}

function ExhibitModal({ item, onClose }) {
  return <div className="museum-modal museum-modal--detailed">
    <button className="btn btn--sm museum-modal__close" onClick={onClose}>Close ×</button>
    <Frame key={item.title} item={item} large />
    <div className="museum-card__body museum-modal__body">
      <span className="museum-kicker">{item.year} · {item.country} · {item.region}</span>
      <h2>{item.title}</h2>
      <p>{item.description}</p>
      <div className="museum-trivia"><span className="museum-kicker">Did you know?</span><p>{triviaFor(item)}</p></div>
      <div className="museum-modal__facts"><span><b>Chapter</b>{item.roomTitle || 'Cinema history'}</span><span><b>Place</b>{item.country}</span><span><b>Period</b>{item.year}</span></div>
      <Credit image={item.image} />
      <a className="museum-source" href={item.source} {...external}>Explore the archival source ↗</a>
    </div>
  </div>;
}

export default function CinemaGallery() {
  const [region, setRegion] = useState('All cinema');
  const [query, setQuery] = useState('');
  const [era, setEra] = useState('all');
  const [selected, setSelected] = useState(null);
  const count = rooms.reduce((n, room) => n + room.items.length, 0);
  const visible = rooms.filter((room) => era === 'all' || room.id === era).map((room) => ({ ...room, items: room.items.filter((item) => (region === 'All cinema' || item.region === region) && [item.year, item.title, item.country, item.description, room.title].join(' ').toLowerCase().includes(query.trim().toLowerCase())) })).filter((room) => room.items.length);
  const openRoom = (id) => { setEra(id); requestAnimationFrame(() => document.querySelector(`#room-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })); };
  const selectedWithRoom = selected && { ...selected, roomTitle: rooms.find((room) => room.items.some((item) => item.title === selected.title))?.title };

  return <div className="page-top museum">
    <section className="museum-hero">
      <div className="museum-hero__art" aria-hidden="true"><img src={media.horse.src} alt="" fetchPriority="high" decoding="async" onError={(event) => { event.currentTarget.hidden = true; }} /></div>
      <div className="wrap museum-hero__content"><span className="museum-kicker">UNIVERSAL CINEMA FACTORY / THE GALLERY</span><h1>Every frame.<br /><em>A new world.</em></h1><p>From the first moving image to the future of filmmaking. A journey across time, continents and the extraordinary imagination of Indian cinema.</p><a href="#museum-exhibits" className="btn btn--bulb">Begin the journey ↓</a><span className="museum-hero__meta">1878 — 2026 · {count} exhibits · Six exhibition rooms</span><div className="museum-hero__tools" aria-label="Gallery search and filters"><label>Search the gallery<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Film, year, language…" /></label><label>Genre / region<select value={region} onChange={(event) => setRegion(event.target.value)}>{regions.map((item) => <option key={item} value={item}>{item === 'All cinema' ? 'All genres' : item === 'India' ? 'Indian cinema' : item === 'World' ? 'World cinema' : item}</option>)}</select></label><label>Era<select value={era} onChange={(event) => setEra(event.target.value)}><option value="all">All eras</option>{rooms.map((room) => <option key={room.id} value={room.id}>{room.period}</option>)}</select></label><AmbientSound /></div></div>
    </section>
    <section className="wrap museum-intro"><div><span className="museum-kicker">01 / THE EXHIBITION</span><h2>The journey of cinema</h2></div><p className="muted">Cinema belongs to the world. Discover its beginnings, artistic movements, Indian regional voices, global breakthroughs and the craft that connects them.</p></section>
    <div className="wrap"><Timeline activeRoom={era} onSelect={openRoom} /></div>
    <section className="wrap museum-controls" id="museum-exhibits" aria-label="Explore the exhibition"><div className="museum-filters" role="group" aria-label="Filter by region">{regions.map((item) => <button key={item} className="btn btn--sm" aria-pressed={region === item} onClick={() => setRegion(item)}>{item === 'India' ? 'Indian cinema' : item === 'World' ? 'World cinema' : item}</button>)}</div><div className="museum-search"><label>Search exhibits<input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Film, year, language…" /></label><label>Exhibition room<select value={era} onChange={(event) => setEra(event.target.value)}><option value="all">All six rooms</option>{rooms.map((room) => <option key={room.id} value={room.id}>{room.period} · {room.title}</option>)}</select></label></div><p className="muted" aria-live="polite">{visible.reduce((n, room) => n + room.items.length, 0)} of {count} exhibits</p>{!visible.length && <div className="museum-empty"><p>No exhibits match your search.</p><button className="btn" onClick={() => { setQuery(''); setRegion('All cinema'); setEra('all'); }}>Reset filters</button></div>}</section>
    {visible.map((room) => <section className="wrap museum-room" key={room.id} id={'room-' + room.id}><header className="museum-room__head"><span className="museum-kicker">ROOM {roomNumber(room)} / {room.period}</span><h2>{room.title}</h2><p className="muted">{room.intro}</p></header><div className="museum-grid">{room.items.map((item) => <article className="museum-card" key={item.title}><button className="museum-card__image" onClick={() => setSelected(item)} aria-label={'Explore ' + item.title}><Frame item={item} /></button><div className="museum-card__body"><span className="museum-kicker">{item.year} · {item.country}</span><h3><button onClick={() => setSelected(item)}>{item.title}</button></h3><p>{item.description}</p><Credit image={item.image} /><button className="museum-more" onClick={() => setSelected(item)}>Open trivia +</button><a className="museum-source" href={item.source} {...external}>{item.image ? 'Explore the story' : 'Explore archival reference'} ↗</a></div></article>)}</div></section>)}
    <section className="wrap museum-room"><header className="museum-room__head"><span className="museum-kicker">BEYOND THE SCREEN</span><h2>The art of making cinema</h2></header><div className="museum-craft">{craft.map(([title, description, source], index) => <a key={title} href={source} {...external}><span className="museum-kicker">CRAFT / 0{index + 1}</span><h3>{title}</h3><p>{description}</p><span>Explore ↗</span></a>)}</div></section>
    <section className="wrap museum-end"><h2>The story continues.</h2><p className="muted">Explore Universal Cinema Factory’s own story, films, sets and memories in our studio legacy.</p><Link to="/legacy" className="btn">Explore our legacy</Link><p className="museum-credit">Archival media courtesy of credited creators and Wikimedia Commons. Where a reusable image has not been cleared, the exhibit provides a reference instead of reproducing a copyrighted still.</p></section>
    <Modal open={!!selected} onClose={() => setSelected(null)} label={selected?.title || 'Cinema exhibit'}>{selectedWithRoom && <ExhibitModal item={selectedWithRoom} onClose={() => setSelected(null)} />}</Modal>
  </div>;
}
