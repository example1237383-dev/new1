import express from 'express';
import { requireAuth } from '../middleware/auth.js';
import { loadSummary } from '../services/attendance-service.js';
import { buildInsights, buildMonthlyReport, simulateScenario } from '../services/analytics.js';
import { buildSuggestions, filterRecords, paginate, profileMatches, sortRecords, totalsFor } from '../services/query.js';
import { describeIntentResults, parseNaturalQuery } from '../services/nlsearch.js';

const router = express.Router();

router.get('/insights', requireAuth, async (req, res) => {
  const store = await req.app.locals.store();
  const { summary, records } = await loadSummary(store, req.user);
  res.json({ insights: buildInsights({ summary, records }), summary });
});

router.post('/scenario', requireAuth, async (req, res) => {
  const store = await req.app.locals.store();
  const { summary } = await loadSummary(store, req.user);
  const scenario = simulateScenario({
    summary,
    targetPercent: req.body?.targetPercent,
    upcomingClasses: req.body?.upcomingClasses,
    assumeAttend: req.body?.assumeAttend !== false,
  });
  res.json({ scenario, summary });
});

router.get('/report', requireAuth, async (req, res) => {
  const store = await req.app.locals.store();
  const { summary } = await loadSummary(store, req.user);
  res.json({ report: buildMonthlyReport(summary, req.query.month) });
});

router.post('/search', requireAuth, async (req, res) => {
  const query = String(req.body?.query ?? req.query.q ?? '');
  const store = await req.app.locals.store();
  const { records, summary } = await loadSummary(store, req.user);
  const parsed = parseNaturalQuery(query, summary.subjects);

  let results = sortRecords(filterRecords(records, parsed.filters));

  if (parsed.filters.threshold) {
    const { direction, value } = parsed.filters.threshold;
    const matching = new Set(
      summary.subjects
        .filter((subject) => (direction === 'below' ? subject.percentage < value : subject.percentage > value))
        .map((subject) => subject.code),
    );
    results = results.filter((record) => matching.has(String(record.subjectCode).toUpperCase()));
  }

  if (parsed.keyword) {
    results = sortRecords(filterRecords(records, { q: parsed.keyword }));
  }

  const { items, pagination } = paginate(results, req.body?.page || req.query.page, req.body?.limit || 12);

  res.json({
    query,
    interpretation: parsed.interpretation,
    intents: parsed.intents,
    filters: parsed.filters,
    notes: describeIntentResults(parsed, summary),
    items,
    pagination,
    totals: totalsFor(results),
    profileMatches: profileMatches({ ...(req.user.profile || {}), name: req.user.name }, query),
    suggestions: buildSuggestions({ records, profile: { ...(req.user.profile || {}) }, query }),
    disclaimer: 'Results are computed from your synchronized attendance records.',
  });
});

export default router;
