import { useLocation, useNavigate } from 'react-router-dom';
import { api } from '../lib/api.js';
import { useApp } from '../lib/store.jsx';
import { usePricing } from '../lib/usePricing.js';
import { inr, longDate } from '../lib/format.js';
import PayCodeModal from './PayCodeModal.jsx';

/**
 * Pre-booking paid on WhatsApp.
 * mode: "reservation" (₹100) | "full" (₹1000) | "balance" (₹900, needs booking) | "code" (just enter a code)
 */
export default function PrebookPay({ film, mode, booking, open, onClose, onDone }) {
  const { user, toast } = useApp();
  const pricing = usePricing();
  const navigate = useNavigate();
  const location = useLocation();
  if (!film) return null;

  const total = pricing.reservation + pricing.balance;
  const n = pricing.ticketsPerBooking;
  // A film kept under wraps is never named
  const name = film.comingSoon ? 'our next film' : film.title;
  const quoted = film.comingSoon ? 'your upcoming film (Coming Soon)' : `"${film.title}"`;
  const who = user ? ` My name is ${user.name} (${user.email}).` : '';
  const cfg = {
    reservation: {
      amount: pricing.reservation,
      heading: `Pre-book ${name}`,
      steps: [
        `Pay ${inr(pricing.reservation)} on WhatsApp by UPI to reserve.`,
        'We send you a 6-digit booking code.',
        `Enter it here. You pay the ${inr(pricing.balance)} balance when the release date is announced.`,
      ],
      message: `Hi Universal Cinema Factory, I want to pre-book ${quoted} with the ${inr(pricing.reservation)} reservation.${who} Please share the payment details.`,
    },
    full: {
      amount: total,
      heading: `Pre-book ${name}: ${n} tickets`,
      steps: [
        `Pay ${inr(total)} on WhatsApp by UPI.`,
        'We send you a 6-digit booking code.',
        `Enter it here and your ${n} tickets appear in My tickets.`,
      ],
      message: `Hi Universal Cinema Factory, I want to pre-book ${quoted} and pay ${inr(total)} for ${n} tickets.${who} Please share the payment details.`,
    },
    balance: {
      amount: booking ? total - booking.amountPaid : pricing.balance,
      heading: `Pay the balance for ${name}`,
      steps: [
        `Pay ${inr(booking ? total - booking.amountPaid : pricing.balance)} on WhatsApp by UPI${film.releaseDate ? ` before ${longDate(film.releaseDate)}` : ''}.`,
        'We send you a 6-digit booking code.',
        `Enter it here and your ${n} tickets are issued.`,
      ],
      message: `Hi Universal Cinema Factory, I want to pay the ${inr(pricing.balance)} balance for ${quoted} (booking ${booking?.reference || ''}).${who} Please share the payment details.`,
    },
    code: {
      amount: null,
      heading: 'Enter your booking code',
      steps: [
        'Use the 6-digit code we sent you on WhatsApp for this film.',
        'It works once, on the account you are signed in with.',
      ],
      message: '',
    },
  }[mode || 'code'];

  return (
    <PayCodeModal
      open={open}
      onClose={onClose}
      amount={cfg.amount}
      heading={cfg.heading}
      steps={cfg.steps}
      message={cfg.message}
      whatsapp={pricing.whatsapp}
      codeLabel={mode === 'code' ? 'Booking code' : 'Already paid? Enter your code'}
      signInFirst={!user}
      onSignIn={() => navigate('/signin', { state: { from: location.pathname } })}
      onRedeem={async (code) => {
        const r = await api.redeemBookingCode(film.id, code);
        toast(
          r.purpose === 'reservation'
            ? `Reserved. Your place for ${name} is saved in My tickets.`
            : `Paid. Your ${n} tickets for ${name} are in My tickets.`,
          'success'
        );
        onClose();
        onDone?.(r);
      }}
    />
  );
}
