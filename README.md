# Universal Cinema Factory — web application

Promo videos, film pre-booking (₹100 → ₹900 → 12 tickets), pay-per-title streaming (UCF Play: ₹10 short / ₹20 film / ₹50 whole series), and a legacy gallery.

```
ucf/
├── frontend/   React 18 + Vite, framer-motion + Lenis animations  → deploy on Vercel
└── backend/    Node 20 + Express + MongoDB + Razorpay              → Docker / PM2 / Vercel
```

The two are deployed separately. The frontend only needs one variable, `VITE_API_URL`.

---

## 1. Business rules (as built)

| Rule | Where it lives |
|---|---|
| Pre-booking opens when a film's stage is **Shooting** (also allowed in **In the edit** and **Release date set**). Closed for **Announced** and **In theatres**. | `backend/src/routes/bookings.js` |
| Step 1: pay **₹100** → booking is `reserved`. | same |
| Admin sets the release date (Studio admin → Films → *Set release date*). That opens the **₹900** balance for everyone with a reservation. | `routes/admin.js` → `confirm-release` |
| Step 2: pay ₹900 → booking is `confirmed` and **12 unique ticket codes** (with QR) are issued. | `services/payments.js` → `markPaid` |
| After the release date is set, new visitors can also pay **₹1,000 in one go**. | `bookings.js` (`payFull`) |
| Theatre staff admit a ticket by code (Studio admin → *Admit tickets*). Each code works once. A `theatre` role can do this without full admin access. | `routes/admin.js` → `tickets/redeem` |
| UCF Play: short ₹10, film ₹20, series ₹50 (all episodes). The video URL is **never sent** to the browser until the title is unlocked. | `routes/catalog.js` → `/content/:slug/stream` |
| **Payments go through Razorpay** once the keys are set: ₹100 reservation, ₹900 balance, ₹1,000 full pre-booking and every UCF Play title. Customers sign in first. Without keys (or with test keys, for anyone who is not an admin or in `PAYMENT_TESTERS`) the site falls back to WhatsApp and codes. | `services/payments.js` → `canPayOnline` |
| **UCF Play price**: every title is ₹2 until the launch date set in Studio admin → *UCF Play*, then ₹20. | `services/pricing.js` |
| **WhatsApp fallback for pre-booking**: *Reserve for ₹100*, *Pay ₹1,000* and the ₹900 balance in *My tickets* open a pre-filled WhatsApp chat; the studio creates a booking code for that film in Studio admin → *Payment codes*, and the signed-in customer enters it on the film page (*I have a booking code*). ₹100 → reserved; ₹900 or ₹1,000 → 12 tickets issued. Codes are tied to one film, used once, and a balance code only works after the release date is set. | `routes/bookings.js` → `/bookings/redeem` |
| **WhatsApp fallback for UCF Play**: the viewer taps *Pay on WhatsApp* (opens a chat with `WHATSAPP_NUMBER`, message pre-filled), pays by UPI, and the studio sends a **6-digit watch code** created in Studio admin → *Payment codes*. The code works on any one title of its type, keeps working on that title on that device, and can't be reused on another. No account needed. Code attempts are limited to 10 per 15 minutes per IP. | `routes/catalog.js` → `/content/:slug/redeem`, `routes/admin.js` → `/admin/codes` |
| Every price is set in env vars on the server; the UI reads them from `/api/pricing`. | `backend/.env` |

Payments are idempotent: the effect (reserve / issue tickets / unlock) is applied once, whether it arrives from the checkout callback or the Razorpay webhook.

---

## 2. Run locally

```bash
# backend (needs MongoDB on 27017, or use docker compose below)
cd backend
cp .env.example .env          # for local testing: PAYMENT_MODE=mock and ALLOW_MOCK_PAYMENTS=true
npm install
npm run seed                  # demo films, UCF Play titles, gallery
npm run dev                   # http://localhost:4000/api/health

# frontend
cd ../frontend
cp .env.example .env.local
echo "VITE_API_URL=http://localhost:4000" > .env.local
npm install
npm run dev                   # http://localhost:5173
```

