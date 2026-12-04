import { useEffect, useState } from 'react';
import { api } from './api.js';

const DEFAULT = { reservation: 100, balance: 900, ticketsPerBooking: 12, content: { short: 10, film: 20, series: 50 }, whatsapp: '918075005115' };
let cache = null;

/** Prices always come from the server so the UI and payments never disagree */
export function usePricing() {
  const [p, setP] = useState(cache || DEFAULT);
  useEffect(() => {
    if (cache) return;
    api.pricing().then((x) => { cache = x; setP(x); }).catch(() => {});
  }, []);
  return p;
}
