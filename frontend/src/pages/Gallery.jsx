import { useState } from 'react';
import { Modal } from '../components/ui.jsx';

const FILTERS = [
  { id: 'all', label: 'All chapters' },
  { id: 'origins', label: 'Origins' },
  { id: 'world', label: 'World cinema' },
  { id: 'india', label: 'Indian cinema' },
  { id: 'craft', label: 'The craft' },
];

const EXHIBITS = [
  {
    id: 'lumiere', year: '1895', category: 'origins', era: 'The first light',
    title: 'A train enters the frame',
    caption: 'The Lumière brothers’ Cinématographe made moving images a shared public experience. Cinema began as an event: strangers gathering in the dark to watch the world move.',
    image: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1400&q=85',
    source: 'Library of Congress — Early Cinema timeline', sourceUrl: 'https://guides.loc.gov/chronicling-america-early-cinema',
  },
  {
    id: 'trick', year: '1902', category: 'world', era: 'The language expands',
    title: 'Stories learn to bend time',
    caption: 'Georges Méliès treated the camera as a stage magician. Cuts, substitutions and painted sets turned film from a record of reality into a machine for dreams.',
    image: 'https://images.unsplash.com/photo-1517604931442-7e0c8ed2963c?auto=format&fit=crop&w=1200&q=85',
    source: 'Encyclopaedia Britannica — History of film', sourceUrl: 'https://www.britannica.com/art/history-of-film',
  },
  {
    id: 'nickelodeon', year: '1905', category: 'world', era: 'The audience arrives',
    title: 'The picture palace is born',
    caption: 'Nickelodeons made regular filmgoing possible. By 1908, more than 5,000 were operating in the United States — proof that cinema was becoming a social habit.',
    image: 'https://images.unsplash.com/photo-1586899028174-e7098604235b?auto=format&fit=crop&w=1200&q=85',
    source: 'Library of Congress — Early Cinema timeline', sourceUrl: 'https://guides.loc.gov/chronicling-america-early-cinema',
  },
  {
    id: 'phalke', year: '1913', category: 'india', era: 'India takes the frame',
    title: 'Raja Harishchandra',
    caption: 'Dadasaheb Phalke’s silent feature is widely recognised as India’s first full-length narrative film. A local filmmaking tradition begins to find its own stories, mythologies and visual grammar.',
    image: 'https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=1200&q=85',
    source: 'Encyclopaedia Britannica — India in film history', sourceUrl: 'https://www.britannica.com/art/history-of-film/India',
  },
  {
    id: 'sound', year: '1927', category: 'craft', era: 'Sound changes everything',
    title: 'The talkies arrive',
    caption: 'Synchronized dialogue and music changed performance, editing and the business of exhibition. The screen could now carry a voice as well as a face.',
    image: 'https://images.unsplash.com/photo-1485846234645-a62644f84728?auto=format&fit=crop&w=1200&q=85',
    source: 'Encyclopaedia Britannica — Introduction of sound', sourceUrl: 'https://www.britannica.com/art/history-of-film/The-pre-World-War-II-sound-era',
  },
  {
    id: 'alam-ara', year: '1931', category: 'india', era: 'India finds its voice',
    title: 'Alam Ara',
    caption: 'Ardeshir Irani’s Alam Ara became the first Hindi talkie. Songs, dialogue and performance fused into a popular form that would shape Indian cinema for generations.',
    image: 'https://images.unsplash.com/photo-1518929458119-e5bf444c30f4?auto=format&fit=crop&w=1200&q=85',
    source: 'Encyclopaedia Britannica — Bollywood', sourceUrl: 'https://www.britannica.com/topic/Bollywood-film-industry-India',
  },
  {
    id: 'colour', year: '1939', category: 'craft', era: 'Colour opens the palette',
    title: 'A wider world on screen',
    caption: 'Colour moved from novelty to expressive tool. Production design, costume and light could now carry meaning beyond contrast and shadow.',
    image: 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?auto=format&fit=crop&w=1200&q=80&sat=20',
    source: 'Encyclopaedia Britannica — Introduction of color', sourceUrl: 'https://www.britannica.com/art/history-of-film/Introduction-of-color',
  },
  {
    id: 'ray', year: '1955', category: 'india', era: 'The human close-up',
    title: 'Pather Panchali',
    caption: 'Satyajit Ray’s debut brought Bengali life to the world stage and connected Indian cinema with Italian Neorealism. The ordinary became epic through attention, patience and empathy.',
    image: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=1200&q=85',
    source: 'Encyclopaedia Britannica — India in film history', sourceUrl: 'https://www.britannica.com/art/history-of-film/India',
  },
  {
    id: 'new-waves', year: '1960s', category: 'world', era: 'New waves',
    title: 'Cinema breaks its rules',
    caption: 'From France to Japan, Brazil to India, filmmakers challenged studio grammar and brought streets, politics and private life into sharper focus.',
    image: 'https://images.unsplash.com/photo-1485095329183-d0797cdc5676?auto=format&fit=crop&w=1200&q=85',
    source: 'Encyclopaedia Britannica — International cinema', sourceUrl: 'https://www.britannica.com/art/history-of-film/International-cinema',
  },
  {
    id: 'parallel', year: '1970s', category: 'india', era: 'Many Indias, many cinemas',
    title: 'The parallel cinema movement',
    caption: 'The Film Finance Corporation and Film Institute of India helped create room for independent voices. Bengali, Malayalam, Kannada and Hindi filmmakers widened the idea of what an Indian film could be.',
    image: 'https://images.unsplash.com/photo-1535016120720-40c646be5580?auto=format&fit=crop&w=1200&q=85',
    source: 'Encyclopaedia Britannica — India in film history', sourceUrl: 'https://www.britannica.com/art/history-of-film/India',
  },
  {
    id: 'digital', year: '1990s', category: 'craft', era: 'The camera goes digital',
    title: 'The cut leaves the bench',
    caption: 'Digital cameras and non-linear editing lowered the barriers to production. The material of cinema changed, but the central act remained: choosing what to show next.',
    image: 'https://images.unsplash.com/photo-1574717024653-61fd2cf4d44d?auto=format&fit=crop&w=1200&q=85',
    source: 'Encyclopaedia Britannica — Transition to the 21st century', sourceUrl: 'https://www.britannica.com/art/history-of-film/Transition-to-the-21st-century',
  },
  {
    id: 'now', year: 'NOW', category: 'world', era: 'The screen multiplies',
    title: 'Cinema is everywhere',
    caption: 'Theatre, phone, laptop and festival: films now travel through many windows. The next chapter belongs to makers who can hold attention wherever the audience gathers.',
    image: 'https://images.unsplash.com/photo-1598899134739-24c46f58b8c0?auto=format&fit=crop&w=1400&q=85',
    source: 'Encyclopaedia Britannica — Transition to the 21st century', sourceUrl: 'https://www.britannica.com/art/history-of-film/Transition-to-the-21st-century',
  },
];

