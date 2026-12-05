import { useEffect, useState } from 'react';

export const MEDIA_BASE = (import.meta.env.VITE_MEDIA_BASE_URL || 'https://media.universalcinemafactory.com').replace(/\/+$/, '');
export const slotNumbers = (count) => Array.from({ length: count }, (_, i) => String(i + 1).padStart(2, '0'));

async function existingAsset(path, signal) {
  const url = MEDIA_BASE + '/' + path;
  try {
    const response = await fetch(url, { method: 'HEAD', cache: 'no-store', signal });
    if (!response.ok) return '';
    const type = response.headers.get('Content-Type') || '';
    if (path.endsWith('.mp4') && type.includes('text/html')) return '';
    const etag = response.headers.get('ETag');
    return etag ? url + '?v=' + encodeURIComponent(etag) : url;
  } catch {
    return '';
  }
}

export function useR2Slots(section, positions) {
  const keys = (typeof positions === 'number' ? slotNumbers(positions) : positions).join(',');
  const [state, setState] = useState({ key: '', slots: [] });
  const lookup = section + ':' + keys;
  useEffect(() => {
    const controller = new AbortController();
    const refresh = async () => {
      const timer = setTimeout(() => controller.abort(), 12000);
      const slots = await Promise.all(keys.split(',').filter(Boolean).map(async (position) => {
        const prefix = section + '/' + position;
        const videoUrl = await existingAsset(prefix + '/video.mp4', controller.signal);
        const thumbnail = videoUrl ? await existingAsset(prefix + '/thumbnail.webp', controller.signal) : '';
        return { position, videoUrl, thumbnail };
      }));
      clearTimeout(timer);
      if (!controller.signal.aborted) setState({ key: lookup, slots });
    };
    refresh();
    return () => controller.abort();
  }, [section, keys, lookup]);
  return state.key === lookup ? state.slots : [];
}

// Keep slot numbers fixed, including gaps. Never expose paid full-length URLs here.
export function mergePromoSlots(existing, slots, label = 'Promo') {
  let length = existing.length;
  slots.forEach((slot, i) => { if (slot.videoUrl) length = Math.max(length, i + 1); });
  return Array.from({ length }, (_, i) => {
    const old = existing[i];
    const slot = slots[i];
    const position = slot?.position || String(i + 1).padStart(2, '0');
    if (slot?.videoUrl) return { ...old, id: old?.id || label + '-' + position, title: old?.title || label + ' ' + position,
      filmTitle: old?.filmTitle || 'Universal Cinema Factory', videoUrl: slot.videoUrl, thumbnail: slot.thumbnail || old?.thumbnail || '' };
    return old || { id: label + '-empty-' + position, title: label + ' ' + position, filmTitle: 'Coming soon', empty: true };
  });
}

// Verified current promo objects, used when the dynamic serverless feed is unavailable.
// Keys are encoded segment by segment, including spaces, Unicode and parentheses.
const PROMO_SNAPSHOT = [
  {
    "key": "promo/01/video_watermark_removed.mp4",
    "title": "UCF Promo 01",
    "size": 6520142,
    "updatedAt": "2026-12-04T15:28:34.448Z"
  },
  {
    "key": "promo/02/Universal_Cinema_Factory_promo_s…_364c042b_1080p.mp4",
    "title": "Universal Cinema Factory Promo",
    "size": 17210412,
    "updatedAt": "2026-12-04T15:29:14.081Z"
  },
  {
    "key": "promo/03/gemini_generated_video_ea5f874b.mp4",
    "title": "UCF Promo 03",
    "size": 9817572,
    "updatedAt": "2026-12-04T15:29:47.875Z"
  },
  {
    "key": "promo/04/gemini_generated_video_d93ac69f.mp4",
    "title": "UCF Promo 04",
    "size": 6459227,
    "updatedAt": "2026-12-04T15:30:11.529Z"
  },
  {
    "key": "promo/05/kerala-local-vocal-2027-2028-widescreen (1).webm",
    "title": "Kerala Local Vocal 2027–2028",
    "size": 7325608,
    "updatedAt": "2026-12-04T15:30:31.457Z"
  },
  {
    "key": "promo/06/my-movie-investor-pitch.webm",
    "title": "My Movie — Investor Pitch",
    "size": 11898226,
    "updatedAt": "2026-12-04T15:30:54.639Z"
  },
  {
    "key": "promo/06/the-visual-factory-widescreen-new-music.mp4",
    "title": "The Visual Factory",
    "size": 10178148,
    "updatedAt": "2026-12-04T15:30:49.473Z"
  }
];
const fromObject = (o) => ({...o,id:'r2:'+o.key,kind:'teaser',filmTitle:'Universal Cinema Factory',videoUrl:MEDIA_BASE+'/'+o.key.split('/').map(encodeURIComponent).join('/'),thumbnail:'',source:'r2'});
const snapshot = PROMO_SNAPSHOT.map(fromObject);
let libraryCache = null;
export function useR2Library() {
  const [videos, setVideos] = useState(() => libraryCache || snapshot);
  useEffect(() => {
    let live = true;
    const controller = new AbortController();
    fetch('/api/r2-videos', { headers: { Accept: 'application/json' }, signal:controller.signal })
      .then(r=>r.ok?r.json():null)
      .then(d=>{
        if (!d?.configured || !Array.isArray(d.videos)) return;
        libraryCache = d.videos.filter(v=>typeof v.key==='string' && v.key.startsWith('promo/') && v.videoUrl).map(v=>({...v,kind:v.kind||'teaser',source:'r2'}));
        if(live) setVideos(libraryCache);
      })
      .catch(()=>{});
    return ()=>{live=false;controller.abort();};
  }, []);
  return videos;
}
const plain = u => {
  const value = String(u || '').split('?')[0];
  try { return decodeURIComponent(value); } catch { return value; }
};
export function uniquePromos(promos) {
  const seen = new Set();
  return promos.filter(p=>{
    if(!p?.videoUrl || p.empty) return false;
    const k=plain(p.videoUrl);
    if(seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
// Hide only the retired sample catalogue promos, not real R2 uploads.
const retiredTitles = {
  'coming soon': ['official teaser', 'release date announcement'],
  'ninth reel': ['day 1 on set'],
  'premadavanam': ['day 1 on set'],
  'monsoon ledger': ['first look motion poster'],
  'sardar modi': ['first look motion poster'],
  'kalari nights': ['announcement video'],
  '3k: krishna kuchela kamsa': ['announcement video']
};
const normalizePromo = value => String(value || '').trim().toLowerCase().replace(/\s+/g,' ');
export function isRetiredPromo(p, filmTitle = '') {
  if (!p || p.source === 'r2') return false;
  const film = normalizePromo(filmTitle || p.filmTitle || String(p.filmSlug || '').replaceAll('-', ' '));
  return (retiredTitles[film] || []).includes(normalizePromo(p.title));
}
/** Public promo uploads and non-retired catalogue/numbered-slot promos. */
export function useR2Promos(promos = []) {
  const slots = useR2Slots('promo', 6);
  const library = useR2Library();
  const merged = mergePromoSlots(promos.filter(p => !isRetiredPromo(p)), slots);
  return uniquePromos([...library,...merged]).filter(p => !isRetiredPromo(p));
}
