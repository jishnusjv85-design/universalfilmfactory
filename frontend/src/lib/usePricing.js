import { useEffect, useState } from 'react';
import { api } from './api.js';
import { useApp } from './store.jsx';

const DEFAULT = {
  reservation: 100, balance: 900, ticketsPerBooking: 12,
  play: { price: 2, prelaunchPrice: 2, launchPrice: 20, launched: false, launchAt: null },
  content: { short: 2, film: 2, series: 2 },
  whatsapp: '918075005115', payOnline: false, testPayments: false,
};
let cache = null;
let cacheFor; // user id the cached answer was for: online payment can differ per account while testing
const listeners = new Set();

/** Ask the server again, e.g. after the admin changes the launch date */
export const refreshPricing = () => {
  cache = null;
  listeners.forEach((fn) => fn());
};

/** Prices always come from the server so the UI and payments never disagree */
export function usePricing() {
  const { user, ready } = useApp();
  const who = user?.id || null;
  const [p, setP] = useState(cache || DEFAULT);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const fn = () => setTick((n) => n + 1);
    listeners.add(fn);
    return () => listeners.delete(fn);
  }, []);
  useEffect(() => {
    if (!ready) return undefined;
    if (cache && cacheFor === who) { setP(cache); return undefined; }
    let live = true;
    api.pricing().then((x) => { cache = x; cacheFor = who; if (live) setP(x); }).catch(() => {});
    return () => { live = false; };
  }, [who, ready, tick]);
  return p;
}
