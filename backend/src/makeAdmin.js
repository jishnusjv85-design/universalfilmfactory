// Promote an existing account: npm run make-admin -- you@example.com [admin|theatre]
import mongoose from 'mongoose';
import { connectDB } from './db.js';
import { User } from './models/index.js';

const [email, role = 'admin'] = process.argv.slice(2);
if (!email) {
  console.error('Usage: npm run make-admin -- email@example.com [admin|theatre]');
  process.exit(1);
}
await connectDB();
const u = await User.findOneAndUpdate({ email: email.toLowerCase() }, { role }, { new: true });
console.log(u ? `${u.email} is now ${u.role}` : 'No user with that email — register on the site first.');
await mongoose.disconnect();
