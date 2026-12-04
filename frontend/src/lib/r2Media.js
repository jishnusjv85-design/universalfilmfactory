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

export function useR2Promos(promos = []) {
  const slots = useR2Slots('promo', 6);
  return mergePromoSlots(promos, slots);
}
