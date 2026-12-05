// One-off update for the live database: Amma Return's teaser plays right after the
// Studio video in the home hero, and no longer replaces the Studio video itself.
// Safe to run more than once. ucf-deploy runs it once automatically after a backup.
import mongoose from 'mongoose';
import { connectDB } from './db.js';
import { Film } from './models/index.js';

await connectDB();
const film = await Film.findOneAndUpdate({ slug: 'amma-return' }, { $set: { heroFirst: true } }, { new: true });
console.log(film ? `Updated: ${film.title} now follows the Studio video` : 'Film not found: nothing changed.');
await mongoose.disconnect();
