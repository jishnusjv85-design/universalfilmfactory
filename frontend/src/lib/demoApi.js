/**
 * Browser-only backend used when VITE_API_URL is not set.
 * Mirrors the real API's rules (₹100 reservation → ₹900 balance after release date → 12 tickets,
 * pay-per-title streaming) so the client can click through every flow.
 */
import seed from './seed-data.json';

const KEY = 'ucf-demo-db-v1';
const PRICING = {
  reservation: 100, balance: 900, ticketsPerBooking: 12,
  whatsapp: (import.meta.env.VITE_WHATSAPP_NUMBER || '918075005115').replace(/\D/g, ''),
};
const PLAY = { prelaunch: 2, launched: 20 };
// Same rule as the server: pre-launch price until the launch date set in Studio admin
const playPricing = () => {
  const launchAt = load().playLaunchAt || null;
  const launched = Boolean(launchAt && new Date(launchAt) <= new Date());
  return { price: launched ? PLAY.launched : PLAY.prelaunch, prelaunchPrice: PLAY.prelaunch, launchPrice: PLAY.launched, launched, launchAt };
};
const playPrice = () => playPricing().price;
const TIER_NAME = { short: 'short film', film: 'feature film', series: 'web series' };
const id = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const wait = (ms = 250) => new Promise((r) => setTimeout(r, ms));
const code6 = () => {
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
    codes: [],
  };
}

