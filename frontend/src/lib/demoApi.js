/**
 * Browser-only backend used when VITE_API_URL is not set.
 * Mirrors the real API's rules (₹100 reservation → ₹900 balance after release date → 12 tickets,
 * pay-per-title streaming) so the client can click through every flow.
 */
import seed from './seed-data.json';

const KEY = 'ucf-demo-db-v1';
const PRICING = { reservation: 100, balance: 900, ticketsPerBooking: 12, content: { short: 10, film: 20, series: 50 } };
const id = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms));
const code = () => {
  const h = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => b.toString(16).padStart(2, '0')).join('').toUpperCase();
  return `UCF-${h.slice(0, 4)}-${h.slice(4)}`;
};

function fresh() {
  return {
    users: [{ id: 'admin', name: 'UCF Admin', email: 'admin@ucf.demo', password: 'admin123', role: 'admin' }],
    films: seed.films.map((f) => ({ ...f, id: id() })),
    content: seed.content.map((c) => ({ ...c, id: id(), published: true })),
    gallery: seed.gallery.map((g) => ({ ...g, id: id() })),
    bookings: [],
    purchases: [],
    payments: [],
  };
}

const load = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || fresh();
  } catch {
    return fresh();
  }
};
const save = (db) => localStorage.setItem(KEY, JSON.stringify(db));

const fail = (status, message) => {
  const e = new Error(message);
  e.status = status;
  throw e;
};

const currentUser = (db) => db.users.find((u) => u.id === localStorage.getItem('ucf-token'));
const needUser = (db) => currentUser(db) || fail(401, 'Sign in to continue.');
const needAdmin = (db) => {
  const u = needUser(db);
  if (u.role !== 'admin') fail(403, 'You do not have access to this area.');
  return u;
};
const pub = ({ password, ...u }) => u;
const strip = ({ videoUrl, episodes, ...c }) => c;
const activeBookings = (db, filmId) => db.bookings.filter((b) => b.film === filmId && b.status !== 'pending').length;

function order(db, user, purpose, refId, amount, description) {
  const o = { orderId: 'mock_order_' + id(), amount: amount * 100, currency: 'INR', mock: true, description, prefill: { name: user.name, email: user.email } };
  db.payments.push({ id: id(), user: user.id, purpose, refId, amount, orderId: o.orderId, status: 'created' });
  return o;
}

function populateBooking(db, b) {
  const f = db.films.find((x) => x.id === b.film);
  return { ...b, film: f && { id: f.id, title: f.title, slug: f.slug, status: f.status, releaseDate: f.releaseDate, palette: f.palette } };
}

