// One-off update for the live database: the "Coming Soon" film becomes "Amma Return",
// with its teaser video in the card and on the film page. Safe to run more than once;
// bookings, codes and everything else are kept. ucf-deploy runs it once after a backup.
import mongoose from 'mongoose';
import { connectDB } from './db.js';
import { Film } from './models/index.js';

await connectDB();
const film = await Film.findOneAndUpdate(
  { slug: { $in: ['the-last-ferry-to-beypore', 'coming-soon', 'amma-return'] } },
  {
    $set: {
      slug: 'amma-return',
      title: 'Amma Return',
      comingSoon: false,
      poster: '/posters/amma-return-poster.webp',
      backdrop: '/posters/amma-return-backdrop.webp',
      posterVideo: '/videos/amma-return-card.mp4',
      backdropVideo: '/videos/amma-return-teaser.mp4',
      promos: [{ title: 'Teaser', kind: 'teaser', videoUrl: '/videos/amma-return-teaser.mp4', thumbnail: '/posters/amma-return-backdrop.webp' }],
    },
  },
  { new: true }
);
console.log(film ? `Updated: ${film.title} (/films/${film.slug})` : 'Film not found: nothing changed.');
await mongoose.disconnect();
