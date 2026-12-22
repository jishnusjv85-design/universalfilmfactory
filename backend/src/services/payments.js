import crypto from 'node:crypto';
import Razorpay from 'razorpay';
import { config } from '../config.js';
import { HttpError } from '../middleware/auth.js';
import { Booking, Payment, Purchase, Film } from '../models/index.js';

let rzp = null;
const gateway = () => {
  if (!rzp) rzp = new Razorpay({ key_id: config.razorpay.keyId, key_secret: config.razorpay.keySecret });
  return rzp;
};

export const isMock = () => config.paymentMode === 'mock';
export const isTestGateway = () => isMock() || config.razorpay.keyId.startsWith('rzp_test_');

/** Can this visitor pay on the site? If not, the site offers WhatsApp instead. */
export function canPayOnline(user) {
  if (isMock()) return config.allowMock;
  if (!config.razorpay.keyId || !config.razorpay.keySecret) return false;
  if (!isTestGateway()) return true;
  return Boolean(user && (user.role === 'admin' || config.paymentTesters.includes(user.email)));
}

export const ticketCode = () =>
  'UCF-' + crypto.randomBytes(4).toString('hex').toUpperCase().replace(/(.{4})/, '$1-');

export const bookingRef = () => 'UCFB' + Date.now().toString(36).toUpperCase() + crypto.randomBytes(2).toString('hex').toUpperCase();

/**
 * Create a gateway order and a matching Payment row.
 * Returns what the frontend needs to open Razorpay Checkout.
 */
export async function createOrder({ user, purpose, refId, amount, description }) {
  if (!canPayOnline(user)) throw new HttpError(409, 'Online payment is not available right now. Please pay on WhatsApp.');
  const receipt = `${purpose}_${refId}`.slice(0, 40);
  let orderId;
  if (isMock()) {
    orderId = 'mock_order_' + crypto.randomBytes(8).toString('hex');
  } else {
    const order = await gateway().orders.create({
      amount: Math.round(amount * 100), // paise
      currency: 'INR',
      receipt,
      payment_capture: true,
      notes: { purpose, refId: String(refId), userId: String(user.id) },
    });
    orderId = order.id;
  }
  await Payment.create({ user: user.id, purpose, refId, amount, orderId, provider: isMock() ? 'mock' : 'razorpay' });
  return {
    orderId,
    amount: Math.round(amount * 100),
    currency: 'INR',
    keyId: config.razorpay.keyId,
    mock: isMock(),
    description,
    prefill: { name: user.name, email: user.email, contact: user.phone || '' },
  };
}

export function verifyCheckoutSignature({ orderId, paymentId, signature }) {
  if (isMock()) return config.allowMock;
  const expected = crypto
    .createHmac('sha256', config.razorpay.keySecret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  return safeEqual(expected, signature || '');
}

export function verifyWebhookSignature(rawBody, signature) {
  if (!config.razorpay.webhookSecret) return false;
  const expected = crypto.createHmac('sha256', config.razorpay.webhookSecret).update(rawBody).digest('hex');
  return safeEqual(expected, signature || '');
}

function safeEqual(a, b) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && crypto.timingSafeEqual(ab, bb);
}

/**
 * Mark a payment as paid and apply its effect exactly once.
 * Safe to call from both the checkout callback and the webhook.
 */
export async function markPaid(orderId, paymentId) {
  // Atomic claim so two concurrent callers can't both apply the effect
  const payment = await Payment.findOneAndUpdate(
    { orderId, appliedAt: { $exists: false } },
    { $set: { status: 'paid', paymentId, appliedAt: new Date() } },
    { new: true }
  );
  if (!payment) return Payment.findOne({ orderId }); // already applied (or unknown)

  if (payment.purpose === 'content') {
    const expiresAt = config.accessDays > 0 ? new Date(Date.now() + config.accessDays * 864e5) : undefined;
    await Purchase.create({ user: payment.user, content: payment.refId, amount: payment.amount, expiresAt });
    return payment;
  }

  const booking = await Booking.findById(payment.refId);
  if (!booking) return payment;

  booking.amountPaid += payment.amount;
  // A late reservation payment must not undo a confirmed booking
  if (payment.purpose === 'reservation' && booking.status !== 'confirmed') {
    booking.status = 'reserved';
    booking.reservedAt = new Date();
  }
  if (payment.purpose === 'balance' || payment.purpose === 'full') {
    booking.status = 'confirmed';
    booking.reservedAt = booking.reservedAt || new Date();
    booking.confirmedAt = new Date();
    if (booking.tickets.length === 0) {
      booking.tickets = Array.from({ length: config.pricing.ticketsPerBooking }, () => ({ code: ticketCode() }));
    }
  }
  await booking.save();
  return payment;
}

export async function filmById(id) {
  return Film.findById(id);
}
