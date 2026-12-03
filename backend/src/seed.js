// Seed demo films, streaming titles and gallery. Usage: npm run seed  (add --reset to wipe first)
import { readFileSync } from 'node:fs';
import mongoose from 'mongoose';
import { connectDB } from './db.js';
import { Content, Film, GalleryItem } from './models/index.js';

const data = JSON.parse(readFileSync(new URL('./seed-data.json', import.meta.url)));
await connectDB();
if (process.argv.includes('--reset')) {
  await Promise.all([Film.deleteMany({}), Content.deleteMany({}), GalleryItem.deleteMany({})]);
}
for (const f of data.films) await Film.updateOne({ slug: f.slug }, f, { upsert: true });
for (const c of data.content) await Content.updateOne({ slug: c.slug }, c, { upsert: true });
if ((await GalleryItem.countDocuments()) === 0) await GalleryItem.insertMany(data.gallery);
console.log(`Seeded ${data.films.length} films, ${data.content.length} titles, ${data.gallery.length} gallery items`);
await mongoose.disconnect();
