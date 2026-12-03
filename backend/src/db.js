import mongoose from 'mongoose';
import { config } from './config.js';

// Cached connection so serverless (Vercel) invocations reuse one pool.
let cached = globalThis.__ucfMongo;
if (!cached) cached = globalThis.__ucfMongo = { conn: null, promise: null };

export async function connectDB() {
  if (cached.conn) return cached.conn;
  if (!cached.promise) {
    mongoose.set('strictQuery', true);
    cached.promise = mongoose.connect(config.mongoUri, { maxPoolSize: 10 }).then((m) => m);
  }
  cached.conn = await cached.promise;
  return cached.conn;
}
