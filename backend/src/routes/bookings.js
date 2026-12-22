import { Router } from 'express';
import { config, bookingTotal } from '../config.js';
import rateLimit from 'express-rate-limit';
import { Booking, Content, Film, Payment, Purchase, WatchCode } from '../models/index.js';
import { ah, requireAuth } from '../middleware/auth.js';
import { playPrice } from '../services/pricing.js';
import { bookingRef, createOrder, ticketCode } from '../services/payments.js';

const r = Router();
r.use(requireAuth);

// Pre-booking opens once cameras roll and stays open until release
const PREBOOK_STATUSES = ['shooting', 'post_production', 'release_confirmed'];

/**
 * Start a pre-booking.
 * body: { filmId, payFull?: boolean }
 *  - While the film is being made: pay ₹100 to reserve.
 *  - Once the release date is confirmed: pay ₹100 now (balance later) or ₹1000 at once.
 */
r.post('/bookings', ah(async (req, res) => {
  const { filmId, payFull } = req.body || {};
  const film = await Film.findById(filmId);
  if (!film) return res.status(404).json({ error: 'Film not found.' });
  if (!film.prebookOpen || !PREBOOK_STATUSES.includes(film.status))
    return res.status(400).json({ error: 'Pre-booking is closed for this film.' });
  if (film.releaseDate && film.releaseDate < new Date())
    return res.status(400).json({ error: 'This film has already released.' });

  if (film.prebookLimit > 0) {
    const n = await Booking.countDocuments({ film: film.id, status: { $in: ['reserved', 'confirmed'] } });
    if (n >= film.prebookLimit) return res.status(400).json({ error: 'All pre-bookings for this film are taken.' });
  }

  const full = Boolean(payFull) && film.status === 'release_confirmed';
  // Reuse an unpaid booking for this film instead of piling up pending rows
  let booking = await Booking.findOne({ user: req.user.id, film: film.id, status: 'pending' });
  if (!booking) booking = await Booking.create({ user: req.user.id, film: film.id, reference: bookingRef() });

  const name = film.comingSoon ? 'Upcoming film' : film.title; // a film kept under wraps is never named
  const amount = full ? bookingTotal() : config.pricing.reservation;
  const order = await createOrder({
    user: req.user,
    purpose: full ? 'full' : 'reservation',
    refId: booking.id,
    amount,
    description: full
      ? `${name} — full pre-booking (${config.pricing.ticketsPerBooking} tickets)`
      : `${name} — reservation`,
  });
  res.status(201).json({ booking, order });
}));

/*
 * Redeem a pre-booking code bought on WhatsApp.
 * body: { filmId, code } — the code's purpose decides the step:
 *   reservation (₹100) -> booking reserved; balance (₹900) -> confirmed + tickets; full (₹1000) -> confirmed + tickets
 */
const redeemLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  message: { error: 'Too many code attempts. Wait 15 minutes and try again.' },
});
const PURPOSE_LABEL = { reservation: '₹100 reservation', balance: '₹900 balance', full: '₹1,000 full pre-booking' };

