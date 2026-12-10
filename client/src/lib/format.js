export function pct(value, digits = 1) {
  const number = Number(value);
  if (!Number.isFinite(number)) return '0%';
  return `${number.toFixed(digits).replace(/\.0$/, '')}%`;
}

export function num(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number.toLocaleString('en-IN') : '0';
}

export function formatDateTime(iso) {
  if (!iso) return 'Never';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Unknown';
  return date.toLocaleString(undefined, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function relativeTime(iso) {
  if (!iso) return 'never';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'unknown';
  const diff = Date.now() - date.getTime();
  const minutes = Math.round(diff / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days} day${days === 1 ? '' : 's'} ago`;
  return formatDateTime(iso);
}

export function formatDate(date) {
  if (!date) return '—';
  const parsed = new Date(`${date}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return date;
  return parsed.toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
}

export function monthName(month) {
  if (!month || !/^\d{4}-\d{2}$/.test(month)) return month || '—';
  const [year, m] = month.split('-');
  const date = new Date(Number(year), Number(m) - 1, 1);
  return date.toLocaleDateString(undefined, { month: 'short', year: 'numeric' });
}

export const STATUS_META = {
  present: { label: 'Present', tone: 'good' },
  late: { label: 'Late', tone: 'warn' },
  absent: { label: 'Absent', tone: 'bad' },
  cancelled: { label: 'Cancelled', tone: 'muted' },
};

export const TONE_COLORS = {
  good: 'var(--good)',
  warn: 'var(--warn)',
  bad: 'var(--bad)',
  accent: 'var(--accent)',
  muted: 'var(--muted)',
};

export function statusTone(status) {
  return STATUS_META[status]?.tone || 'muted';
}

export function attendanceTone(percentage, threshold = 75) {
  if (percentage >= threshold + 10) return 'good';
  if (percentage >= threshold) return 'warn';
  return 'bad';
}

export function sourceLabel(source) {
  switch (source) {
    case 'lms-extension':
      return 'LMS extension';
    case 'manual':
      return 'Manual import';
    case 'sample':
      return 'Sample data';
    default:
      return source || 'Unknown';
  }
}

export function cn(...values) {
  return values.filter(Boolean).join(' ');
}