Create your admin: register on the site, then `npm run make-admin -- you@example.com` in `backend/`.

**WhatsApp number:** the studio's number is **+91 80750 05115**, the default everywhere. To change it, set `WHATSAPP_NUMBER` (digits, with country code) in `backend/.env`, or `VITE_WHATSAPP_NUMBER` on Vercel in demo mode.

**Demo mode:** if `VITE_API_URL` is empty, the frontend runs with no backend at all. Data lives in the browser, payments open a simulated pay sheet, and a small "Demo mode" badge is shown. Demo admin login: `admin@ucf.demo` / `admin123`. Use this to show the client the full flow on Vercel today.

---

## 3. Deploy the frontend on Vercel

1. Push the repo to GitHub, then on Vercel: **Add New → Project → import repo**.
2. **Root Directory:** `frontend`. Framework is detected as Vite (`vercel.json` is included; it also handles SPA routes such as `/films/ninth-reel`).
3. Environment variable: `VITE_API_URL=https://api.yourdomain.com` (leave empty for demo mode).
4. Deploy. Add your domain under **Settings → Domains**.

---

## 4. Deploy the backend (pick one)

### Option A — Docker on any VPS (recommended)

One command on Ubuntu with nginx (installs Docker, starts API + MongoDB, adds the nginx site for
`api.universalcinemafactory.com`, gets SSL). Safe to re-run for updates:

```bash
git -C /opt/ucf pull || git clone https://github.com/jishnusjv85-design/universalfilmfactory.git /opt/ucf
sudo bash /opt/ucf/backend/deploy.sh
```

Manual equivalent:

```bash
cd backend
cp .env.example .env     # set JWT_SECRET, CORS_ORIGINS, Razorpay keys
docker compose up -d --build              # API on :4000 + MongoDB with a persistent volume
docker compose exec api node src/seed.js  # optional demo content
```

Put nginx in front (`nginx.conf.example`) and run `certbot --nginx -d api.yourdomain.com`.

### Option B — PM2 without Docker

```bash
cd backend && npm ci --omit=dev
cp .env.example .env     # MONGODB_URI → Atlas or local mongod
pm2 start ecosystem.config.cjs && pm2 save && pm2 startup
```

### Option C — Vercel serverless (zero servers)

1. Create a free MongoDB Atlas cluster; allow access from `0.0.0.0/0`.
2. New Vercel project from the same repo, **Root Directory:** `backend`.
3. Add all variables from `.env.example` (with `MONGODB_URI` = Atlas string).
4. The API is then at `https://<backend-project>.vercel.app/api/...` — use that origin as the frontend's `VITE_API_URL`.

Fine for launch traffic. Move to Option A if you need long-running jobs (notifications, video processing).

### Check a deployment

With `PAYMENT_MODE=mock` and `ALLOW_MOCK_PAYMENTS=true` (never on the live server), run the end-to-end check (registers a user, reserves, confirms a release, pays the balance, issues and redeems a ticket, buys a series):

```bash
API=https://api.yourdomain.com ADMIN_EMAIL=you@example.com ADMIN_PASSWORD=... node smoke-test.mjs
```

Then switch `PAYMENT_MODE=razorpay`.

---

## 5. Razorpay

1. Dashboard → **Account & Settings → API keys** → generate. Put them in `RAZORPAY_KEY_ID` / `RAZORPAY_KEY_SECRET`. Start with **test** keys.
2. Dashboard → **Webhooks** → add `https://universalcinemafactory.com/api/payments/webhook`, events `payment.captured` and `order.paid`, and set a secret → `RAZORPAY_WEBHOOK_SECRET`.
3. Set `PAYMENT_MODE=razorpay` and restart.

UPI, cards, netbanking and wallets all work through the standard Checkout.

---

## 6. Replace before launch

Everything below is placeholder content so the site looks complete in the demo:

