// One-off update for the live database: "Monsoon Ledger" becomes "Sardar Modi" with its
// real poster. Safe to run more than once; bookings, codes and everything else are kept.
// The server's ucf-deploy runs it once automatically after a database backup.
import mongoose from 'mongoose';
import { connectDB } from './db.js';
import { Film } from './models/index.js';

await connectDB();
const film = await Film.findOneAndUpdate(
  { slug: { $in: ['monsoon-ledger', 'sardar-modi'] } },
  {
    $set: {
      slug: 'sardar-modi',
      title: 'Sardar Modi',
      poster: '/posters/sardar-modi-poster.webp',
      backdrop: '/posters/sardar-modi-backdrop.webp',
    },
  },
  { new: true }
);
console.log(film ? `Updated: ${film.title} (/films/${film.slug})` : 'Film not found: nothing changed.');
await mongoose.disconnect();
