import { useState } from 'react';
import { Modal } from './ui.jsx';
import { inr } from '../lib/format.js';
import { whatsappLink } from '../lib/watchCodes.js';

export const WhatsAppIcon = () => (
  <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="currentColor">
    <path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2c-1.5 0-3-.4-4.3-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.2-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" />
  </svg>
);

/**
 * Pay on the site with Razorpay when onPayOnline is given; otherwise pay on WhatsApp
 * and enter the 6-digit code the studio sends back. Codes work either way.
 * Used for UCF Play titles and every pre-booking step.
 *  - amount: rupees shown on the WhatsApp button (omit for "I have a code" only)
 *  - onRedeem(code): resolves on success, throws Error(message) on a bad code
 *  - signInFirst: show a sign-in button instead of the code box
 */
export default function PayCodeModal({ open, onClose, amount, heading, steps, message, whatsapp, onRedeem, codeLabel = 'Already have a code?', signInFirst, onSignIn, onPayOnline, payLabel, testPayments }) {
  const [code, setCode] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      await onRedeem(code);
      setCode('');
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal open={open} onClose={onClose} label={heading}>
      <div className="unlock">
        <button className="close-btn unlock__close" onClick={onClose} aria-label="Close">×</button>
        {amount != null && <span className="unlock__price">{inr(amount)}</span>}
        <h2>{heading}</h2>
        <ol className="unlock__steps">
          {steps.map((s) => <li key={s}>{s}</li>)}
        </ol>
        {amount != null && onPayOnline && (
          <>
            <button className="btn btn--bulb btn--block" onClick={onPayOnline}>{payLabel || `Pay ${inr(amount)}`}</button>
            {testPayments && <p className="muted" style={{ margin: 0, fontSize: 'var(--t-sm)' }}>Test mode. No real money is charged.</p>}
          </>
        )}
        {amount != null && !onPayOnline && (
          <a className="btn btn--whatsapp btn--block" href={whatsappLink(whatsapp, message)} target="_blank" rel="noopener noreferrer">
            <WhatsAppIcon />
            Pay {inr(amount)} on WhatsApp
          </a>
        )}
        <div className="unlock__form">
          {signInFirst ? (
            <>
              <p className="muted" style={{ margin: 0 }}>Sign in before you enter your code, so your booking and tickets are saved to your account.</p>
              <button className="btn btn--bulb" onClick={onSignIn}>Sign in to enter your code</button>
            </>
          ) : (
            <form onSubmit={submit} style={{ display: 'grid', gap: '0.5rem' }}>
              <label htmlFor="pay-code">{codeLabel}</label>
              <div className="unlock__row">
                <input
                  id="pay-code"
                  className="code-input"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  placeholder="000000"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  aria-describedby={error ? 'pay-code-error' : undefined}
                />
                <button className="btn btn--bulb" disabled={busy || code.length !== 6}>{busy ? 'Checking…' : 'Confirm'}</button>
              </div>
              {error && <p id="pay-code-error" className="form-error" role="alert">{error}</p>}
            </form>
          )}
        </div>
      </div>
    </Modal>
  );
}
