import { dedupeKey } from '../store/keys.js';

/** Shared filtering/pagination helpers used by search, history and NL search. */

function includesText(haystack, needle) {
  return String(haystack || '').toLowerCase().includes(needle);
}

export function recordTotal(record) {
  return record.kind === 'aggregate' ? Number(record.totalClasses) || 0 : 1;
}

export function recordAttended(record) {
  if (record.kind === 'aggregate') return Number(record.attendedClasses) || 0;
  return record.status === 'present' || record.status === 'late' ? 1 : 0;
}

export function matchesFilters(record, filters = {}) {
  const {
    q = '',
    subject = '',
    status = '',
    semester = '',
    month = '',
    from = '',
    to = '',
    source = '',
    kind = '',
  } = filters;

  if (subject && String(record.subjectCode || '').toUpperCase() !== String(subject).toUpperCase()) return false;
  if (status && String(record.status || '') !== String(status)) return false;
  if (semester && String(record.semester || '') !== String(semester)) return false;
  if (source && String(record.source || '') !== String(source)) return false;
  if (kind && String(record.kind || '') !== String(kind)) return false;
  if (month) {
    if (!record.date || String(record.date).slice(0, 7) !== month) return false;
  }
  if (from && (!record.date || String(record.date) < from)) return false;
  if (to && (!record.date || String(record.date) > to)) return false;

  if (q) {
    const needle = String(q).trim().toLowerCase();
    if (needle) {
      const haystack = [
        record.subjectName,
        record.subjectCode,
        record.semester,
        record.date,
        record.status,
        record.faculty,
        record.source,
        record.kind === 'aggregate' ? 'subject summary totals' : 'class session',
      ];
      if (!haystack.some((value) => includesText(value, needle))) return false;
    }
  }
  return true;
}

export function filterRecords(records, filters = {}) {
  return records.filter((record) => matchesFilters(record, filters));
}

export function sortRecords(records) {
  return [...records].sort((a, b) => {
    if (a.date && b.date && a.date !== b.date) return String(b.date).localeCompare(String(a.date));
    if (a.date && !b.date) return -1;
    if (!a.date && b.date) return 1;
    return String(a.subjectName || '').localeCompare(String(b.subjectName || ''));
  });
}

export function totalsFor(records) {
  let totalClasses = 0;
  let attendedClasses = 0;
  for (const record of records) {
    totalClasses += recordTotal(record);
    attendedClasses += recordAttended(record);
  }
  return {
    totalClasses,
    attendedClasses,
    missedClasses: Math.max(0, totalClasses - attendedClasses),
    percentage: totalClasses ? Math.round((attendedClasses / totalClasses) * 1000) / 10 : 0,
  };
}

export function paginate(items, page = 1, limit = 10) {
  const safeLimit = Math.min(100, Math.max(1, Number(limit) || 10));
  const total = items.length;
  const pages = Math.max(1, Math.ceil(total / safeLimit));
  const safePage = Math.min(pages, Math.max(1, Number(page) || 1));
  const start = (safePage - 1) * safeLimit;
  return {
    items: items.slice(start, start + safeLimit),
    pagination: { total, page: safePage, pages, limit: safeLimit },
  };
}

export function profileMatches(profile = {}, query = '') {
  const needle = String(query || '').trim().toLowerCase();
  if (!needle || !profile) return [];
  const labels = {
    name: 'Name',
    studentId: 'Student ID',
    registrationNumber: 'Registration number',
    department: 'Department',
    course: 'Course',
    semester: 'Semester',
    section: 'Section',
    batch: 'Batch',
    email: 'Email',
  };
  return Object.entries(profile)
    .filter(([key, value]) => labels[key] && value && String(value).toLowerCase().includes(needle))
    .map(([key, value]) => ({ field: labels[key], value: String(value) }));
}

export function buildSuggestions({ records, profile, query, limit = 8 }) {
  const needle = String(query || '').trim().toLowerCase();
  const seen = new Set();
  const suggestions = [];

  const push = (item) => {
    const key = `${item.type}:${item.value}`.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    suggestions.push(item);
  };

  const subjectMap = new Map();
  const months = new Set();
  const dates = new Set();
  for (const record of records) {
    const code = String(record.subjectCode || '').toUpperCase();
    if (code && !subjectMap.has(code)) {
      subjectMap.set(code, { type: 'subject', label: record.subjectName || code, value: code, hint: code });
    }
    if (record.date) {
      months.add(String(record.date).slice(0, 7));
      dates.add(String(record.date));
    }
  }

  for (const [code, subject] of subjectMap) {
    if (!needle || code.toLowerCase().includes(needle) || String(subject.label).toLowerCase().includes(needle)) {
      push(subject);
    }
  }
  for (const month of [...months].sort().reverse()) {
    if (!needle || month.includes(needle)) push({ type: 'month', label: month, value: month, hint: 'month' });
  }
  for (const date of [...dates].sort().reverse()) {
    if (needle && date.includes(needle)) push({ type: 'date', label: date, value: date, hint: 'date' });
  }
  for (const status of ['present', 'absent', 'late', 'cancelled']) {
    if (needle && status.startsWith(needle)) push({ type: 'status', label: status, value: status, hint: 'status' });
  }
  for (const match of profileMatches(profile, needle)) {
    push({ type: 'profile', label: `${match.field}: ${match.value}`, value: match.value, hint: 'profile' });
  }

  return suggestions.slice(0, limit);
}

export { dedupeKey };
