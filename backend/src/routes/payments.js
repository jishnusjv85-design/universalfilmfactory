import { Router } from 'express';
import express from 'express';
import { Payment } from '../models/index.js';
import { ah, requireAuth } from '../middleware/auth.js';
import { markPaid, verifyCheckoutSignature, verifyWebhookSignature } from '../services/payments.js';

const r = Router();

/* Called by the frontend after Razorpay Checkout succeeds */
r.post('/payments/verify', express.json(), requireAuth, ah(async (req, res) => {
  const { orderId, paymentId, signature } = req.body || {};
  const payment = await Payment.findOne({ orderId, user: req.user.id });
  if (!payment) return res.status(404).json({ error: 'Payment not found.' });
  if (!verifyCheckoutSignature({ orderId, paymentId, signature })) {
    payment.status = 'failed';
    await payment.save();
    return res.status(400).json({ error: 'Payment could not be verified. No money is taken if it failed; try again.' });
  }
  const applied = await markPaid(orderId, paymentId || 'mock_pay');
  res.json({ ok: true, purpose: applied.purpose, refId: applied.refId });
}));

/*
 * Razorpay webhook (Dashboard → Settings → Webhooks → event "payment.captured" / "order.paid").
 * Safety net for users who close the tab before the verify call.
 * Mounted with a raw body parser in app.js.
 */
export const webhookHandler = ah(async (req, res) => {
  const signature = req.headers['x-razorpay-signature'];
  if (!verifyWebhookSignature(req.body, signature)) return res.status(400).json({ error: 'Invalid signature' });
  const event = JSON.parse(req.body.toString('utf8'));
  const entity = event?.payload?.payment?.entity;
  if (entity?.order_id && ['payment.captured', 'order.paid'].includes(event.event)) {
    await markPaid(entity.order_id, entity.id);
  }
  res.json({ ok: true });
});

export default r;
