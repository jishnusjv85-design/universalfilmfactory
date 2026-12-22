import mongoose from 'mongoose';

const { Schema, model, models } = mongoose;
const opts = { timestamps: true, toJSON: { virtuals: true, versionKey: false } };

/* ---------- Users ---------- */
const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phone: { type: String, trim: true },
    city: { type: String, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['user', 'admin', 'theatre'], default: 'user' },
  },
  opts
);

/* ---------- Films (theatrical releases that can be pre-booked) ---------- */
// Status lifecycle: announced -> shooting -> post_production -> release_confirmed -> released
const filmSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    tagline: String,
    synopsis: String,
    genre: [String],
    language: { type: String, default: 'Malayalam' },
    director: String,
    cast: [String],
    status: {
      type: String,
      enum: ['announced', 'shooting', 'post_production', 'release_confirmed', 'released'],
      default: 'announced',
    },
    releaseDate: Date, // set when status becomes release_confirmed
    statusLine: String, // optional text shown instead of the automatic line, e.g. "Launching tomorrow"
    comingSoon: { type: Boolean, default: false }, // film page becomes a full-screen teaser and hides the details
    launchAt: Date, // optional: shows a live countdown on the coming-soon page
    prebookOpen: { type: Boolean, default: true },
    prebookLimit: { type: Number, default: 0 }, // 0 = unlimited bookings
    poster: String,
    backdrop: String,
    posterVideo: String, // optional muted loop shown in the card
    backdropVideo: String, // optional muted loop behind the film page title
    palette: [String], // two colours used for the generated poster when no image is set
    promos: [{ title: String, videoUrl: String, thumbnail: String, kind: { type: String, default: 'teaser' } }],
    featured: { type: Boolean, default: false },
    heroFirst: { type: Boolean, default: false }, // home hero: play this film's teaser right after the Studio video
    order: { type: Number, default: 0 },
  },
  opts
);

/* ---------- Bookings (₹100 reservation + ₹900 balance = 12 tickets) ---------- */
const ticketSchema = new Schema(
  {
    code: { type: String, required: true },
    redeemedAt: Date,
    theatre: String,
  },
  { _id: false }
);

const bookingSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    film: { type: Schema.Types.ObjectId, ref: 'Film', required: true, index: true },
    // pending -> reserved (₹100 paid) -> confirmed (₹1000 paid, tickets issued) ; cancelled
    status: { type: String, enum: ['pending', 'reserved', 'confirmed', 'cancelled'], default: 'pending' },
    amountPaid: { type: Number, default: 0 },
    reference: { type: String, unique: true },
    tickets: [ticketSchema],
    reservedAt: Date,
    confirmedAt: Date,
  },
  opts
);

/* ---------- Streaming catalogue (pay per title) ---------- */
const episodeSchema = new Schema(
  { title: String, number: Number, duration: String, videoUrl: String },
  { _id: true }
);

const contentSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    type: { type: String, enum: ['short', 'film', 'series'], required: true },
    synopsis: String,
    genre: [String],
    language: { type: String, default: 'Malayalam' },
    duration: String,
    year: Number,
    poster: String,
    thumbnail: String,
    palette: [String],
    trailerUrl: String, // free to watch
    videoUrl: { type: String, select: false }, // paid — only returned by /stream after purchase
    episodes: { type: [episodeSchema], select: false },
    episodeCount: { type: Number, default: 0 },
    published: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  opts
);

const purchaseSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    content: { type: Schema.Types.ObjectId, ref: 'Content', required: true },
    amount: Number,
    expiresAt: Date, // null = lifetime
  },
  opts
);
purchaseSchema.index({ user: 1, content: 1 });

/* ---------- Payments (one row per gateway order) ---------- */
const paymentSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    purpose: { type: String, enum: ['reservation', 'balance', 'full', 'content'], required: true },
    refId: { type: Schema.Types.ObjectId, required: true }, // booking or content id
    amount: { type: Number, required: true }, // rupees
    orderId: { type: String, required: true, unique: true },
    paymentId: String,
    status: { type: String, enum: ['created', 'paid', 'failed'], default: 'created' },
    provider: { type: String, default: 'razorpay' },
    appliedAt: Date,
  },
  opts
);

/* ---------- Payment codes (paid on WhatsApp, redeemed on the site) ---------- */
// purpose "play": one code = one UCF Play title at the code's price tier; keeps working for that title.
// purpose "reservation" | "balance" | "full": a pre-booking payment for one film, used once by a signed-in account.
const watchCodeSchema = new Schema(
  {
    code: { type: String, required: true, unique: true }, // 6 digits
    purpose: { type: String, enum: ['play', 'reservation', 'balance', 'full'], default: 'play' },
    tier: { type: String, enum: ['short', 'film', 'series'] }, // play codes only
    film: { type: Schema.Types.ObjectId, ref: 'Film' }, // pre-booking codes only
    booking: { type: Schema.Types.ObjectId, ref: 'Booking' },
    status: { type: String, enum: ['unused', 'used'], default: 'unused', index: true },
    content: { type: Schema.Types.ObjectId, ref: 'Content' },
    user: { type: Schema.Types.ObjectId, ref: 'User' },
    customer: String, // name or phone, for the admin's records
    note: String,
    usedAt: Date,
    createdBy: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  opts
);

/* ---------- Gallery / legacy ---------- */
const gallerySchema = new Schema(
  {
    title: String,
    caption: String,
    year: Number,
    image: String,
    category: { type: String, default: 'on-set' },
    order: { type: Number, default: 0 },
  },
  opts
);

/* ---------- Site settings (one row per key) ---------- */
const settingSchema = new Schema({ key: { type: String, required: true, unique: true }, date: Date }, opts);

export const Setting = models.Setting || model('Setting', settingSchema);
export const User = models.User || model('User', userSchema);
export const Film = models.Film || model('Film', filmSchema);
export const Booking = models.Booking || model('Booking', bookingSchema);
export const Content = models.Content || model('Content', contentSchema);
export const Purchase = models.Purchase || model('Purchase', purchaseSchema);
export const Payment = models.Payment || model('Payment', paymentSchema);
export const WatchCode = models.WatchCode || model('WatchCode', watchCodeSchema);
export const GalleryItem = models.GalleryItem || model('GalleryItem', gallerySchema);
