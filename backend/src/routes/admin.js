import { Router } from 'express';
import crypto from 'node:crypto';
import { Booking, Content, Film, GalleryItem, Payment, Purchase, User, WatchCode } from '../models/index.js';
import { setPlayLaunch } from '../services/pricing.js';
import { ah, requireRole } from '../middleware/auth.js';

const r = Router();

const slugify = (s) =>
  String(s || '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');

/* ---------- Ticket redemption (admin or partner theatre staff) ---------- */
r.post('/tickets/redeem', requireRole('admin', 'theatre'), ah(async (req, res) => {
  const code = String(req.body?.code || '').trim().toUpperCase();
  const theatre = req.body?.theatre || req.user.name;
  const booking = await Booking.findOne({ 'tickets.code': code }).populate('film', 'title').populate('user', 'name email');
  if (!booking) return res.status(404).json({ error: 'No ticket with this code.' });
  const t = booking.tickets.find((x) => x.code === code);
  if (t.redeemedAt)
    return res.status(409).json({ error: `Already used on ${t.redeemedAt.toLocaleString('en-IN')} at ${t.theatre}.` });
  t.redeemedAt = new Date();
  t.theatre = theatre;
  await booking.save();
  res.json({ ok: true, film: booking.film.title, holder: booking.user.name, code, remaining: booking.tickets.filter((x) => !x.redeemedAt).length });
}));

r.use(requireRole('admin'));

r.get('/stats', ah(async (_req, res) => {
  const [codesUsed, codesUnused] = await Promise.all([
    WatchCode.countDocuments({ status: 'used' }),
    WatchCode.countDocuments({ status: 'unused' }),
  ]);
  const [users, reserved, confirmed, revenue, purchases] = await Promise.all([
    User.countDocuments(),
    Booking.countDocuments({ status: 'reserved' }),
    Booking.countDocuments({ status: 'confirmed' }),
    Payment.aggregate([{ $match: { status: 'paid' } }, { $group: { _id: '$purpose', total: { $sum: '$amount' }, n: { $sum: 1 } } }]),
    Purchase.countDocuments(),
  ]);
  res.json({ users, reserved, confirmed, purchases, revenue, codesUsed, codesUnused });
}));

/* ---------- Generic CRUD helper ---------- */
function crud(path, Model, { select = '' } = {}) {
  r.get(`/${path}`, ah(async (_req, res) => res.json(await Model.find().select(select).sort({ order: 1, createdAt: -1 }))));
  r.post(`/${path}`, ah(async (req, res) => {
    const body = { ...req.body };
    if ('slug' in Model.schema.paths && !body.slug) body.slug = slugify(body.title);
    res.status(201).json(await Model.create(body));
  }));
  r.put(`/${path}/:id`, ah(async (req, res) => {
    const doc = await Model.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true }).select(select);
    if (!doc) return res.status(404).json({ error: 'Not found.' });
    res.json(doc);
  }));
  r.delete(`/${path}/:id`, ah(async (req, res) => {
    await Model.findByIdAndDelete(req.params.id);
    res.json({ ok: true });
  }));
}

crud('films', Film);
crud('content', Content, { select: '+videoUrl +episodes' });
crud('gallery', GalleryItem);

/* Announce the release date: opens the ₹900 balance for everyone who reserved */
r.post('/films/:id/confirm-release', ah(async (req, res) => {
  const date = new Date(req.body?.releaseDate);
  if (Number.isNaN(date.getTime())) return res.status(400).json({ error: 'Provide a valid releaseDate.' });
  const film = await Film.findByIdAndUpdate(req.params.id, { status: 'release_confirmed', releaseDate: date }, { new: true });
  if (!film) return res.status(404).json({ error: 'Film not found.' });
  const awaitingBalance = await Booking.countDocuments({ film: film.id, status: 'reserved' });
  // Hook point: notify these users by email/SMS/WhatsApp that their balance is open.
  res.json({ film, awaitingBalance });
}));

r.get('/bookings', ah(async (req, res) => {
  const filter = { status: { $ne: 'pending' } };
  if (req.query.film) filter.film = req.query.film;
  const rows = await Booking.find(filter)
    .populate('user', 'name email phone city')
    .populate('film', 'title')
    .sort({ createdAt: -1 })
    .limit(500);
  res.json(rows);
}));

/* UCF Play launch: the price goes from pre-launch to full at this moment. launchAt null = not launched. */
r.put('/play-launch', ah(async (req, res) => {
  const raw = req.body?.launchAt ?? null;
  const date = raw === null ? null : new Date(raw);
  if (date && Number.isNaN(date.getTime())) return res.status(400).json({ error: 'Choose a valid launch date and time.' });
  res.json(await setPlayLaunch(date));
}));

/* ---------- Watch codes for UCF Play (sold on WhatsApp) ---------- */
r.get('/codes', ah(async (req, res) => {
  const filter = req.query.status ? { status: req.query.status } : {};
  res.json(
    await WatchCode.find(filter)
      .populate('content', 'title slug')
      .populate('film', 'title slug')
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .limit(500)
  );
}));

r.post('/codes', ah(async (req, res) => {
  const { purpose = 'play', tier, film, count = 1, customer, note } = req.body || {};
  if (!['play', 'reservation', 'balance', 'full'].includes(purpose)) return res.status(400).json({ error: 'Unknown code type.' });
  if (purpose === 'play' && !['short', 'film', 'series'].includes(tier)) return res.status(400).json({ error: 'Choose short, film or series.' });
  if (purpose !== 'play' && !(await Film.exists({ _id: film }))) return res.status(400).json({ error: 'Choose the film this pre-booking is for.' });
  const fields = purpose === 'play' ? { purpose, tier } : { purpose, film };
  const n = Math.min(Math.max(Number(count) || 1, 1), 50);
  const made = [];
  while (made.length < n) {
    const code = String(crypto.randomInt(0, 1_000_000)).padStart(6, '0');
    try {
      made.push(await (await WatchCode.create({ code, ...fields, customer, note, createdBy: req.user.id })).populate('film', 'title slug'));
    } catch (e) {
      if (e.code !== 11000) throw e; // duplicate code: try another
    }
  }
  res.status(201).json(made);
}));

r.delete('/codes/:id', ah(async (req, res) => {
  const wc = await WatchCode.findById(req.params.id);
  if (!wc) return res.status(404).json({ error: 'Code not found.' });
  if (wc.status === 'used') return res.status(400).json({ error: 'Used codes are kept as a record and cannot be deleted.' });
  await wc.deleteOne();
  res.json({ ok: true });
}));

r.put('/users/:id/role', ah(async (req, res) => {
  const user = await User.findByIdAndUpdate(req.params.id, { role: req.body.role }, { new: true, runValidators: true });
  res.json(user);
}));

export default r;
