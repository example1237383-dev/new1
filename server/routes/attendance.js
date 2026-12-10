import crypto from 'node:crypto';
import express from 'express';
import { config } from '../config.js';
import { requireAuth, sanitizeUser } from '../middleware/auth.js';
import { applyImport, loadSummary, syncInfo } from '../services/attendance-service.js';
import { buildSuggestions, filterRecords, paginate, profileMatches, sortRecords, totalsFor } from '../services/query.js';
import { buildSampleRecords, sampleProfile } from '../services/sample.js';

const router = express.Router();

router.get('/summary', requireAuth, async (req, res) => {
  const store = await req.app.locals.store();
  const { summary, records } = await loadSummary(store, req.user);
  const logs = await store.listSyncLogs(req.user.id, 5);
  res.json({
    summary,
    sync: syncInfo(req.user),
    user: sanitizeUser(req.user),
    logs,
    recordCount: records.length,
    emptyMessage:
      records.length === 0
        ? 'No attendance records yet. Sync from your LMS with the browser extension, or import an export file.'
        : null,
  });
});

router.post('/refresh', requireAuth, async (req, res) => {
  const store = await req.app.locals.store();
  const { summary, records } = await loadSummary(store, req.user);
  res.json({
    summary,
    sync: syncInfo(req.user),
    recordCount: records.length,
    // The server cannot log into the LMS on its own: live pulls happen from the
    // student's authenticated browser via the extension.
    hint: 'Live LMS sync runs from your browser extension while the LMS is open. If the extension is not installed, use manual import.',
    lmsUrl: `${config.lmsOrigin}/student`,
  });
});

router.get('/records', requireAuth, async (req, res) => {
  const store = await req.app.locals.store();
  const records = await store.allAttendance(req.user.id);
  const filters = {
    q: req.query.q || '',
    subject: req.query.subject || '',
    status: req.query.status || '',
    semester: req.query.semester || '',
    month: req.query.month || '',
    from: req.query.from || '',
    to: req.query.to || '',
    source: req.query.source || '',
    kind: req.query.kind || '',
  };
  const filtered = sortRecords(filterRecords(records, filters));
  const { items, pagination } = paginate(filtered, req.query.page, req.query.limit || 12);
  res.json({
    items,
    pagination,
    filters,
    totals: totalsFor(filtered),
    profileMatches: profileMatches(req.user.profile, filters.q),
  });
});

router.get('/suggestions', requireAuth, async (req, res) => {
  const store = await req.app.locals.store();
  const records = await store.allAttendance(req.user.id);
  res.json({
    suggestions: buildSuggestions({
      records,
      profile: { ...(req.user.profile || {}), name: req.user.name, email: req.user.email },
      query: req.query.q || '',
    }),
  });
});

router.get('/facets', requireAuth, async (req, res) => {
  const store = await req.app.locals.store();
  const records = await store.allAttendance(req.user.id);
  const subjects = new Map();
  const semesters = new Set();
  const sources = new Set();
  for (const record of records) {
    if (record.subjectCode) {
      subjects.set(String(record.subjectCode).toUpperCase(), record.subjectName || record.subjectCode);
    }
    if (record.semester) semesters.add(record.semester);
    if (record.source) sources.add(record.source);
  }
  res.json({
    subjects: [...subjects.entries()].map(([code, name]) => ({ code, name })).sort((a, b) => a.name.localeCompare(b.name)),
    semesters: [...semesters].sort(),
    sources: [...sources].sort(),
    statuses: ['present', 'absent', 'late', 'cancelled'],
  });
});

router.post('/import', requireAuth, async (req, res) => {
  const store = await req.app.locals.store();
  const body = req.body || {};
  const payload = body.payload ?? body.data ?? body.records ?? null;
  if (payload === null || payload === undefined || payload === '') {
    return res.status(400).json({ error: 'Paste or upload attendance JSON/CSV to import.' });
  }
  const result = await applyImport({
    store,
    user: req.user,
    payload,
    source: body.source === 'lms-extension' ? 'lms-extension' : 'manual',
    semesterFallback: body.semester || '',
  });
  if (!result.ok) return res.status(422).json(result);
  const { summary } = await loadSummary(store, result.user || req.user);
  res.json({ ...result, summary, sync: syncInfo(result.user || req.user) });
});

/**
 * Extension endpoint. Authenticated by the per-user link token (hashed at rest),
 * never by LMS credentials or cookies. CORS is open for this API so the content
 * script can post from the LMS origin; the token is what authorises the write.
 */
router.post('/sync/extension', async (req, res) => {
  const token = req.get('x-link-token') || req.body?.token || '';
  if (!token) {
    return res.status(401).json({ error: 'Missing extension link token. Generate one in Settings → Browser extension.' });
  }
  const hash = crypto.createHash('sha256').update(String(token)).digest('hex');
  const store = await req.app.locals.store();
  const user = await store.findUserByLinkTokenHash(hash);
  if (!user) {
    return res.status(401).json({ error: 'This link token is not valid. Generate a new token in Settings → Browser extension.' });
  }

  const payload = req.body?.payload ?? req.body?.data ?? null;
  if (!payload) {
    return res.status(400).json({ error: 'The extension sent no attendance payload.' });
  }

  const result = await applyImport({
    store,
    user,
    payload,
    source: 'lms-extension',
    semesterFallback: user.profile?.semester || '',
  });

  if (!result.ok) return res.status(422).json(result);
  const { summary } = await loadSummary(store, result.user || user);
  res.json({
    ...result,
    summary,
    sync: syncInfo(result.user || user),
    user: sanitizeUser(result.user || user),
  });
});

router.post('/sample', requireAuth, async (req, res) => {
  const store = await req.app.locals.store();
  const records = buildSampleRecords({
    weeks: Number(req.body?.weeks) || 14,
    semester: req.body?.semester || req.user.profile?.semester || '5',
  });
  const result = await store.replaceSource(req.user.id, 'sample', records);
  const stamp = new Date().toISOString();
  const profile = { ...(req.user.profile || {}) };
  for (const [key, value] of Object.entries(sampleProfile)) {
    if (!profile[key]) profile[key] = value;
  }
  const updated = await store.updateUser(req.user.id, {
    profile,
    lastSyncAt: stamp,
    lastSyncStatus: 'success',
    lastSyncSource: 'sample',
    lastSyncMessage: 'Sample dataset loaded — demonstration data only, not LMS attendance.',
  });
  await store.addSyncLog({
    userId: req.user.id,
    status: 'success',
    source: 'sample',
    inserted: result.inserted,
    updated: result.updated,
    message: 'Sample dataset loaded (demonstration data only).',
  });
  const { summary } = await loadSummary(store, updated);
  res.json({
    ok: true,
    source: 'sample',
    inserted: result.inserted,
    updated: result.updated,
    summary,
    sync: syncInfo(updated),
    user: sanitizeUser(updated),
    warning: 'Sample data is demonstration data. It is labelled in the dashboard and is never presented as your LMS attendance.',
  });
});

router.delete('/data', requireAuth, async (req, res) => {
  const store = await req.app.locals.store();
  const source = req.query.source ? String(req.query.source) : null;
  const deleted = await store.deleteAttendance(req.user.id, { source });
  const { summary } = await loadSummary(store, req.user);
  res.json({ ok: true, deleted, source: source || 'all', summary });
});

router.get('/sync-logs', requireAuth, async (req, res) => {
  const store = await req.app.locals.store();
  res.json({ logs: await store.listSyncLogs(req.user.id, Number(req.query.limit) || 20) });
});

export default router;
