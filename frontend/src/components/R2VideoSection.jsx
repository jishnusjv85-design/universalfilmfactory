import { useState } from 'react';
import { useR2Slots } from '../lib/r2Media.js';
import { ScreenButton, VideoModal } from './ui.jsx';

// Public previews only. Full paid films and episodes remain on the authenticated playback path.
export default function R2VideoSection({ section, positions, title }) {
  const slots = useR2Slots(section, positions);
  const [video, setVideo] = useState(null);
  const last = slots.reduce((n, slot, i) => slot.videoUrl ? i + 1 : n, 0);
  if (!last) return null;
  return (
    <div style={{ marginTop: '2rem', marginBottom: '2rem' }}>
      <h3 style={{ marginBottom: '1.25rem' }}>{title}</h3>
      <div className="promo-grid">
        {slots.slice(0, last).map((slot) => (
          <ScreenButton key={slot.position} promo={{ ...slot, title: title + ' · ' + slot.position,
            filmTitle: 'Universal Cinema Factory', empty: !slot.videoUrl }} onPlay={setVideo} />
        ))}
      </div>
      <VideoModal video={video} onClose={() => setVideo(null)} />
    </div>
  );
}