const STATS = [
  ['130+', 'years of moving images'],
  ['700', 'features released in India per year in the late 20th century'],
  ['16', 'languages in India’s film ecosystem'],
];

export default function GalleryPage() {
  const [filter, setFilter] = useState('all');
  const [selectedId, setSelectedId] = useState(EXHIBITS[0].id);
  const [open, setOpen] = useState(null);
  const filtered = filter === 'all' ? EXHIBITS : EXHIBITS.filter((item) => item.category === filter);
  const selected = filtered.find((item) => item.id === selectedId) || filtered[0] || EXHIBITS[0];

  return (
    <div className="page-top legacy-room-page">
      <section className="legacy-room-hero">
        <div className="wrap">
          <div className="legacy-room-kicker"><span>UCF / ARCHIVE 01</span><span>1895 — NOW</span></div>
          <div className="legacy-room-hero__layout">
            <div>
              <span className="eyebrow">The legacy room</span>
              <h1 className="page-title">Cinema<br /><em>in motion.</em></h1>
              <p>One hundred and thirty years of invention, rebellion and feeling — projected as a living collection.</p>
            </div>
            <div className="legacy-room-hero__note"><span className="legacy-room-hero__line" /><strong>Press play<br />on history.</strong><span>Scroll through the chapters below.</span></div>
          </div>
        </div>
      </section>

      <section className="legacy-room section" id="chapters">
        <div className="wrap">
          <div className="legacy-room__head"><div><span className="eyebrow">The projection room</span><h2>Choose<br />a reel.</h2></div><div className="legacy-room__filters">{FILTERS.map((item) => <button key={item.id} className="tab" aria-pressed={filter === item.id} onClick={() => { setFilter(item.id); setSelectedId((item.id === 'all' ? EXHIBITS : EXHIBITS.filter((x) => x.category === item.id))[0].id); }}>{item.label}</button>)}</div></div>
          <div className="legacy-room__stage">
            <nav className="legacy-room__chapters" aria-label="Cinema history chapters">
              {filtered.map((item, index) => <button key={item.id} className={`chapter-button ${selected.id === item.id ? 'chapter-button--active' : ''}`} onClick={() => setSelectedId(item.id)}><span>{String(index + 1).padStart(2, '0')}</span><b>{item.title}</b><small>{item.year} · {item.era}</small></button>)}
            </nav>
            <article className="legacy-room__screen">
              <button className="legacy-room__image" onClick={() => setOpen(selected)} aria-label={`Open ${selected.title}`}><img src={selected.image} alt="" /><span className="legacy-room__screen-shade" /><span className="legacy-room__screen-mark">UCF / {selected.year}</span><span className="legacy-room__screen-play">+</span></button>
              <div className="legacy-room__detail"><div><span className="eyebrow">{selected.year} · {selected.era}</span><h3>{selected.title}</h3></div><div><p>{selected.caption}</p><a href={selected.sourceUrl} target="_blank" rel="noreferrer">Read archival source ↗</a></div></div>
            </article>
          </div>
        </div>
      </section>

      <section className="legacy-reel section">
        <div className="wrap"><div className="section-head section-head--split"><div><span className="eyebrow">The contact sheet</span><h2>Frames<br />in passing.</h2></div><p>Every movement leaves a trace. Select a frame to bring it back onto the projector.</p></div></div>
        <div className="legacy-reel__track">{EXHIBITS.map((item) => <button key={item.id} className={`legacy-reel__item ${selected.id === item.id ? 'legacy-reel__item--active' : ''}`} onClick={() => { setFilter('all'); setSelectedId(item.id); document.querySelector('#chapters')?.scrollIntoView({ behavior: 'smooth' }); }}><span><img src={item.image} alt="" loading="lazy" /></span><b>{item.year}</b><strong>{item.title}</strong></button>)}</div>
      </section>

      <section className="legacy-room-quote"><div className="wrap"><p>“The cinema is a matter of what’s in the frame and what’s out.”</p><span>— Martin Scorsese</span></div></section>

      <Modal open={!!open} onClose={() => setOpen(null)} label={open?.title}>{open && <article className="history-modal"><img src={open.image} alt="" /><div className="history-modal__copy"><span className="eyebrow">{open.year} · {open.era}</span><h3>{open.title}</h3><p>{open.caption}</p><a href={open.sourceUrl} target="_blank" rel="noreferrer">Read the source ↗</a><button className="btn" onClick={() => setOpen(null)}>Close chapter</button></div></article>}</Modal>
    </div>
  );
}
