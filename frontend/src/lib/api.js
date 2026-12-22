/**
 * One API surface, two implementations:
 *  - LIVE: talks to the Node backend when VITE_API_URL is set.
 *  - DEMO: runs entirely in the browser (localStorage) so the site can be shown
 *          to the client on Vercel before the backend is deployed.
 */
import { demoApi } from './demoApi.js';

const API_URL = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
export const DEMO = !API_URL;

const TOKEN_KEY = 'ucf-token';
export const getToken = () => localStorage.getItem(TOKEN_KEY) || '';
export const setToken = (t) => (t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY));

async function http(method, path, body, extraHeaders = {}) {
  const res = await fetch(`${API_URL}/api${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
      ...extraHeaders,
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

const liveApi = {
  pricing: () => http('GET', '/pricing'),
  films: () => http('GET', '/films'),
  film: (slug) => http('GET', `/films/${slug}`),
  promos: () => http('GET', '/promos'),
  content: (type) => http('GET', `/content${type ? `?type=${type}` : ''}`),
  contentItem: (slug) => http('GET', `/content/${slug}`),
  stream: (slug, code) => http('GET', `/content/${slug}/stream`, null, code ? { 'X-Watch-Code': code } : {}),
  redeem: (slug, code) => http('POST', `/content/${slug}/redeem`, { code }),
  gallery: () => http('GET', '/gallery'),

  register: (body) => http('POST', '/auth/register', body),
  login: (body) => http('POST', '/auth/login', body),
  me: () => http('GET', '/auth/me'),

  createBooking: (filmId, payFull = false) => http('POST', '/bookings', { filmId, payFull }),
  payBalance: (bookingId) => http('POST', `/bookings/${bookingId}/balance`),
  redeemBookingCode: (filmId, code) => http('POST', '/bookings/redeem', { filmId, code }),
  myBookings: () => http('GET', '/me/bookings'),
  purchase: (slug) => http('POST', `/content/${slug}/purchase`),
  myLibrary: () => http('GET', '/me/library'),
  verifyPayment: (body) => http('POST', '/payments/verify', body),

  admin: {
    stats: () => http('GET', '/admin/stats'),
    list: (entity) => http('GET', `/admin/${entity}`),
    create: (entity, body) => http('POST', `/admin/${entity}`, body),
    update: (entity, id, body) => http('PUT', `/admin/${entity}/${id}`, body),
    remove: (entity, id) => http('DELETE', `/admin/${entity}/${id}`),
    confirmRelease: (id, releaseDate) => http('POST', `/admin/films/${id}/confirm-release`, { releaseDate }),
    setPlayLaunch: (launchAt) => http('PUT', '/admin/play-launch', { launchAt }),
    bookings: () => http('GET', '/admin/bookings'),
    redeem: (code, theatre) => http('POST', '/admin/tickets/redeem', { code, theatre }),
    codes: (status) => http('GET', `/admin/codes${status ? `?status=${status}` : ''}`),
    createCodes: (body) => http('POST', '/admin/codes', body),
    removeCode: (id) => http('DELETE', `/admin/codes/${id}`),
  },
};

export const api = DEMO ? demoApi : liveApi;
