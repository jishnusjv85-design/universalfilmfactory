import { Router } from 'express';
import { config } from '../config.js';
import { Content, Film, GalleryItem, Purchase, Booking } from '../models/index.js';
import { ah, optionalAuth, requireAuth } from '../middleware/auth.js';

const r = Router();

const activePurchase = (userId, contentId) =>
  Purchase.findOne({
    user: userId,
    content: contentId,
    $or: [{ expiresAt: null }, { expiresAt: { $exists: false } }, { expiresAt: { $gt: new Date() } }],
  });

/* Public pricing so the UI never hard-codes amounts */
r.get('/pricing', (_req, res) => res.json(config.pricing));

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

/* Paid playback — only returns media URLs once purchased */
r.get('/content/:slug/stream', requireAuth, ah(async (req, res) => {
  const c = await Content.findOne({ slug: req.params.slug, published: true }).select('+videoUrl +episodes');
  if (!c) return res.status(404).json({ error: 'Title not found.' });
  const owned = req.user.role === 'admin' || (await activePurchase(req.user.id, c.id));
  if (!owned) return res.status(402).json({ error: `Unlock this ${c.type} for ₹${config.pricing.content[c.type]} to watch.` });
  res.json({
    type: c.type,
    videoUrl: c.videoUrl,
    episodes: c.type === 'series' ? c.episodes : [],
  });
}));

/* ---------- Gallery ---------- */
r.get('/gallery', ah(async (_req, res) => {
  res.json(await GalleryItem.find().sort({ year: -1, order: 1 }));
}));

export default r;
