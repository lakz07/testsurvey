import bcrypt from 'bcryptjs';
import { get, run, uid, nowIso } from './db.js';

const SESSION_DAYS = 14;

export function hashPassword(password) {
  return bcrypt.hashSync(password, 10);
}
export function verifyPassword(password, hash) {
  return bcrypt.compareSync(password, hash);
}

export function createSession(userId) {
  const token = uid('sess_') + '_' + Math.random().toString(36).slice(2);
  const now = nowIso();
  const expires = new Date(Date.now() + SESSION_DAYS * 86400000).toISOString();
  run('INSERT INTO sessions (id, user_id, token, created_at, expires_at) VALUES (?, ?, ?, ?, ?)', uid('s_'), userId, token, now, expires);
  return { token, expiresAt: expires };
}

export function getUserBySessionToken(token) {
  if (!token) return null;
  const row = get(`
    SELECT u.id, u.name, u.email, u.role, u.language, u.created_at
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token = ? AND s.expires_at > ?
  `, token, nowIso());
  return row || null;
}

export function deleteSession(token) {
  if (!token) return;
  run('DELETE FROM sessions WHERE token = ?', token);
}

export function sanitizeUser(u) {
  if (!u) return null;
  return { id: u.id, name: u.name, email: u.email, role: u.role, language: u.language, createdAt: u.created_at };
}

export function requireAuth(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Authentication required' });
  next();
}
export function requireAdmin(req, res, next) {
  if (!req.user) return res.status(401).json({ error: 'Authentication required' });
  if (req.user.role !== 'admin') return res.status(403).json({ error: 'Admin access required' });
  next();
}
