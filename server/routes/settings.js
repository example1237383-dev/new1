import express from 'express';
import { config } from '../config.js';
import { requireAuth, sanitizeUser } from '../middleware/auth.js';

const router = express.Router();

router.get('/', requireAuth, (req, res) => {
  res.json({ user: sanitizeUser(req.user) });
});

router.patch('/', requireAuth, async (req, res) => {
  const store = await req.app.locals.store();
  const body = req.body || {};
  const settings = {
    syncIntervalMinutes:
      body.syncIntervalMinutes !== undefined
        ? Math.max(0, Math.min(1440, Number(body.syncIntervalMinutes) || 0))
        : req.user.settings?.syncIntervalMinutes ?? config.defaultSyncIntervalMinutes,
    attendanceThreshold:
      body.attendanceThreshold !== undefined
        ? Math.max(1, Math.min(100, Number(body.attendanceThreshold) || config.defaultThreshold))
        : req.user.settings?.attendanceThreshold ?? config.defaultThreshold,
    autoSync: body.autoSync !== undefined ? Boolean(body.autoSync) : req.user.settings?.autoSync ?? true,
    theme: ['light', 'dark'].includes(body.theme) ? body.theme : req.user.settings?.theme || 'dark',
  };
  const user = await store.updateUser(req.user.id, { settings });
  res.json({ user: sanitizeUser(user), settings });
});

export default router;
