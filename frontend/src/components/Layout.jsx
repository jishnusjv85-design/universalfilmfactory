import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import Lenis from 'lenis';
import { useApp } from '../lib/store.jsx';
import { DEMO } from '../lib/api.js';
import { Logo } from './ui.jsx';

const LINKS = [
  { to: '/films', label: 'Films' },
  { to: '/prebook', label: 'Pre-book' },
  { to: '/promos', label: 'Promos' },
  { to: '/play', label: 'UCF Play' },
  { to: '/legacy', label: 'Legacy' },
  { to: '/gallery', label: 'Gallery' },
];

function useSmoothScroll() {
  const { pathname } = useLocation();
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const lenis = new Lenis({ duration: 1.15, smoothWheel: true });
    window.__lenis = lenis;
    let raf;
    const loop = (t) => {
      lenis.raf(t);
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(raf);
      lenis.destroy();
    };
  }, []);
  useEffect(() => {
    window.__lenis ? window.__lenis.scrollTo(0, { immediate: true }) : window.scrollTo(0, 0);
  }, [pathname]);
}

/* Film-leader countdown, once per browser session */
function Leader() {
  const [n, setN] = useState(() => (sessionStorage.getItem('ucf-leader') || window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 3));
  useEffect(() => {
    if (n <= 0) {
      sessionStorage.setItem('ucf-leader', '1');
      return;
    }
    const t = setTimeout(() => setN((x) => x - 1), 620);
    return () => clearTimeout(t);
  }, [n]);
  return (
    <AnimatePresence>
      {n > 0 && (
        <motion.div className="leader" exit={{ clipPath: 'inset(50% 0 50% 0)' }} transition={{ duration: 0.7, ease: [0.76, 0, 0.24, 1] }} aria-hidden="true">
          <div className="leader__ring">
            <div className="leader__cross" />
            <svg viewBox="0 0 100 100">
              <circle cx="50" cy="50" r="44" fill="none" stroke="rgba(255,241,220,.18)" strokeWidth="1" />
              <circle cx="50" cy="50" r="36" fill="none" stroke="rgba(255,241,220,.18)" strokeWidth="1" />
              <motion.circle
                key={n}
                cx="50" cy="50" r="40" fill="none" stroke="#FFB547" strokeWidth="8"
                initial={{ pathLength: 0 }} animate={{ pathLength: 1 }} transition={{ duration: 0.6, ease: 'linear' }}
                style={{ rotate: -90, transformOrigin: '50% 50%' }}
              />
            </svg>
            <span className="leader__num">{n}</span>
          </div>
          <p className="leader__name">Universal Cinema Factory presents</p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function Nav() {
  const { user } = useApp();
  const [solid, setSolid] = useState(false);
  const [open, setOpen] = useState(false);
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    const on = () => setSolid(window.scrollY > 40);
    on();
    window.addEventListener('scroll', on, { passive: true });
    return () => window.removeEventListener('scroll', on);
  }, []);
  return (
    <>
      <header className={`nav ${solid || open ? 'nav--solid' : ''}`}>
        <Link to="/" className="brand" aria-label="Universal Cinema Factory home">
          <Logo className="brand__logo" />
        </Link>
        <nav className="nav__links" aria-label="Main">
          {LINKS.map((l) => <NavLink key={l.to} to={l.to}>{l.label}</NavLink>)}
        </nav>
        <div className="nav__right">
          {user ? (
            <Link to={user.role === 'admin' ? '/admin' : '/account'} className="btn btn--sm">{user.role === 'admin' ? 'Studio admin' : 'My account'}</Link>
          ) : (
            <Link to="/signin" className="btn btn--sm">Sign in</Link>
          )}
          <button className="nav__burger" aria-label="Menu" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
            <span /><span /><span />
          </button>
        </div>
      </header>
      <AnimatePresence>
        {open && (
          <motion.nav className="drawer" aria-label="Mobile" initial={{ clipPath: 'inset(0 0 100% 0)' }} animate={{ clipPath: 'inset(0 0 0% 0)' }} exit={{ clipPath: 'inset(0 0 100% 0)' }} transition={{ duration: 0.5, ease: [0.76, 0, 0.24, 1] }}>
            {LINKS.map((l) => <NavLink key={l.to} to={l.to}>{l.label}</NavLink>)}
            <div className="drawer__foot">
              <Link className="btn btn--bulb" to="/prebook">Pre-book for ₹100</Link>
              {user ? <Link className="btn" to="/account">My tickets</Link> : <Link className="btn" to="/signin">Sign in</Link>}
            </div>
          </motion.nav>
        )}
      </AnimatePresence>
    </>
  );
}

function Footer() {
  return (
    <footer className="footer">
      <div className="wrap">
        <div className="footer__brand">
          <Logo className="footer__logo" size="lg" />
          <p className="muted">Films made in Kerala for every screen.</p>
        </div>
        <div className="footer__cols">
          <div>
            <h4>Watch</h4>
            <Link to="/promos">Promos and teasers</Link>
            <Link to="/play">UCF Play</Link>
            <Link to="/legacy">Our legacy</Link>
            <Link to="/gallery">Cinema gallery</Link>
          </div>
          <div>
            <h4>Book</h4>
            <Link to="/prebook">How pre-booking works</Link>
            <Link to="/films">Films in production</Link>
            <Link to="/account">My tickets</Link>
          </div>
          <div>
            <h4>Studio</h4>
            <a href="mailto:hello@universalcinemafactory.com">hello@universalcinemafactory.com</a>
            <a href="https://wa.me/918075005115" target="_blank" rel="noopener noreferrer">WhatsApp +91 80750 05115</a>
            <a href="tel:+919961902533">Mobile +91 99619 02533</a>
            <span className="muted">Kerala</span>
          </div>
        </div>
        <div className="footer__legal">
          <span>© {new Date().getFullYear()} Universal Cinema Factory. All rights reserved.</span>
          <span>Pay by UPI on WhatsApp or Razorpay</span>
        </div>
      </div>
    </footer>
  );
}

export default function Layout() {
  useSmoothScroll();
  return (
    <>
      <Leader />
      <Nav />
      <main id="main">
        <Outlet />
      </main>
      <Footer />
      {DEMO && <span className="demo-pill" title="No backend connected. Data is stored in this browser.">Demo mode: payments are simulated</span>}
    </>
  );
}
