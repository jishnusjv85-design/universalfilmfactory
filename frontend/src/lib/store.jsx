import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { api, setToken, getToken, DEMO } from './api.js';
import { inr } from './format.js';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

const loadRazorpay = () =>
  new Promise((resolve, reject) => {
    if (window.Razorpay) return resolve();
    const s = document.createElement('script');
    s.src = 'https://checkout.razorpay.com/v1/checkout.js';
    s.onload = resolve;
    s.onerror = () => reject(new Error('Could not load the payment window. Check your connection and try again.'));
    document.body.appendChild(s);
  });

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [ready, setReady] = useState(false);
  const [toasts, setToasts] = useState([]);
  const [mockOrder, setMockOrder] = useState(null);
  const mockResolver = useRef(null);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    if (!getToken()) return setReady(true);
    api.me().then((r) => setUser(r.user)).catch(() => setToken('')).finally(() => setReady(true));
  }, []);

  const toast = useCallback((message, tone = 'info') => {
    const t = { id: Math.random(), message, tone };
    setToasts((x) => [...x, t]);
    setTimeout(() => setToasts((x) => x.filter((y) => y.id !== t.id)), 4200);
  }, []);

  const signIn = async (mode, body) => {
    const r = mode === 'register' ? await api.register(body) : await api.login(body);
    setToken(r.token);
    setUser(r.user);
    return r.user;
  };
  const signOut = () => {
    setToken('');
    setUser(null);
    navigate('/');
  };

  /** Ask the visitor to sign in first, then come back here */
  const requireUser = () => {
    if (user) return true;
    navigate('/signin', { state: { from: location.pathname } });
    toast('Sign in or create an account to continue.');
    return false;
  };

  /** Open the payment window for an order and verify it with the API */
  const checkout = async (order) => {
    let result;
    if (order.mock) {
      result = await new Promise((resolve, reject) => {
        mockResolver.current = { resolve, reject };
        setMockOrder(order);
      });
    } else {
      await loadRazorpay();
      result = await new Promise((resolve, reject) => {
        const rzp = new window.Razorpay({
          key: order.keyId,
          amount: order.amount,
          currency: order.currency,
          order_id: order.orderId,
          name: 'Universal Cinema Factory',
          description: order.description,
          prefill: order.prefill,
          theme: { color: '#FFB547' },
          handler: (r) => resolve({ orderId: r.razorpay_order_id, paymentId: r.razorpay_payment_id, signature: r.razorpay_signature }),
          modal: { ondismiss: () => reject(new Error('Payment cancelled. You have not been charged.')) },
        });
        // On a failed attempt Razorpay shows the reason and lets the customer retry in the same window
        rzp.open();
      });
    }
    try {
      return await api.verifyPayment(result);
    } catch (e) {
      // Money may have been taken: never say otherwise. The Razorpay webhook applies it if this call was lost.
      if (order.mock) throw e;
      throw new Error(`We received your payment but could not confirm it yet. Check My tickets in a few minutes, or message us on WhatsApp with payment ID ${result.paymentId}.`);
    }
  };

  const closeMock = (paid) => {
    const order = mockOrder;
    setMockOrder(null);
    if (paid) mockResolver.current?.resolve({ orderId: order.orderId, paymentId: 'pay_demo_' + Date.now() });
    else mockResolver.current?.reject(new Error('Payment cancelled. You have not been charged.'));
  };

  /** Pre-book a film: ₹100 reservation (or ₹1000 at once after the release date is set) */
  const prebook = async (film, payFull = false) => {
    if (!requireUser()) return false;
    const name = film.comingSoon ? 'our next film' : film.title;
    try {
      const { order } = await api.createBooking(film.id, payFull);
      await checkout(order);
      toast(payFull ? `Booked. Your 12 tickets for ${name} are in your account.` : `Reserved. Your place for ${name} is saved in My tickets.`, 'success');
      navigate('/account');
      return true;
    } catch (e) {
      toast(e.message, 'error');
      return false;
    }
  };

  const payBalance = async (booking) => {
    try {
      const { order } = await api.payBalance(booking.id);
      await checkout(order);
      toast('Balance paid. Your 12 tickets are ready.', 'success');
      return true;
    } catch (e) {
      toast(e.message, 'error');
      return false;
    }
  };

  const unlock = async (item) => {
    if (!requireUser()) return false;
    try {
      const { order } = await api.purchase(item.slug);
      await checkout(order);
      toast(`Unlocked. Enjoy ${item.title}.`, 'success');
      return true;
    } catch (e) {
      toast(e.message, 'error');
      return false;
    }
  };

  return (
    <Ctx.Provider value={{ user, ready, signIn, signOut, toast, checkout, prebook, payBalance, unlock, requireUser }}>
      {children}

      <AnimatePresence>
        {mockOrder && (
          <motion.div className="modal-scrim" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => closeMock(false)}>
            <motion.div
              className="paysheet"
              role="dialog"
              aria-modal="true"
              aria-label="Payment"
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <p className="paysheet__note">{DEMO ? 'Demo payment. No money is charged.' : 'Test payment. No money is charged.'}</p>
              <p className="paysheet__desc">{mockOrder.description}</p>
              <p className="paysheet__amount">{inr(mockOrder.amount / 100)}</p>
              <div className="paysheet__methods" aria-hidden="true">
                <span>UPI</span><span>Card</span><span>Netbanking</span><span>Wallet</span>
              </div>
              <button className="btn btn--bulb btn--block" onClick={() => closeMock(true)} autoFocus>
                Pay {inr(mockOrder.amount / 100)}
              </button>
              <button className="btn btn--ghost btn--block" onClick={() => closeMock(false)}>Cancel</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="toasts" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div key={t.id} className={`toast toast--${t.tone}`} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 8 }}>
              {t.message}
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </Ctx.Provider>
  );
}