- **Videos and thumbnails** — Google's public sample bucket (Blender open movies, CC-BY). Replace with UCF promos in Studio admin.
- **Gallery photos** — random stock photos from picsum.photos. Upload real stills to your storage/CDN and paste URLs in Studio admin → Gallery.
- **Timeline milestones** (2010, 2012, …) — `frontend/src/components/sections.jsx` → `MILESTONES`.
- **Contact email/phone** — `frontend/src/components/Layout.jsx` footer.
- **Director/cast names** — Studio admin → Films.
- **Posters** — without an image, a poster is generated from the film's two colours. Add a poster URL to use real key art.

## 7. Recommended for production

- **Video protection:** paid URLs are hidden until purchase, but a plain MP4 link can be shared once someone has it. Host paid titles on **Bunny Stream**, **Cloudflare Stream** or **S3 + CloudFront signed URLs** (HLS) and have `/content/:slug/stream` return short-lived signed URLs.
- **Login by mobile OTP** (MSG91 / Twilio / Firebase) is more natural for this audience than passwords.
- **Notifications** when a release date is set — the hook point is marked in `routes/admin.js` (`confirm-release`). WhatsApp or SMS works best.
- **GST invoices** and a written refund policy for the ₹100 reservation.

## 8. Decisions to confirm with the client

1. What happens to the ₹100 if a customer never pays the balance — refund, credit, or forfeit?
2. Can one person make several bookings for the same film? (Currently yes.)
3. UCF Play access: lifetime (current default) or limited, e.g. 30 days? Set with `ACCESS_DAYS`.
4. List of partner theatres, and whether theatre staff get their own `theatre` logins for scanning tickets.

## Every R2 video in the teaser and trailer section

`frontend/api/r2-videos.js` is a Vercel function that lists the R2 bucket and returns every video
(`.mp4`, `.m4v`, `.webm`, `.mov`), newest first. The Promos page and the home page's teaser and trailer
section show all of them, ahead of the film promos, with no fixed file names. New uploads appear within
about a minute.

Setup, once:
1. Cloudflare → **R2 → Manage R2 API Tokens → Create API token**, permission **Object Read only**, limited to the bucket.
2. Vercel → frontend project → **Settings → Environment Variables** (no `VITE_` prefix; these stay on the server):
   `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `R2_PUBLIC_URL` (e.g. `https://media.universalcinemafactory.com`).
   Optional: `R2_VIDEO_PREFIX` (list one folder only) and `R2_EXCLUDE_PREFIXES` (e.g. `paid/,private/`).
3. Redeploy. Check `https://<site>/api/r2-videos`: it should list your videos.

Titles come from file names (`kalari-first-look.mp4` → "Kalari first look"; `promo/01/video.mp4` → "Promo 01").
A picture next to the video with the same name (`kalari-first-look.jpg`), or `thumbnail.webp` in its folder,
is used as the tile image; otherwise a frame from the video is shown. Playback needs only the public URL, not CORS.

## R2 public website media

The frontend checks the public R2 bucket via `https://media.universalcinemafactory.com` (override with `VITE_MEDIA_BASE_URL`). Upload `video.mp4` and optionally `thumbnail.webp` in each slot. No redeploy is needed for later uploads once this frontend version is deployed; a new page visit checks the objects. Missing objects keep existing promo media or hide empty sections. Slots are numbered from 01 and gaps do not shift subsequent boxes. The home studio screen uses `home/main-teaser/video.mp4`; launch teasers use `home/01`–`home/04`. Promo page and homepage promo feature use `promo/01`–`promo/06`. Pre-book, UCF, legacy, films, short videos and web series have their own numbered public preview sections. Other video areas use `other/about/video.mp4` and `other/videos/video.mp4`.

**Public previews only.** Do not upload pay-per-view full films or episodes to the public bucket. Existing authenticated streaming and watch-code paths are unchanged. R2 CORS must allow the site origin and GET/HEAD, with ETag exposed. For immediate replacements when the CDN has a stale object, purge that URL from Cloudflare cache.
