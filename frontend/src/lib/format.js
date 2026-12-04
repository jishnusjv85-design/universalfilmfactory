export const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');

export const longDate = (d) =>
  d ? new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

export const STATUS = {
  announced: { label: 'Announced', line: 'Pre-booking opens when filming starts' },
  shooting: { label: 'Shooting now', line: 'Cameras are rolling' },
  post_production: { label: 'In the edit', line: 'In post-production' },
  release_confirmed: { label: 'Release date set', line: 'Release date announced' },
  released: { label: 'In theatres', line: 'Now playing' },
};
export const STAGES = ['announced', 'shooting', 'post_production', 'release_confirmed', 'released'];

export const TYPE_LABEL = { short: 'Short film', film: 'Feature film', series: 'Web series' };

export const canPrebook = (f) => f && f.prebookOpen && ['announced', 'shooting', 'post_production', 'release_confirmed'].includes(f.status) && f.status !== 'announced';

export const filmLine = (f) => {
  if (f.statusLine) return f.statusLine;
  if (f.status === 'release_confirmed') return `In theatres ${longDate(f.releaseDate)}`;
  return STATUS[f.status]?.line || '';
};
