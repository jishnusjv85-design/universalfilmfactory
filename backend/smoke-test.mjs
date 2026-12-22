// End-to-end check of the whole money flow against a running API in PAYMENT_MODE=mock with ALLOW_MOCK_PAYMENTS=true.
// Usage: API=http://localhost:4000 ADMIN_EMAIL=you@x.com ADMIN_PASSWORD=... node smoke-test.mjs
// (Run `npm run seed` first, and promote ADMIN_EMAIL with `npm run make-admin`.)
const API = process.env.API || 'http://localhost:4000';
let token = '';
const call = async (method, path, body, tk = token) => {
  const res = await fetch(API + '/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(tk ? { Authorization: 'Bearer ' + tk } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status} ${data.error}`);
  return data;
};
const ok = (cond, msg) => { if (!cond) throw new Error('FAIL: ' + msg); console.log('  ✓', msg); };

const health = await call('GET', '/health');
ok(health.paymentMode === 'mock', 'API is in mock payment mode');

const email = `smoke${Date.now()}@test.local`;
({ token } = await call('POST', '/auth/register', { name: 'Smoke Test', email, password: 'password123' }));
ok(token, 'registered a user');

const films = await call('GET', '/films');
const shooting = films.find((f) => f.status === 'shooting');
ok(shooting, 'found a film that is shooting');

const { booking, order } = await call('POST', '/bookings', { filmId: shooting.id });
ok(order.amount === 10000, 'reservation order is ₹100');
await call('POST', '/payments/verify', { orderId: order.orderId, paymentId: 'pay_mock' });
let mine = await call('GET', '/me/bookings');
ok(mine[0].status === 'reserved' && mine[0].amountPaid === 100, 'booking reserved with ₹100 paid');

let blocked = false;
try { await call('POST', `/bookings/${booking.id}/balance`); } catch { blocked = true; }
ok(blocked, 'balance is blocked until the release date is confirmed');

if (process.env.ADMIN_EMAIL) {
  const admin = await call('POST', '/auth/login', { email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD }, '');
  const res = await call('POST', `/admin/films/${shooting.id}/confirm-release`, { releaseDate: '2027-12-25' }, admin.token);
  ok(res.awaitingBalance >= 1, 'admin confirmed the release date');
  const bal = await call('POST', `/bookings/${booking.id}/balance`);
  ok(bal.order.amount === 90000, 'balance order is ₹900');
  await call('POST', '/payments/verify', { orderId: bal.order.orderId, paymentId: 'pay_mock2' });
  mine = await call('GET', '/me/bookings');
  ok(mine[0].status === 'confirmed' && mine[0].tickets.length === 12, 'booking confirmed with 12 tickets');
  const red = await call('POST', '/admin/tickets/redeem', { code: mine[0].tickets[0].code, theatre: 'Test Theatre' }, admin.token);
  ok(red.remaining === 11, 'ticket redeemed, 11 left');
  // put the film back
  await call('PUT', `/admin/films/${shooting.id}`, { status: 'shooting', releaseDate: null }, admin.token);

  // UCF Play watch codes (sold on WhatsApp)
  const all = await call('GET', '/content', null, '');
  const shorts = all.filter((c) => c.type === 'short');
  const film = all.find((c) => c.type === 'film');
  const [wc] = await call('POST', '/admin/codes', { tier: 'short', customer: 'smoke test' }, admin.token);
  ok(/^\d{6}$/.test(wc.code), `admin created watch code ${wc.code}`);
  let wrongTier = false;
  try { await call('POST', `/content/${film.slug}/redeem`, { code: wc.code }, ''); } catch { wrongTier = true; }
  ok(wrongTier, 'a short film code is refused on a feature film');
  const unlocked = await call('POST', `/content/${shorts[0].slug}/redeem`, { code: wc.code }, '');
  ok(unlocked.videoUrl, 'code unlocks a short film without signing in');
  const again = await fetch(`${API}/api/content/${shorts[0].slug}/stream`, { headers: { 'X-Watch-Code': wc.code } });
  ok(again.ok, 'the same code keeps working on that short');
  let reused = false;
  try { await call('POST', `/content/${shorts[1].slug}/redeem`, { code: wc.code }, ''); } catch { reused = true; }
  ok(reused, 'the code cannot unlock a second short');

  // Pre-booking paid on WhatsApp: ₹100 code, then ₹900 code after the release date
  const film2 = (await call('GET', '/films')).find((f) => f.status === 'shooting');
  const [rc] = await call('POST', '/admin/codes', { purpose: 'reservation', film: film2.id }, admin.token);
  const [bc] = await call('POST', '/admin/codes', { purpose: 'balance', film: film2.id }, admin.token);
  let early = false;
  try { await call('POST', '/bookings/redeem', { filmId: film2.id, code: bc.code }); } catch { early = true; }
  ok(early, 'balance code is refused before the release date');
  const r1 = await call('POST', '/bookings/redeem', { filmId: film2.id, code: rc.code });
  ok(r1.booking.status === 'reserved', 'reservation code reserves the film');
  await call('POST', `/admin/films/${film2.id}/confirm-release`, { releaseDate: '2027-12-25' }, admin.token);
  const r2 = await call('POST', '/bookings/redeem', { filmId: film2.id, code: bc.code });
  ok(r2.booking.status === 'confirmed' && r2.booking.tickets.length === 12, 'balance code confirms it with 12 tickets');
  await call('PUT', `/admin/films/${film2.id}`, { status: 'shooting', releaseDate: null }, admin.token);

  // UCF Play launch switches every title from ₹2 to ₹20
  await call('PUT', '/admin/play-launch', { launchAt: new Date(Date.now() + 864e5).toISOString() }, admin.token);
  ok((await call('GET', '/pricing')).play.price === 2, 'still ₹2 the day before launch');
  await call('PUT', '/admin/play-launch', { launchAt: new Date(Date.now() - 1000).toISOString() }, admin.token);
  const live = await call('GET', '/content');
  ok(live.every((c) => c.price === 20), 'every title is ₹20 after launch');
  const lp = await call('POST', `/content/${film.slug}/purchase`);
  ok(lp.order.amount === 2000, 'UCF Play order is ₹20 after launch');
  await call('PUT', '/admin/play-launch', { launchAt: null }, admin.token);
}

const content = await call('GET', '/content');
const series = content.find((c) => c.type === 'series');
ok(series.price === 2 && !series.videoUrl, 'series costs ₹2 before launch and hides its video URL');
let locked = false;
try { await call('GET', `/content/${series.slug}/stream`); } catch { locked = true; }
ok(locked, 'stream is locked before purchase');
const p = await call('POST', `/content/${series.slug}/purchase`);
ok(p.order.amount === 200, 'UCF Play order is ₹2');
await call('POST', '/payments/verify', { orderId: p.order.orderId, paymentId: 'pay_mock3' });
const stream = await call('GET', `/content/${series.slug}/stream`);
ok(stream.episodes.length > 0, 'all episodes unlocked after paying');
console.log('\nAll checks passed.');