export const demoApi = {
  async pricing() { return PRICING; },
  async films() {
    await wait(150);
    const db = load();
    return db.films.sort((a, b) => a.order - b.order).map((f) => ({ ...f, bookingsCount: activeBookings(db, f.id) }));
  },
  async film(slug) {
    await wait(100);
    const db = load();
    const f = db.films.find((x) => x.slug === slug) || fail(404, 'Film not found.');
    return { ...f, bookingsCount: activeBookings(db, f.id) };
  },
  async promos() {
    const db = load();
    return db.films.flatMap((f) => (f.promos || []).map((p, i) => ({ ...p, id: f.id + i, filmSlug: f.slug, filmTitle: f.title, palette: f.palette })));
  },
  async content(type) {
    await wait(150);
    const db = load();
    const u = currentUser(db);
    return db.content
      .filter((c) => c.published && (!type || c.type === type))
      .sort((a, b) => a.order - b.order)
      .map((c) => ({ ...strip(c), price: PRICING.content[c.type], owned: !!u && db.purchases.some((p) => p.user === u.id && p.content === c.id) }));
  },
  async contentItem(slug) {
    const db = load();
    const c = db.content.find((x) => x.slug === slug) || fail(404, 'Title not found.');
    const u = currentUser(db);
    return { ...strip(c), price: PRICING.content[c.type], owned: !!u && db.purchases.some((p) => p.user === u.id && p.content === c.id) };
  },
  async stream(slug) {
    const db = load();
    const u = needUser(db);
    const c = db.content.find((x) => x.slug === slug) || fail(404, 'Title not found.');
    if (u.role !== 'admin' && !db.purchases.some((p) => p.user === u.id && p.content === c.id))
      fail(402, `Unlock this ${c.type} for ₹${PRICING.content[c.type]} to watch.`);
    return { type: c.type, videoUrl: c.videoUrl, episodes: c.episodes || [] };
  },
  async gallery() { return load().gallery.sort((a, b) => b.year - a.year); },

  async register({ name, email, password, phone, city }) {
    await wait();
    const db = load();
    if (!name || !email || !password) fail(400, 'Name, email and password are required.');
    if (password.length < 8) fail(400, 'Use a password with at least 8 characters.');
    if (db.users.some((u) => u.email === email.toLowerCase())) fail(409, 'An account with this email already exists. Sign in instead.');
    const user = { id: id(), name, email: email.toLowerCase(), password, phone, city, role: 'user' };
    db.users.push(user);
    save(db);
    return { token: user.id, user: pub(user) };
  },
  async login({ email, password }) {
    await wait();
    const db = load();
    const u = db.users.find((x) => x.email === (email || '').toLowerCase() && x.password === password);
    if (!u) fail(401, 'Email or password is incorrect.');
    return { token: u.id, user: pub(u) };
  },
  async me() {
    const db = load();
    return { user: pub(needUser(db)) };
  },

  async createBooking(filmId, payFull) {
    await wait();
    const db = load();
    const u = needUser(db);
    const f = db.films.find((x) => x.id === filmId) || fail(404, 'Film not found.');
    if (!f.prebookOpen || f.status === 'released') fail(400, 'Pre-booking is closed for this film.');
    const full = payFull && f.status === 'release_confirmed';
    let b = db.bookings.find((x) => x.user === u.id && x.film === f.id && x.status === 'pending');
    if (!b) {
      b = { id: id(), user: u.id, film: f.id, status: 'pending', amountPaid: 0, tickets: [], reference: 'UCFB' + id().toUpperCase(), createdAt: new Date().toISOString() };
      db.bookings.push(b);
    }
    const amount = full ? PRICING.reservation + PRICING.balance : PRICING.reservation;
    const o = order(db, u, full ? 'full' : 'reservation', b.id, amount, full ? `${f.title} — full pre-booking (12 tickets)` : `${f.title} — reservation`);
    save(db);
    return { booking: b, order: o };
  },
  async payBalance(bookingId) {
    await wait();
    const db = load();
    const u = needUser(db);
    const b = db.bookings.find((x) => x.id === bookingId && x.user === u.id) || fail(404, 'Booking not found.');
    const f = db.films.find((x) => x.id === b.film);
    if (b.status !== 'reserved') fail(400, 'This booking has no balance due.');
    if (f.status !== 'release_confirmed') fail(400, 'The balance opens once the release date is announced.');
    const o = order(db, u, 'balance', b.id, PRICING.reservation + PRICING.balance - b.amountPaid, `${f.title} — balance for 12 tickets`);
    save(db);
    return { booking: b, order: o };
  },
  async myBookings() {
    const db = load();
    const u = needUser(db);
    return db.bookings.filter((b) => b.user === u.id && b.status !== 'pending').reverse().map((b) => populateBooking(db, b));
  },
  async purchase(slug) {
    await wait();
    const db = load();
    const u = needUser(db);
    const c = db.content.find((x) => x.slug === slug) || fail(404, 'Title not found.');
    if (db.purchases.some((p) => p.user === u.id && p.content === c.id)) fail(409, 'You already own this title.');
    const o = order(db, u, 'content', c.id, PRICING.content[c.type], `${c.title} (${c.type})`);
    save(db);
    return { order: o };
  },
  async myLibrary() {
    const db = load();
    const u = needUser(db);
    return db.purchases
      .filter((p) => p.user === u.id)
      .map((p) => ({ ...strip(db.content.find((c) => c.id === p.content) || {}), owned: true, purchasedAt: p.createdAt }))
      .filter((c) => c.id);
  },
  async verifyPayment({ orderId, paymentId }) {
    await wait(400);
    const db = load();
    const u = needUser(db);
    const p = db.payments.find((x) => x.orderId === orderId && x.user === u.id) || fail(404, 'Payment not found.');
    if (p.status !== 'paid') {
      p.status = 'paid';
      p.paymentId = paymentId;
      if (p.purpose === 'content') {
        db.purchases.push({ id: id(), user: u.id, content: p.refId, amount: p.amount, createdAt: new Date().toISOString() });
      } else {
        const b = db.bookings.find((x) => x.id === p.refId);
        b.amountPaid += p.amount;
        if (p.purpose === 'reservation') {
          b.status = 'reserved';
          b.reservedAt = new Date().toISOString();
        } else {
          b.status = 'confirmed';
          b.confirmedAt = new Date().toISOString();
          if (!b.tickets.length) b.tickets = Array.from({ length: PRICING.ticketsPerBooking }, () => ({ code: code() }));
        }
      }
      save(db);
    }
    return { ok: true, purpose: p.purpose, refId: p.refId };
  },

  admin: {
    async stats() {
      const db = load();
      needAdmin(db);
      const paid = db.payments.filter((p) => p.status === 'paid');
      const by = {};
      paid.forEach((p) => { by[p.purpose] = by[p.purpose] || { _id: p.purpose, total: 0, n: 0 }; by[p.purpose].total += p.amount; by[p.purpose].n++; });
      return {
        users: db.users.length,
        reserved: db.bookings.filter((b) => b.status === 'reserved').length,
        confirmed: db.bookings.filter((b) => b.status === 'confirmed').length,
        purchases: db.purchases.length,
        revenue: Object.values(by),
      };
    },
    async list(entity) { const db = load(); needAdmin(db); return db[entity]; },
    async create(entity, body) {
      const db = load(); needAdmin(db);
      const doc = { ...body, id: id() };
      if (!doc.slug && doc.title) doc.slug = doc.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      db[entity].push(doc); save(db); return doc;
    },
    async update(entity, docId, body) {
      const db = load(); needAdmin(db);
      const i = db[entity].findIndex((x) => x.id === docId);
      db[entity][i] = { ...db[entity][i], ...body }; save(db); return db[entity][i];
    },
    async remove(entity, docId) {
      const db = load(); needAdmin(db);
      db[entity] = db[entity].filter((x) => x.id !== docId); save(db); return { ok: true };
    },
    async confirmRelease(filmId, releaseDate) {
      const db = load(); needAdmin(db);
      const f = db.films.find((x) => x.id === filmId);
      f.status = 'release_confirmed';
      f.releaseDate = new Date(releaseDate).toISOString();
      save(db);
      return { film: f, awaitingBalance: db.bookings.filter((b) => b.film === f.id && b.status === 'reserved').length };
    },
    async bookings() {
      const db = load(); needAdmin(db);
      return db.bookings.filter((b) => b.status !== 'pending').reverse().map((b) => {
        const u = db.users.find((x) => x.id === b.user);
        return { ...populateBooking(db, b), user: u && pub(u) };
      });
    },
    async redeem(ticketCode, theatre) {
      const db = load(); needAdmin(db);
      const c = String(ticketCode).trim().toUpperCase();
      const b = db.bookings.find((x) => x.tickets.some((t) => t.code === c)) || fail(404, 'No ticket with this code.');
      const t = b.tickets.find((x) => x.code === c);
      if (t.redeemedAt) fail(409, `Already used on ${new Date(t.redeemedAt).toLocaleString('en-IN')} at ${t.theatre}.`);
      t.redeemedAt = new Date().toISOString();
      t.theatre = theatre || 'Partner theatre';
      save(db);
      const f = db.films.find((x) => x.id === b.film);
      return { ok: true, film: f.title, holder: db.users.find((u) => u.id === b.user)?.name, code: c, remaining: b.tickets.filter((x) => !x.redeemedAt).length };
    },
  },
  resetDemo() { localStorage.removeItem(KEY); },
};
