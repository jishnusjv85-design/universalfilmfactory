import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { User } from '../models/index.js';
import { ah, requireAuth, signToken } from '../middleware/auth.js';

const r = Router();
const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, phone: u.phone, city: u.city, role: u.role });

r.post('/register', ah(async (req, res) => {
  const { name, email, password, phone, city } = req.body || {};
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email and password are required.' });
  if (password.length < 8) return res.status(400).json({ error: 'Use a password with at least 8 characters.' });
  if (await User.exists({ email: email.toLowerCase() }))
    return res.status(409).json({ error: 'An account with this email already exists. Sign in instead.' });
  const user = await User.create({ name, email, phone, city, passwordHash: await bcrypt.hash(password, 10) });
  res.status(201).json({ token: signToken(user), user: publicUser(user) });
}));

r.post('/login', ah(async (req, res) => {
  const { email, password } = req.body || {};
  const user = await User.findOne({ email: (email || '').toLowerCase() }).select('+passwordHash');
  if (!user || !(await bcrypt.compare(password || '', user.passwordHash)))
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  res.json({ token: signToken(user), user: publicUser(user) });
}));

r.get('/me', requireAuth, (req, res) => res.json({ user: publicUser(req.user) }));

export default r;