r.post('/bookings/redeem', redeemLimit, ah(async (req, res) => {
  const code = String(req.body?.code || '').replace(/\D/g, '');
  if (code.length !== 6) return res.status(400).json({ error: 'Enter the 6-digit code we sent you on WhatsApp.' });
  const film = await Film.findById(req.body?.filmId);
  if (!film) return res.status(404).json({ error: 'Film not found.' });

  const wc = await WatchCode.findOne({ code }).populate('film', 'title');
  if (!wc) return res.status(400).json({ error: 'That code is not valid. Check the 6 digits and try again.' });
  if (wc.purpose === 'play') return res.status(400).json({ error: 'This is a UCF Play code. Enter it on the title you want to watch.' });
  if (String(wc.film?._id) !== film.id) return res.status(400).json({ error: `This code is for "${wc.film?.title || 'another film'}". Enter it on that film's page.` });
  if (wc.status === 'used') return res.status(409).json({ error: 'This code has already been used. Message us on WhatsApp if you need help.' });

  const total = bookingTotal();
  let booking;
  if (wc.purpose === 'reservation') {
    if (!film.prebookOpen || !PREBOOK_STATUSES.includes(film.status)) return res.status(400).json({ error: 'Pre-booking is closed for this film.' });
    if (film.prebookLimit > 0) {
      const n = await Booking.countDocuments({ film: film.id, status: { $in: ['reserved', 'confirmed'] } });
      if (n >= film.prebookLimit) return res.status(400).json({ error: 'All pre-bookings for this film are taken.' });
    }
    booking = (await Booking.findOne({ user: req.user.id, film: film.id, status: 'pending' }))
      || new Booking({ user: req.user.id, film: film.id, reference: bookingRef() });
  } else if (wc.purpose === 'balance') {
    if (film.status !== 'release_confirmed') return res.status(400).json({ error: 'The balance opens once the release date is announced.' });
    booking = await Booking.findOne({ user: req.user.id, film: film.id, status: 'reserved' });
    if (!booking) return res.status(400).json({ error: 'There is no ₹100 reservation for this film on this account. Sign in with the account you reserved with.' });
  } else {
    if (film.status !== 'release_confirmed' || !film.prebookOpen) return res.status(400).json({ error: 'Full pre-booking opens once the release date is announced.' });
    booking = new Booking({ user: req.user.id, film: film.id, reference: bookingRef() });
  }

  // Claim the code atomically before changing the booking
  const claimed = await WatchCode.findOneAndUpdate(
    { _id: wc.id, status: 'unused' },
    { $set: { status: 'used', user: req.user.id, usedAt: new Date() } },
    { new: true }
  );
  if (!claimed) return res.status(409).json({ error: 'This code was just used. Message us on WhatsApp if you need help.' });

  const amount = wc.purpose === 'reservation' ? config.pricing.reservation : wc.purpose === 'balance' ? total - booking.amountPaid : total;
  booking.amountPaid += amount;
  if (wc.purpose === 'reservation') {
    booking.status = 'reserved';
    booking.reservedAt = new Date();
  } else {
    booking.status = 'confirmed';
    booking.reservedAt = booking.reservedAt || new Date();
    booking.confirmedAt = new Date();
    if (!booking.tickets.length) booking.tickets = Array.from({ length: config.pricing.ticketsPerBooking }, () => ({ code: ticketCode() }));
  }
  await booking.save();
  claimed.booking = booking.id;
  await claimed.save();
  await Payment.create({
    user: req.user.id, purpose: wc.purpose, refId: booking.id, amount,
    orderId: `wa_${code}_${Date.now()}`, provider: 'whatsapp', status: 'paid', appliedAt: new Date(),
  });
  res.json({ ok: true, purpose: wc.purpose, label: PURPOSE_LABEL[wc.purpose], booking });
}));

/* Pay the ₹900 balance — only after the release date is confirmed */
r.post('/bookings/:id/balance', ah(async (req, res) => {
  const booking = await Booking.findOne({ _id: req.params.id, user: req.user.id }).populate('film');
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });
  if (booking.status !== 'reserved') return res.status(400).json({ error: 'This booking has no balance due.' });
  if (booking.film.status !== 'release_confirmed')
    return res.status(400).json({ error: 'The balance opens once the release date is announced.' });

  const order = await createOrder({
    user: req.user,
    purpose: 'balance',
    refId: booking.id,
    amount: bookingTotal() - booking.amountPaid,
    description: `${booking.film.title} — balance for ${config.pricing.ticketsPerBooking} tickets`,
  });
  res.json({ booking, order });
}));

r.get('/me/bookings', ah(async (req, res) => {
  const bookings = await Booking.find({ user: req.user.id, status: { $ne: 'pending' } })
    .populate('film', 'title slug status releaseDate palette poster')
    .sort({ createdAt: -1 });
  res.json(bookings);
}));

/* ---------- Pay-per-view ---------- */
r.post('/content/:slug/purchase', ah(async (req, res) => {
  const c = await Content.findOne({ slug: req.params.slug, published: true });
  if (!c) return res.status(404).json({ error: 'Title not found.' });
  const existing = await Purchase.findOne({ user: req.user.id, content: c.id });
  if (existing && (!existing.expiresAt || existing.expiresAt > new Date()))
    return res.status(409).json({ error: 'You already own this title.' });
  const amount = await playPrice();
  const order = await createOrder({
    user: req.user,
    purpose: 'content',
    refId: c.id,
    amount,
    description: `${c.title} (${c.type})`,
  });
  res.status(201).json({ order });
}));

r.get('/me/library', ah(async (req, res) => {
  const ps = await Purchase.find({ user: req.user.id }).populate('content').sort({ createdAt: -1 });
  res.json(ps.filter((p) => p.content && (!p.expiresAt || p.expiresAt > new Date())).map((p) => ({ ...p.content.toJSON(), owned: true, purchasedAt: p.createdAt, expiresAt: p.expiresAt })));
}));

export default r;
