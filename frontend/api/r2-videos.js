// Vercel serverless function: lists videos only within the public promo/ prefix
// so the teaser and trailer section can show them without fixed file names.
//
// Vercel -> frontend project -> Settings -> Environment Variables (server-only, no VITE_ prefix):
//   R2_ACCOUNT_ID         Cloudflare account ID
//   R2_ACCESS_KEY_ID      R2 API token with "Object Read only" permission
//   R2_SECRET_ACCESS_KEY
//   R2_BUCKET             bucket name
//   R2_PUBLIC_URL         public address of the bucket, e.g. https://media.universalcinemafactory.com
//   R2_VIDEO_PREFIX       optional: only list keys starting with this, e.g. "trailers/"
//   R2_EXCLUDE_PREFIXES   optional: comma-separated prefixes to skip, e.g. "paid/,private/"
import { AwsClient } from 'aws4fetch';

const VIDEO = /\.(mp4|m4v|webm|mov)$/i;
const IMAGE = /\.(webp|jpe?g|png|avif)$/i;

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'");
const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`));
  return m ? decode(m[1]) : '';
};

export function parseList(xml) {
  const items = [...xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)].map((m) => ({
    key: tag(m[1], 'Key'),
    size: Number(tag(m[1], 'Size') || 0),
    lastModified: tag(m[1], 'LastModified'),
  }));
  return { items, next: tag(xml, 'IsTruncated') === 'true' ? tag(xml, 'NextContinuationToken') : '' };
}

/** "promo/01/video.mp4" -> "Promo 01"; "trailers/kalari-first-look.mp4" -> "Kalari first look" */
export function titleFor(key) {
  const parts = key.split('/');
  const file = parts.pop().replace(VIDEO, '');
  const words = (/^(video|main|index)$/i.test(file) && parts.length ? parts.join(' ') : file)
    .replace(/[-_.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : 'Video';
}

const promoNames = {
  "promo/01/video_watermark_removed.mp4": "UCF Promo 01",
  "promo/02/Universal_Cinema_Factory_promo_s…_364c042b_1080p.mp4": "Universal Cinema Factory Promo",
  "promo/03/gemini_generated_video_ea5f874b.mp4": "UCF Promo 03",
  "promo/04/gemini_generated_video_d93ac69f.mp4": "UCF Promo 04",
  "promo/05/kerala-local-vocal-2027-2028-widescreen (1).webm": "Kerala Local Vocal 2027–2028",
  "promo/06/my-movie-investor-pitch.webm": "My Movie — Investor Pitch",
  "promo/06/the-visual-factory-widescreen-new-music.mp4": "The Visual Factory"
};
const promoTitle = key => promoNames[key] || titleFor(key);

export function buildVideos(objects, publicBase, { prefix = '', exclude = [] } = {}) {
  const base = publicBase.replace(/\/+$/, '');
  const url = (key) => `${base}/${key.split('/').map(encodeURIComponent).join('/')}`;
  const images = new Set(objects.filter((o) => IMAGE.test(o.key)).map((o) => o.key));
  const thumbFor = (key) => {
    const dir = key.includes('/') ? key.slice(0, key.lastIndexOf('/') + 1) : '';
    const stem = key.replace(VIDEO, '');
    const candidates = [
      ...['webp', 'jpg', 'jpeg', 'png', 'avif'].map((e) => `${stem}.${e}`),
      ...['thumbnail', 'thumb', 'poster', 'cover'].flatMap((n) => ['webp', 'jpg', 'png'].map((e) => `${dir}${n}.${e}`)),
    ];
    const hit = candidates.find((c) => images.has(c));
    return hit ? url(hit) : '';
  };
  return objects
    .filter((o) => VIDEO.test(o.key) && o.size > 0 && o.key.startsWith(prefix) && !exclude.some((p) => p && o.key.startsWith(p)))
    .sort((a, b) => (b.lastModified || '').localeCompare(a.lastModified || ''))
    .map((o) => ({
      id: `r2:${o.key}`,
      key: o.key,
      title: promoTitle(o.key),
      kind: 'teaser',
      filmTitle: 'Universal Cinema Factory',
      videoUrl: url(o.key),
      thumbnail: thumbFor(o.key),
      size: o.size,
      updatedAt: o.lastModified,
      source: 'r2',
    }));
}

export default async function handler(req, res) {
  const { R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET } = process.env;
  const publicBase = process.env.R2_PUBLIC_URL || process.env.VITE_MEDIA_BASE_URL || 'https://media.universalcinemafactory.com';
  if (!R2_ACCOUNT_ID || !R2_ACCESS_KEY_ID || !R2_SECRET_ACCESS_KEY || !R2_BUCKET) {
    res.status(200).json({ configured: false, videos: [] });
    return;
  }
  const client = new AwsClient({ accessKeyId: R2_ACCESS_KEY_ID, secretAccessKey: R2_SECRET_ACCESS_KEY, service: 's3', region: 'auto' });
  // Never include paid or other bucket media in the public teaser feed.
  const requestedPrefix = process.env.R2_VIDEO_PREFIX || 'promo/';
  const prefix = requestedPrefix.startsWith('promo/') ? requestedPrefix : 'promo/';
  const exclude = (process.env.R2_EXCLUDE_PREFIXES || '').split(',').map((s) => s.trim()).filter(Boolean);
  try {
    const objects = [];
    let token = '';
    for (let page = 0; page < 20; page++) {
      const q = new URLSearchParams({ 'list-type': '2', 'max-keys': '1000' });
      if (prefix) q.set('prefix', prefix);
      if (token) q.set('continuation-token', token);
      const r = await client.fetch(`https://${R2_ACCOUNT_ID}.r2.cloudflarestorage.com/${encodeURIComponent(R2_BUCKET)}?${q}`);
      if (!r.ok) throw new Error(`R2 list failed (${r.status}): ${(await r.text()).slice(0, 200)}`);
      const { items, next } = parseList(await r.text());
      objects.push(...items);
      if (!next) break;
      token = next;
    }
    // New uploads show up within a minute; the CDN keeps serving the last list while it refreshes
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=300');
    res.status(200).json({ configured: true, videos: buildVideos(objects, publicBase, { prefix, exclude }) });
  } catch (e) {
    console.error(e);
    res.status(502).json({ configured: true, error: 'Could not list the video bucket.', videos: [] });
  }
}
