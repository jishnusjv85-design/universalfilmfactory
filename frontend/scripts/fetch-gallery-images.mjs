// Downloads the cinema gallery's images from Wikimedia Commons into public/images/gallery/
// and saves their credits/licenses to src/lib/galleryCredits.json, so visitors'
// browsers never call Wikimedia (which rate-limits hotlinked full-size originals).
//
// Run after adding or changing exhibits in src/lib/cinemaGallery.js:
//   cd frontend && node scripts/fetch-gallery-images.mjs
// Already-downloaded images are skipped; pass --force to download everything again.
// Then commit public/images/gallery/ and src/lib/galleryCredits.json.
import { mkdir, writeFile, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { rooms, media, galleryPath } from '../src/lib/cinemaGallery.js';

const WIDTH = 960;                // thumbnail width; smaller originals are kept as they are
const PAUSE_MS = 1500;            // one download at a time, politely spaced
const UA = 'UCF-gallery-builder/1.0 (https://universalcinemafactory.com; one-time image download)';
const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const outDir = path.join(root, 'public');
const creditsFile = path.join(root, 'src/lib/galleryCredits.json');
const force = process.argv.includes('--force');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const plain = (html = '') => html.replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim();

async function get(url, tries = 5) {
  for (let i = 1; ; i++) {
    const res = await fetch(url, { headers: { 'User-Agent': UA } });
    if (res.ok) return res;
    if (i >= tries || ![429, 500, 502, 503, 504].includes(res.status)) throw new Error(`${res.status} for ${url}`);
    const wait = (Number(res.headers.get('retry-after')) || 10 * i) * 1000;
    console.log(`  ${res.status}, waiting ${wait / 1000}s`);
    await sleep(wait);
  }
}

// Every image the gallery shows (exhibits + hero), keyed by Commons file name
const images = new Map();
for (const img of [media.horse, ...rooms.flatMap((r) => r.items.map((i) => i.image))]) {
  if (img?.file) images.set(img.file, img);
}
const local = new Map([...images.keys()].map((f) => [f, galleryPath(f)]));
const clash = [...local.values()].filter((p, i, a) => a.indexOf(p) !== i);
if (clash.length) throw new Error('Two images map to the same local file: ' + clash.join(', '));
console.log(`${images.size} images`);

// One API request per 50 files returns both the thumbnail URL and the credit metadata
const info = new Map();
const files = [...images.keys()];
for (let i = 0; i < files.length; i += 50) {
  const params = new URLSearchParams({
    action: 'query', format: 'json', formatversion: '2', prop: 'imageinfo',
    iiprop: 'url|extmetadata', iiurlwidth: String(WIDTH),
    iiextmetadatafilter: 'Artist|LicenseShortName|LicenseUrl',
    titles: files.slice(i, i + 50).map((f) => 'File:' + f).join('|'),
  });
  const data = await (await get('https://commons.wikimedia.org/w/api.php?' + params)).json();
  const norm = new Map((data.query.normalized || []).map((n) => [n.to, n.from]));
  for (const page of data.query.pages) {
    const file = (norm.get(page.title) || page.title).replace(/^File:/, '');
    if (page.missing || !page.imageinfo) { console.log('  NOT ON COMMONS:', file); continue; }
    info.set(file, page.imageinfo[0]);
  }
  await sleep(PAUSE_MS);
}

const credits = {};
let downloaded = 0, skipped = 0, failed = 0;
await mkdir(path.join(outDir, 'images/gallery'), { recursive: true });
for (const [file, img] of images) {
  const ii = info.get(file);
  const m = ii?.extmetadata || {};
  credits[file] = {
    credit: plain(m.Artist?.value) || img.credit,
    license: plain(m.LicenseShortName?.value) || img.license,
    url: /^https?:\/\//.test(m.LicenseUrl?.value || '') ? m.LicenseUrl.value : null,
  };
  const dest = path.join(outDir, local.get(file));
  if (!force && await access(dest).then(() => true, () => false)) { skipped++; continue; }
  const src = ii?.thumburl || ii?.url;
  if (!src) { failed++; continue; }
  try {
    const bytes = Buffer.from(await (await get(src)).arrayBuffer());
    await writeFile(dest, bytes);
    downloaded++;
    console.log(`  ${local.get(file)}  ${Math.round(bytes.length / 1024)} KB`);
  } catch (e) {
    failed++;
    console.log('  FAILED', file, e.message);
  }
  await sleep(PAUSE_MS);
}

await writeFile(creditsFile, JSON.stringify(credits, null, 2) + '\n');
console.log(`downloaded ${downloaded}, already had ${skipped}, failed ${failed}; credits -> src/lib/galleryCredits.json`);
if (failed) process.exitCode = 1;
