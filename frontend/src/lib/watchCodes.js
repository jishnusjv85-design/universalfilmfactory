/** Remembers which watch code unlocked which title on this device, so the viewer never re-enters it. */
const KEY = 'ucf-watch-codes';
const read = () => {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || {};
  } catch {
    return {};
  }
};
export const savedCode = (slug) => read()[slug] || '';
export const saveCode = (slug, code) => localStorage.setItem(KEY, JSON.stringify({ ...read(), [slug]: code }));
export const forgetCode = (slug) => {
  const all = read();
  delete all[slug];
  localStorage.setItem(KEY, JSON.stringify(all));
};
/** Mark titles unlocked on this device as owned for the catalogue cards */
export const withLocalUnlocks = (items) => items.map((c) => (savedCode(c.slug) ? { ...c, owned: true } : c));

const TIER = { short: 'short film', film: 'feature film', series: 'web series' };
export const tierName = (t) => TIER[t] || t;

/** wa.me link. With no number, WhatsApp opens its chat picker with the message filled in. */
export const whatsappLink = (number, text) => {
  let n = String(number || '').replace(/\D/g, '');
  if (n.length === 10) n = '91' + n; // Indian mobile typed without country code
  return `https://wa.me/${n}?text=${encodeURIComponent(text)}`;
};
