// One-off update for the live database: "Ninth Reel" becomes "Premadavanam"
// (directed by Pavanan Thandasery) with its real poster. Safe to run more than once;
// bookings, codes and everything else are kept. The server's ucf-deploy runs it once automatically.
import mongoose from 'mongoose';
import { connectDB } from './db.js';
import { Film } from './models/index.js';

await connectDB();
const film = await Film.findOneAndUpdate(
  { slug: { $in: ['ninth-reel', 'premadavanam'] } },
  {
    $set: {
      slug: 'premadavanam',
      title: 'Premadavanam',
      director: 'Pavanan Thandasery',
      poster: '/posters/premadavanam-poster.webp',
      backdrop: '/posters/premadavanam-backdrop.webp',
    },
  },
  { new: true }
);
console.log(film ? `Updated: ${film.title} (/films/${film.slug})` : 'Film not found: nothing changed.');
await mongoose.disconnect();