const load = () => {
  try {
    let db = JSON.parse(localStorage.getItem(KEY));
    if (!db) {
      // Save straight away so ids stay the same between calls
      db = fresh();
      localStorage.setItem(KEY, JSON.stringify(db));
    }
    db.codes = db.codes || [];
    // Fields added to the seed after a browser cached its demo copy
    let changed = false;
    db.applied = db.applied || [];
    if (!db.applied.includes('coming-soon-v2')) {
      const f = db.films.find((x) => x.slug === 'the-last-ferry-to-beypore' || x.slug === 'coming-soon');
      const sf = seed.films.find((x) => x.slug === 'coming-soon');
      if (f && sf) {
        for (const k of ['slug', 'title', 'genre', 'statusLine', 'comingSoon', 'poster', 'backdrop']) f[k] = sf[k];
      }
      db.applied.push('coming-soon-v2');
      changed = true;
    }
    if (!db.applied.includes('premadavanam-v1')) {
      const f = db.films.find((x) => x.slug === 'ninth-reel' || x.slug === 'premadavanam');
      const sf = seed.films.find((x) => x.slug === 'premadavanam');
      if (f && sf) {
        for (const k of ['slug', 'title', 'director', 'poster', 'backdrop']) f[k] = sf[k];
      }
      db.applied.push('premadavanam-v1');
      changed = true;
    }
    if (!db.applied.includes('sardar-modi-v1')) {
      const f = db.films.find((x) => x.slug === 'monsoon-ledger' || x.slug === 'sardar-modi');
      const sf = seed.films.find((x) => x.slug === 'sardar-modi');
      if (f && sf) {
        for (const k of ['slug', 'title', 'poster', 'backdrop']) f[k] = sf[k];
      }
      db.applied.push('sardar-modi-v1');
      changed = true;
    }
    if (!db.applied.includes('3k-v1')) {
      const f = db.films.find((x) => x.slug === 'kalari-nights' || x.slug === '3k-krishna-kuchela-kamsa');
      const sf = seed.films.find((x) => x.slug === '3k-krishna-kuchela-kamsa');
      if (f && sf) {
        for (const k of ['slug', 'title', 'poster', 'backdrop']) f[k] = sf[k];
      }
      db.applied.push('3k-v1');
      changed = true;
    }
    if (!db.applied.includes('amma-return-v1')) {
      const f = db.films.find((x) => ['the-last-ferry-to-beypore', 'coming-soon', 'amma-return'].includes(x.slug));
      const sf = seed.films.find((x) => x.slug === 'amma-return');
      if (f && sf) {
        for (const k of ['slug', 'title', 'comingSoon', 'poster', 'backdrop', 'posterVideo', 'backdropVideo', 'promos', 'statusLine']) f[k] = sf[k];
      }
      db.applied.push('amma-return-v1');
      changed = true;
    }
    if (!db.applied.includes('amma-hero-v1')) {
      const f = db.films.find((x) => x.slug === 'amma-return');
      if (f) f.heroFirst = true;
      db.applied.push('amma-hero-v1');
      changed = true;
    }
    for (const sf of seed.films) {
      const f = db.films.find((x) => x.slug === sf.slug);
      if (!f) continue;
      for (const k of ['poster', 'backdrop', 'statusLine', 'comingSoon']) {
        if (sf[k] !== undefined && f[k] === undefined) { f[k] = sf[k]; changed = true; }
      }
    }
    if (changed) localStorage.setItem(KEY, JSON.stringify(db));
    return db;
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
  async pricing() {
    const play = playPricing();
    return { ...PRICING, play, content: { short: play.price, film: play.price, series: play.price }, payOnline: true, testPayments: true };
  },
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
      .map((c) => ({ ...strip(c), price: playPrice(), owned: !!u && db.purchases.some((p) => p.user === u.id && p.content === c.id) }));
  },
  async contentItem(slug) {
    const db = load();
    const c = db.content.find((x) => x.slug === slug) || fail(404, 'Title not found.');
    const u = currentUser(db);
    return { ...strip(c), price: playPrice(), owned: !!u && db.purchases.some((p) => p.user === u.id && p.content === c.id) };
  },
  async stream(slug, watchCode) {
    const db = load();
    const c = db.content.find((x) => x.slug === slug) || fail(404, 'Title not found.');
    const media = { type: c.type, videoUrl: c.videoUrl, episodes: c.episodes || [] };
    if (watchCode && db.codes.some((k) => k.code === watchCode && k.status === 'used' && k.content === c.id)) return media;
    const u = currentUser(db);
    if (!u || (u.role !== 'admin' && !db.purchases.some((p) => p.user === u.id && p.content === c.id)))
      fail(402, `Unlock this ${TIER_NAME[c.type]} for ₹${playPrice()} to watch.`);
    return media;
  },
  async redeem(slug, raw) {
    await wait(350);
    const db = load();
    const code = String(raw || '').replace(/\D/g, '');
    if (code.length !== 6) fail(400, 'Enter the 6-digit code we sent you on WhatsApp.');
    const c = db.content.find((x) => x.slug === slug) || fail(404, 'Title not found.');
    const k = db.codes.find((x) => x.code === code) || fail(400, 'That code is not valid. Check the 6 digits and try again.');
    if ((k.purpose || 'play') !== 'play') fail(400, "This is a pre-booking code. Enter it on the film's page under Pre-book.");
    if (k.tier !== c.type) fail(400, `This code is for a ${TIER_NAME[k.tier]}. Use it on any ${TIER_NAME[k.tier]}.`);
    if (k.status === 'used' && k.content !== c.id) {
      const t = db.content.find((x) => x.id === k.content);
      fail(409, `This code has already been used for "${t?.title || 'another title'}".`);
    }
    if (k.status === 'unused') {
      const u = currentUser(db);
      Object.assign(k, { status: 'used', content: c.id, usedAt: new Date().toISOString(), user: u?.id });
      if (u && !db.purchases.some((p) => p.user === u.id && p.content === c.id))
        db.purchases.push({ id: id(), user: u.id, content: c.id, amount: playPrice(), createdAt: new Date().toISOString() });
      if (u) db.payments.push({ id: id(), user: u.id, purpose: 'content', refId: c.id, amount: playPrice(), orderId: 'wa_' + code, status: 'paid', provider: 'whatsapp' });
      save(db);
    }
    return { ok: true, type: c.type, videoUrl: c.videoUrl, episodes: c.episodes || [] };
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
  async redeemBookingCode(filmId, raw) {
    await wait(350);
    const db = load();
    const u = needUser(db);
    const code = String(raw || '').replace(/\D/g, '');
    if (code.length !== 6) fail(400, 'Enter the 6-digit code we sent you on WhatsApp.');
    const f = db.films.find((x) => x.id === filmId) || fail(404, 'Film not found.');
    const k = db.codes.find((x) => x.code === code) || fail(400, 'That code is not valid. Check the 6 digits and try again.');
    const purpose = k.purpose || 'play';
    if (purpose === 'play') fail(400, 'This is a UCF Play code. Enter it on the title you want to watch.');
    if (k.film !== f.id) fail(400, `This code is for "${db.films.find((x) => x.id === k.film)?.title || 'another film'}". Enter it on that film's page.`);
    if (k.status === 'used') fail(409, 'This code has already been used. Message us on WhatsApp if you need help.');
    const total = PRICING.reservation + PRICING.balance;
    const open = ['shooting', 'post_production', 'release_confirmed'];
    let b;
    if (purpose === 'reservation') {
      if (!f.prebookOpen || !open.includes(f.status)) fail(400, 'Pre-booking is closed for this film.');
      b = db.bookings.find((x) => x.user === u.id && x.film === f.id && x.status === 'pending');
    } else if (purpose === 'balance') {
      if (f.status !== 'release_confirmed') fail(400, 'The balance opens once the release date is announced.');
      b = db.bookings.find((x) => x.user === u.id && x.film === f.id && x.status === 'reserved')
        || fail(400, 'There is no ₹100 reservation for this film on this account. Sign in with the account you reserved with.');
    } else if (f.status !== 'release_confirmed' || !f.prebookOpen) {
      fail(400, 'Full pre-booking opens once the release date is announced.');
    }
    if (!b) {
      b = { id: id(), user: u.id, film: f.id, status: 'pending', amountPaid: 0, tickets: [], reference: 'UCFB' + id().toUpperCase(), createdAt: new Date().toISOString() };
      db.bookings.push(b);
    }
    const amount = purpose === 'reservation' ? PRICING.reservation : purpose === 'balance' ? total - b.amountPaid : total;
    b.amountPaid += amount;
    if (purpose === 'reservation') {
      b.status = 'reserved';
      b.reservedAt = new Date().toISOString();
    } else {
      b.status = 'confirmed';
      b.confirmedAt = new Date().toISOString();
      if (!b.tickets.length) b.tickets = Array.from({ length: PRICING.ticketsPerBooking }, () => ({ code: code6() }));
    }
    Object.assign(k, { status: 'used', user: u.id, booking: b.id, usedAt: new Date().toISOString() });
    db.payments.push({ id: id(), user: u.id, purpose, refId: b.id, amount, orderId: 'wa_' + code, status: 'paid', provider: 'whatsapp' });
    save(db);
    return { ok: true, purpose, booking: b };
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
    const o = order(db, u, 'content', c.id, playPrice(), `${c.title} (${c.type})`);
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
          if (!b.tickets.length) b.tickets = Array.from({ length: PRICING.ticketsPerBooking }, () => ({ code: code6() }));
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
        codesUsed: db.codes.filter((k) => k.status === 'used').length,
        codesUnused: db.codes.filter((k) => k.status === 'unused').length,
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
    async setPlayLaunch(launchAt) {
      const db = load(); needAdmin(db);
      db.playLaunchAt = launchAt;
      save(db);
      return playPricing();
    },
    async bookings() {
      const db = load(); needAdmin(db);
      return db.bookings.filter((b) => b.status !== 'pending').reverse().map((b) => {
        const u = db.users.find((x) => x.id === b.user);
        return { ...populateBooking(db, b), user: u && pub(u) };
      });
    },
    async codes(status) {
      const db = load(); needAdmin(db);
      return db.codes
        .filter((k) => !status || k.status === status)
        .slice().reverse()
        .map((k) => {
          const pick = (list, key) => { const x = list.find((y) => y.id === key); return x && { id: x.id, title: x.title, slug: x.slug }; };
          const u = db.users.find((x) => x.id === k.user);
          return { ...k, purpose: k.purpose || 'play', content: k.content && pick(db.content, k.content), film: k.film && pick(db.films, k.film), user: u && { name: u.name, email: u.email } };
        });
    },
    async createCodes({ purpose = 'play', tier, film, count = 1, customer, note }) {
      await wait(200);
      const db = load(); needAdmin(db);
      if (purpose === 'play' && !TIER_NAME[tier]) fail(400, 'Choose short, film or series.');
      if (purpose !== 'play' && !db.films.some((f) => f.id === film)) fail(400, 'Choose the film this pre-booking is for.');
      const fields = purpose === 'play' ? { purpose, tier } : { purpose, film };
      const n = Math.min(Math.max(Number(count) || 1, 1), 50);
      const made = [];
      while (made.length < n) {
        const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1000000).padStart(6, '0');
        if (db.codes.some((k) => k.code === code)) continue;
        const k = { id: id(), code, ...fields, status: 'unused', customer, note, createdAt: new Date().toISOString() };
        db.codes.push(k);
        const f = db.films.find((x) => x.id === k.film);
        made.push({ ...k, film: f && { id: f.id, title: f.title, slug: f.slug } });
      }
      save(db);
      return made;
    },
    async removeCode(codeId) {
      const db = load(); needAdmin(db);
      const k = db.codes.find((x) => x.id === codeId) || fail(404, 'Code not found.');
      if (k.status === 'used') fail(400, 'Used codes are kept as a record and cannot be deleted.');
      db.codes = db.codes.filter((x) => x.id !== codeId);
      save(db);
      return { ok: true };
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
