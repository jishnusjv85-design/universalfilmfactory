import jwt from 'jsonwebtoken';
import { config } from '../config.js';
import { User } from '../models/index.js';

export const signToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, config.jwtSecret, { expiresIn: config.jwtExpiresIn });

async function readUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, config.jwtSecret);
    return await User.findById(payload.sub);
  } catch {
    return null;
  }
}

export const optionalAuth = async (req, _res, next) => {
  req.user = await readUser(req);
  next();
};

export const requireAuth = async (req, res, next) => {
  req.user = await readUser(req);
  if (!req.user) return res.status(401).json({ error: 'Sign in to continue.' });
  next();
};

export const requireRole = (...roles) => async (req, res, next) => {
  req.user = req.user || (await readUser(req));
  if (!req.user) return res.status(401).json({ error: 'Sign in to continue.' });
  if (!roles.includes(req.user.role)) return res.status(403).json({ error: 'You do not have access to this area.' });
  next();
};

// Wrap async route handlers so thrown errors reach the error middleware
export const ah = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

export class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}
