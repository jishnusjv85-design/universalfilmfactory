import { Router } from 'express';
import { config } from '../config.js';
import rateLimit from 'express-rate-limit';
import { Content, Film, GalleryItem, Purchase, Booking, WatchCode, Payment } from '../models/index.js';
import { ah, optionalAuth, requireAuth } from '../middleware/auth.js';

const r = Router();

const activePurchase = (userId, contentId) =>
  Purchase.findOne({
    user: userId,
    content: contentId,
    $or: [{ expiresAt: null }, { expiresAt: { $exists: false } }, { expiresAt: { $gt: new Date() } }],
  });

/* Public pricing so the UI never hard-codes amounts */
r.get('/pricing', (_req, res) => res.json({ ...config.pricing, whatsapp: config.whatsappNumber }));

const media = (c) => ({ type: c.type, videoUrl: c.videoUrl, episodes: c.type === 'series' ? c.episodes : [] });
const TIER_NAME = { short: 'short film', film: 'feature film', series: 'web series' };
const cleanCode = (v) => String(v || '').replace(/\D/g, '');

// Brute-force guard: 10 wrong or right attempts per 15 minutes per IP
const redeemLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { error: 'Too many code attempts. Wait 15 minutes and try again.' },
});

/* ---------- Films ---------- */
r.get('/films', ah(async (_req, res) => {
  const films = await Film.find().sort({ order: 1, createdAt: -1 });
  const counts = await Booking.aggregate([
    { $match: { status: { $in: ['reserved', 'confirmed'] } } },
    { $group: { _id: '$film', n: { $sum: 1 } } },
  ]);
  const map = Object.fromEntries(counts.map((c) => [String(c._id), c.n]));
  res.json(films.map((f) => ({ ...f.toJSON(), bookingsCount: map[f.id] || 0 })));
}));

r.get('/films/:slug', ah(async (req, res) => {
  const film = await Film.findOne({ slug: req.params.slug });
  if (!film) return res.status(404).json({ error: 'Film not found.' });
  const bookingsCount = await Booking.countDocuments({ film: film.id, status: { $in: ['reserved', 'confirmed'] } });
  res.json({ ...film.toJSON(), bookingsCount });
}));

/* All promo videos across films, newest first */
r.get('/promos', ah(async (_req, res) => {
  const films = await Film.find({ 'promos.0': { $exists: true } }).sort({ order: 1 });
  const promos = films.flatMap((f) =>
    f.promos.map((p) => ({ ...p.toJSON(), filmSlug: f.slug, filmTitle: f.title, palette: f.palette }))
  );
  res.json(promos);
}));

/* ---------- Streaming catalogue ---------- */
r.get('/content', optionalAuth, ah(async (req, res) => {
  const filter = { published: true };
  if (req.query.type) filter.type = req.query.type;
  const items = await Content.find(filter).sort({ order: 1, createdAt: -1 });
  let owned = new Set();
  if (req.user) {
    const ps = await Purchase.find({ user: req.user.id });
    owned = new Set(ps.filter((p) => !p.expiresAt || p.expiresAt > new Date()).map((p) => String(p.content)));
  }
  res.json(items.map((c) => ({ ...c.toJSON(), price: config.pricing.content[c.type], owned: owned.has(c.id) })));
}));

r.get('/content/:slug', optionalAuth, ah(async (req, res) => {
  const c = await Content.findOne({ slug: req.params.slug, published: true });
  if (!c) return res.status(404).json({ error: 'Title not found.' });
  const owned = req.user ? Boolean(await activePurchase(req.user.id, c.id)) : false;
  res.json({ ...c.toJSON(), price: config.pricing.content[c.type], owned });
}));

/* Paid playback — media URLs only for owners, admins, or a valid watch code for this title */
r.get('/content/:slug/stream', optionalAuth, ah(async (req, res) => {
  const c = await Content.findOne({ slug: req.params.slug, published: true }).select('+videoUrl +episodes');
  if (!c) return res.status(404).json({ error: 'Title not found.' });
  const code = cleanCode(req.get('x-watch-code') || req.query.code);
  if (code) {
    const wc = await WatchCode.findOne({ code, status: 'used', content: c.id });
    if (wc) return res.json(media(c));
  }
  const owned = req.user && (req.user.role === 'admin' || (await activePurchase(req.user.id, c.id)));
  if (!owned) return res.status(402).json({ error: `Unlock this ${TIER_NAME[c.type]} for ₹${config.pricing.content[c.type]} to watch.` });
  res.json(media(c));
}));

/* Redeem a 6-digit watch code on a title */
r.post('/content/:slug/redeem', redeemLimit, optionalAuth, ah(async (req, res) => {
  const code = cleanCode(req.body?.code);
  if (code.length !== 6) return res.status(400).json({ error: 'Enter the 6-digit code we sent you on WhatsApp.' });
  const c = await Content.findOne({ slug: req.params.slug, published: true }).select('+videoUrl +episodes');
  if (!c) return res.status(404).json({ error: 'Title not found.' });

  const wc = await WatchCode.findOne({ code }).populate('content', 'title slug');
  if (!wc) return res.status(400).json({ error: 'That code is not valid. Check the 6 digits and try again.' });
  if (wc.purpose !== 'play')
    return res.status(400).json({ error: "This is a pre-booking code. Enter it on the film's page under Pre-book." });
  if (wc.tier !== c.type)
    return res.status(400).json({ error: `This code is for a ₹${config.pricing.content[wc.tier]} ${TIER_NAME[wc.tier]}. Use it on any ${TIER_NAME[wc.tier]}.` });
  if (wc.status === 'used' && String(wc.content?._id) !== c.id)
    return res.status(409).json({ error: `This code has already been used for "${wc.content?.title || 'another title'}".` });

  if (wc.status === 'unused') {
    // Atomic claim so one code cannot unlock two titles at the same moment
    const claimed = await WatchCode.findOneAndUpdate(
      { _id: wc.id, status: 'unused' },
      { $set: { status: 'used', content: c.id, usedAt: new Date(), ...(req.user ? { user: req.user.id } : {}) } },
      { new: true }
    );
    if (!claimed) return res.status(409).json({ error: 'This code was just used. Ask us for a new one on WhatsApp.' });
    if (req.user) {
      await Payment.create({
        user: req.user.id, purpose: 'content', refId: c.id, amount: config.pricing.content[c.type],
        orderId: `wa_${code}_${Date.now()}`, provider: 'whatsapp', status: 'paid', appliedAt: new Date(),
      });
    }
    if (req.user && !(await activePurchase(req.user.id, c.id))) {
      await Purchase.create({ user: req.user.id, content: c.id, amount: config.pricing.content[c.type] });
    }
  }
  res.json({ ok: true, ...media(c) });
}));

/* ---------- Gallery ---------- */
r.get('/gallery', ah(async (_req, res) => {
  res.json(await GalleryItem.find().sort({ year: -1, order: 1 }));
}));

export default r;
