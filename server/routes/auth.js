import crypto from 'node:crypto';
import express from 'express';
import bcrypt from 'bcryptjs';
import { config } from '../config.js';
import {
  requireAuth,
  sanitizeUser,
  setSessionCookie,
  clearSessionCookie,
  signSession,
} from '../middleware/auth.js';
import { buildSampleRecords, sampleProfile } from '../services/sample.js';

const demoEnabled = process.env.DEMO_MODE !== 'false';
const DEMO_EMAIL = 'demo@gvpihlr.local';

const router = express.Router();

const attempts = new Map();
function rateLimit(req, res, next) {
  const key = req.ip || 'unknown';
  const now = Date.now();
  const entry = attempts.get(key) || { count: 0, resetAt: now + config.limits.loginWindowMs };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + config.limits.loginWindowMs;
  }
  entry.count += 1;
  attempts.set(key, entry);
  if (entry.count > config.limits.loginAttempts) {
    const retryAfter = Math.ceil((entry.resetAt - now) / 1000);
    res.set('Retry-After', String(retryAfter));
    return res.status(429).json({
      error: 'Too many sign-in attempts. Please wait a few minutes and try again.',
    });
  }
  return next();
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function cleanProfile(input = {}) {
  const fields = [
    'studentId',
    'registrationNumber',
    'department',
    'course',
    'semester',
    'section',
    'batch',
    'lmsUrl',
  ];
  const profile = {};
  for (const field of fields) {
    if (typeof input[field] === 'string') profile[field] = input[field].trim().slice(0, 120);
  }
  return profile;
}

router.post('/register', rateLimit, async (req, res) => {
  const { name = '', email = '', password = '' } = req.body || {};
  const normalizedEmail = String(email).trim().toLowerCase();

  if (!EMAIL_PATTERN.test(normalizedEmail)) {
    return res.status(400).json({ error: 'Enter a valid email address.' });
  }
  if (String(password).length < 8) {
    return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
  }

  const store = await req.app.locals.store();
  if (await store.findUserByEmail(normalizedEmail)) {
    return res.status(409).json({ error: 'An account with this email already exists. Please sign in.' });
  }

  const passwordHash = await bcrypt.hash(String(password), 10);
  const user = await store.createUser({
    name: String(name).trim().slice(0, 120),
    email: normalizedEmail,
    passwordHash,
    profile: cleanProfile(req.body?.profile),
    settings: {
      syncIntervalMinutes: config.defaultSyncIntervalMinutes,
      attendanceThreshold: config.defaultThreshold,
      autoSync: true,
      theme: 'dark',
    },
  });

  setSessionCookie(res, signSession(user));
  res.status(201).json({ user: sanitizeUser(user) });
});

router.post('/login', rateLimit, async (req, res) => {
  const { email = '', password = '' } = req.body || {};
  const normalizedEmail = String(email).trim().toLowerCase();
  const store = await req.app.locals.store();
  const user = await store.findUserByEmail(normalizedEmail);
  const valid = user ? await bcrypt.compare(String(password), user.passwordHash) : false;

  if (!user || !valid) {
    // Deliberately identical message so accounts cannot be enumerated.
    return res.status(401).json({ error: 'Email or password is incorrect.' });
  }

  setSessionCookie(res, signSession(user));
  res.json({ user: sanitizeUser(user) });
});

router.post('/logout', (req, res) => {
  clearSessionCookie(res);
  res.json({ ok: true });
});

router.get('/me', async (req, res) => {
  if (!req.user) return res.status(401).json({ error: 'Not signed in.', code: 'unauthenticated' });
  res.json({ user: sanitizeUser(req.user) });
});

router.patch('/profile', requireAuth, async (req, res) => {
  const store = await req.app.locals.store();
  const profile = { ...(req.user.profile || {}), ...cleanProfile(req.body?.profile || req.body) };
  const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 120) : req.user.name;
  const user = await store.updateUser(req.user.id, { profile, name });
  res.json({ user: sanitizeUser(user) });
});

/**
 * A device link token lets the browser extension push attendance without ever
 * touching the student's LMS password or session cookies. Only the SHA-256 hash
 * is stored, and the token is shown once at generation time.
 */
router.post('/link-token', requireAuth, async (req, res) => {
  const token = `gvp_${crypto.randomBytes(24).toString('hex')}`;
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const store = await req.app.locals.store();
  const user = await store.updateUser(req.user.id, { linkTokenHash: hash });
  res.json({ token, user: sanitizeUser(user) });
});

/**
 * Opens the shared demo workspace, which only ever contains generated sample
 * records flagged source='sample'. It exists so the dashboard can be explored
 * without an LMS account; it is disabled with DEMO_MODE=false.
 */
router.post('/demo', rateLimit, async (req, res) => {
  if (!demoEnabled) {
    return res.status(403).json({ error: 'The demo workspace is disabled on this deployment.' });
  }
  const store = await req.app.locals.store();
  let user = await store.findUserByEmail(DEMO_EMAIL);
  if (!user) {
    user = await store.createUser({
      name: 'Demo Student',
      email: DEMO_EMAIL,
      // Random password: nobody signs into the demo account with credentials.
      passwordHash: await bcrypt.hash(crypto.randomBytes(24).toString('hex'), 10),
      profile: { ...sampleProfile, lmsUrl: `${config.lmsOrigin}/student` },
      settings: {
        syncIntervalMinutes: config.defaultSyncIntervalMinutes,
        attendanceThreshold: config.defaultThreshold,
        autoSync: true,
        theme: 'dark',
      },
    });
  }

  const existing = await store.allAttendance(user.id);
  if (existing.length === 0) {
    const records = buildSampleRecords({ weeks: 14, semester: user.profile?.semester || '5' });
    await store.replaceSource(user.id, 'sample', records);
    user = await store.updateUser(user.id, {
      lastSyncAt: new Date().toISOString(),
      lastSyncStatus: 'success',
      lastSyncSource: 'sample',
      lastSyncMessage: 'Sample dataset loaded — demonstration data only, not LMS attendance.',
    });
    await store.addSyncLog({
      userId: user.id,
      status: 'success',
      source: 'sample',
      inserted: records.length,
      updated: 0,
      message: 'Sample dataset loaded for the demo workspace.',
    });
  }

  setSessionCookie(res, signSession(user));
  res.json({ user: sanitizeUser(user), demo: true });
});

router.delete('/link-token', requireAuth, async (req, res) => {
  const store = await req.app.locals.store();
  const user = await store.updateUser(req.user.id, { linkTokenHash: null });
  res.json({ ok: true, user: sanitizeUser(user) });
});

export default router;
