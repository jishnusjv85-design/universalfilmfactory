import 'dotenv/config';

const required = (name, fallback) => {
  const v = process.env[name] ?? fallback;
  if (v === undefined) throw new Error(`Missing env var ${name}`);
  return v;
};

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT || 4000),
  mongoUri: required('MONGODB_URI', 'mongodb://127.0.0.1:27017/ucf'),
  jwtSecret: required('JWT_SECRET', 'change-me-in-production'),
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '30d',
  // Comma-separated list of allowed frontend origins, e.g. https://ucf.vercel.app,https://universalcinemafactory.com
  corsOrigins: (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',').map((s) => s.trim()),

  // "razorpay" for live/test Razorpay keys, "mock" to test the full flow without a gateway
  paymentMode: process.env.PAYMENT_MODE || (process.env.RAZORPAY_KEY_ID ? 'razorpay' : 'mock'),
  razorpay: {
    keyId: process.env.RAZORPAY_KEY_ID || '',
    keySecret: process.env.RAZORPAY_KEY_SECRET || '',
    webhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || '',
  },

  // All amounts in rupees. The server is the only source of truth for prices.
  pricing: {
    reservation: Number(process.env.PRICE_RESERVATION || 100),
    balance: Number(process.env.PRICE_BALANCE || 900),
    ticketsPerBooking: Number(process.env.TICKETS_PER_BOOKING || 12),
    content: {
      short: Number(process.env.PRICE_SHORT || 10),
      film: Number(process.env.PRICE_FILM || 20),
      series: Number(process.env.PRICE_SERIES || 50),
    },
  },
  // UCF Play is paid on WhatsApp: customers message this number, pay by UPI,
  // and receive a 6-digit watch code. Digits only, with country code, e.g. 919876543210
  whatsappNumber: (process.env.WHATSAPP_NUMBER || '918075005115').replace(/\D/g, ''),
  // 0 = lifetime access after purchase; otherwise number of days
  accessDays: Number(process.env.ACCESS_DAYS || 0),
};

export const bookingTotal = () => config.pricing.reservation + config.pricing.balance;
