import { useEffect, useState } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import { api, DEMO } from '../lib/api.js';
import { useApp } from '../lib/store.jsx';
import { usePricing } from '../lib/usePricing.js';
import { inr, longDate } from '../lib/format.js';
import { Loading, Modal, TitleCard } from '../components/ui.jsx';
import PrebookPay from '../components/PrebookPay.jsx';

export function AuthPage({ mode }) {
  const { signIn, toast } = useApp();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ name: '', email: '', password: '', phone: '', city: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const reg = mode === 'register';
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const u = await signIn(mode, form);
      toast(reg ? `Welcome, ${u.name}.` : `Signed in as ${u.name}.`, 'success');
      navigate(location.state?.from || (u.role === 'admin' ? '/admin' : '/account'), { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="auth">
      <div className="auth__card">
        <h1>{reg ? 'Create account' : 'Sign in'}</h1>
        <p className="muted">{reg ? 'Your bookings, tickets and UCF Play library live in your account.' : 'Welcome back. Your tickets are waiting.'}</p>
        <form className="form" onSubmit={submit}>
          {reg && (
            <div className="field"><label htmlFor="name">Full name</label><input id="name" required value={form.name} onChange={set('name')} autoComplete="name" /></div>
          )}
          <div className="field"><label htmlFor="email">Email</label><input id="email" type="email" required value={form.email} onChange={set('email')} autoComplete="email" /></div>
          {reg && (
            <div className="form-grid">
              <div className="field"><label htmlFor="phone">Mobile number</label><input id="phone" type="tel" value={form.phone} onChange={set('phone')} autoComplete="tel" /></div>
              <div className="field"><label htmlFor="city">City</label><input id="city" value={form.city} onChange={set('city')} autoComplete="address-level2" /></div>
            </div>
          )}
          <div className="field"><label htmlFor="pw">Password</label><input id="pw" type="password" required minLength={reg ? 8 : undefined} value={form.password} onChange={set('password')} autoComplete={reg ? 'new-password' : 'current-password'} /></div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="btn btn--bulb btn--block" disabled={busy}>{busy ? 'One moment…' : reg ? 'Create account' : 'Sign in'}</button>
        </form>
        <p className="muted" style={{ marginTop: '1.5rem' }}>
          {reg ? 'Already have an account? ' : 'New here? '}
          <Link to={reg ? '/signin' : '/register'} state={location.state} style={{ color: 'var(--bulb)' }}>{reg ? 'Sign in' : 'Create an account'}</Link>
        </p>
        {DEMO && !reg && <p className="muted" style={{ fontSize: 'var(--t-sm)' }}>Demo admin: admin@ucf.demo / admin123</p>}
      </div>
    </div>
  );
}

function BookingCard({ b, onChanged }) {
  const pricing = usePricing();
  const [qr, setQr] = useState(null);
  const [paying, setPaying] = useState(false);
  const total = pricing.reservation + pricing.balance;
  const balanceOpen = b.status === 'reserved' && b.film?.status === 'release_confirmed';
  const used = b.tickets?.filter((t) => t.redeemedAt).length || 0;


  return (
    <article className="booking">
      <div className="booking__head">
        <div>
          <h3><Link to={`/films/${b.film?.slug}`}>{b.film?.title}</Link></h3>
          <span className="muted" style={{ fontSize: 'var(--t-sm)' }}>Booking {b.reference}</span>
        </div>
        <span className="chip"><i aria-hidden="true" />{b.status === 'confirmed' ? `${b.tickets.length - used} of ${b.tickets.length} tickets left` : 'Reserved'}</span>
      </div>
      <div>
        <div className="progress" aria-label={`${inr(b.amountPaid)} of ${inr(total)} paid`}><span style={{ width: `${(b.amountPaid / total) * 100}%` }} /></div>
        <p className="muted" style={{ fontSize: 'var(--t-sm)', margin: '0.5rem 0 0' }}>{inr(b.amountPaid)} of {inr(total)} paid</p>
      </div>
      {b.status === 'reserved' && (
        balanceOpen ? (
          <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', flexWrap: 'wrap' }}>
            <button className="btn btn--bulb" onClick={() => setPaying(true)}>Pay {inr(total - b.amountPaid)} on WhatsApp and get {pricing.ticketsPerBooking} tickets</button>
            <PrebookPay film={b.film} mode="balance" booking={b} open={paying} onClose={() => setPaying(false)} onDone={onChanged} />
            <span className="muted">Releases {longDate(b.film.releaseDate)}</span>
          </div>
        ) : (
          <p className="muted" style={{ margin: 0 }}>We will tell you when the release date is announced. Then you can pay the {inr(total - b.amountPaid)} balance here.</p>
        )
      )}
      {b.status === 'confirmed' && (
        <div className="tickets">
          {b.tickets.map((t, i) => (
            <button key={t.code} className={`tk ${t.redeemedAt ? 'tk--used' : ''}`} onClick={() => setQr({ ...t, n: i + 1 })}>
              <small>Ticket {i + 1}</small>
              <b>{t.code}</b>
              <small>{t.redeemedAt ? `Used at ${t.theatre}` : 'Tap to show code'}</small>
            </button>
          ))}
        </div>
      )}
      <Modal open={!!qr} onClose={() => setQr(null)} label="Ticket">
        {qr && (
          <div className="qr-card">
            <span>{b.film?.title}</span>
            <h3>Ticket {qr.n}</h3>
            <QRCodeSVG value={qr.code} size={200} bgColor="#EAD9B5" fgColor="#2A0A12" />
            <b style={{ fontSize: '1.3rem' }}>{qr.code}</b>
            <small>{qr.redeemedAt ? `Used on ${new Date(qr.redeemedAt).toLocaleString('en-IN')}` : 'Show this at the theatre counter. One code admits one person.'}</small>
            <button className="btn btn--light" style={{ background: 'var(--velvet)', color: 'var(--light)' }} onClick={() => setQr(null)}>Done</button>
          </div>
        )}
      </Modal>
    </article>
  );
}

export function AccountPage() {
  const { user, ready, signOut } = useApp();
  const [bookings, setBookings] = useState(null);
  const [library, setLibrary] = useState(null);
  const load = () => {
    api.myBookings().then(setBookings).catch(() => setBookings([]));
    api.myLibrary().then(setLibrary).catch(() => setLibrary([]));
  };
  useEffect(() => { if (user) load(); }, [user]);
  if (!ready) return <div className="page-top wrap"><Loading /></div>;
  if (!user) return <Navigate to="/signin" state={{ from: '/account' }} replace />;

  return (
    <div className="page-top section">
      <div className="wrap">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', gap: '1rem', flexWrap: 'wrap' }}>
          <h1 className="page-title" style={{ marginBottom: 0 }}>Hi, {user.name.split(' ')[0]}</h1>
          <div style={{ display: 'flex', gap: '0.5rem' }}>
            {user.role === 'admin' && <Link to="/admin" className="btn btn--sm">Studio admin</Link>}
            <button className="btn btn--sm btn--ghost" onClick={signOut}>Sign out</button>
          </div>
        </div>

        <h2 style={{ fontSize: 'var(--t-xl)', margin: '4rem 0 1.5rem' }}>My pre-bookings</h2>
        {!bookings ? <Loading /> : bookings.length === 0 ? (
          <div className="empty"><p>You have not pre-booked a film yet. Reserve a place for ₹100 while it is being shot.</p><Link to="/prebook" className="btn btn--bulb">Choose a film</Link></div>
        ) : (
          <div className="stack">{bookings.map((b) => <BookingCard key={b.id} b={b} onChanged={load} />)}</div>
        )}

        <h2 style={{ fontSize: 'var(--t-xl)', margin: '4rem 0 1.5rem' }}>My UCF Play library</h2>
        {!library ? <Loading /> : library.length === 0 ? (
          <div className="empty"><p>Titles you unlock appear here. Shorts from ₹10.</p><Link to="/play" className="btn">Browse UCF Play</Link></div>
        ) : (
          <div className="title-grid">{library.map((c) => <TitleCard key={c.id} item={c} />)}</div>
        )}
      </div>
    </div>
  );
}
