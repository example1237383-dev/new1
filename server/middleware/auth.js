import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export function signSession(user) {
  return jwt.sign({ sub: user.id, email: user.email }, config.jwtSecret, {
    expiresIn: config.jwtTtl,
  });
}

export function setSessionCookie(res, token) {
  res.cookie(config.cookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: config.isProd,
    maxAge: 7 * 24 * 60 * 60 * 1000,
    path: '/',
  });
}

export function clearSessionCookie(res) {
  res.clearCookie(config.cookieName, { path: '/' });
}

function readToken(req) {
  const cookieToken = req.cookies?.[config.cookieName];
  if (cookieToken) return cookieToken;
  const header = req.get('authorization');
  if (header && header.startsWith('Bearer ')) return header.slice(7).trim();
  return null;
}

/** Resolves the student for a request without rejecting anonymous visitors. */
export async function attachUser(req, res, next) {
  try {
    const token = readToken(req);
    if (!token) return next();
    const payload = jwt.verify(token, config.jwtSecret);
    const store = await req.app.locals.store();
    const user = await store.findUserById(payload.sub);
    if (user) req.user = user;
    next();
  } catch {
    next();
  }
}

export function requireAuth(req, res, next) {
  if (!req.user) {
    return res.status(401).json({
      error: 'Your session has expired. Please sign in again.',
      code: 'unauthenticated',
    });
  }
  next();
}

export function sanitizeUser(user) {
  if (!user) return null;
  return {
    id: user.id,
    name: user.name || '',
    email: user.email,
    profile: user.profile || {},
    settings: {
      syncIntervalMinutes: user.settings?.syncIntervalMinutes ?? config.defaultSyncIntervalMinutes,
      attendanceThreshold: user.settings?.attendanceThreshold ?? config.defaultThreshold,
      autoSync: user.settings?.autoSync ?? true,
      theme: user.settings?.theme || 'dark',
    },
    linkTokenSet: Boolean(user.linkTokenHash),
    lastSyncAt: user.lastSyncAt || null,
    lastSyncStatus: user.lastSyncStatus || null,
    lastSyncSource: user.lastSyncSource || null,
    lastSyncMessage: user.lastSyncMessage || null,
    createdAt: user.createdAt || null,
  };
}
