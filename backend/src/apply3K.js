// One-off update for the live database: "Kalari Nights" becomes "3K: Krishna Kuchela Kamsa"
// with its poster. Safe to run more than once; bookings, codes and everything else are kept.
// The server's ucf-deploy runs it once automatically after a database backup.
import mongoose from 'mongoose';
import { connectDB } from './db.js';
import { Film } from './models/index.js';

await connectDB();
const film = await Film.findOneAndUpdate(
  { slug: { $in: ['kalari-nights', '3k-krishna-kuchela-kamsa'] } },
  {
    $set: {
      slug: '3k-krishna-kuchela-kamsa',
      title: '3K: Krishna Kuchela Kamsa',
      poster: '/posters/3k-poster.webp',
      backdrop: '/posters/3k-backdrop.webp',
    },
  },
  { new: true }
);
console.log(film ? `Updated: ${film.title} (/films/${film.slug})` : 'Film not found: nothing changed.');
await mongoose.disconnect();
