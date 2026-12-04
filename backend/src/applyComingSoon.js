// One-off update for a live database: turns "The Last Ferry to Beypore" into the
// "Coming Soon" card and page. Safe to run more than once.
// Docker:  docker compose exec api node src/applyComingSoon.js      Plain Node:  node src/applyComingSoon.js
import mongoose from 'mongoose';
import { connectDB } from './db.js';
import { Film } from './models/index.js';

await connectDB();
const film = await Film.findOneAndUpdate(
  { slug: { $in: ['the-last-ferry-to-beypore', 'coming-soon'] } },
  {
    $set: {
      slug: 'coming-soon',
      title: 'Coming Soon',
      genre: ['Real life story'],
      statusLine: 'Launching tomorrow',
      comingSoon: true,
      poster: '/brand/coming-soon-poster.webp',
      backdrop: '/brand/coming-soon-backdrop.webp',
    },
  },
  { new: true }
);
console.log(film ? `Updated: ${film.title} (/films/${film.slug}), bookings and codes kept.` : 'Film not found: nothing changed.');
await mongoose.disconnect();
