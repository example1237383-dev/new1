/**
 * A single attendance record can be either
 *  - a session:  one class held on one date for one subject  (kind = 'session')
 *  - an aggregate: LMS only exposes subject totals              (kind = 'aggregate')
 *
 * The dedupe key is what guarantees "update existing records instead of
 * duplicating them" across repeated syncs.
 */
export function dedupeKey(record) {
  const kind = record.kind === 'aggregate' ? 'aggregate' : 'session';
  const code = String(record.subjectCode || record.subjectName || 'unknown')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, ' ');
  if (kind === 'aggregate') {
    return `${kind}|${code}|${String(record.semester || '').trim().toUpperCase()}`;
  }
  return `${kind}|${code}|${String(record.date || '').trim()}`;
}

export const SESSION_STATUSES = ['present', 'absent', 'late', 'cancelled'];
