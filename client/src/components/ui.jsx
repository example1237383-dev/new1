import { IconAlert, IconCheck, IconLoader, IconX } from './icons';
import { cn, pct } from '../lib/format';

export function Panel({ className = '', children, as: Tag = 'section' }) {
  return <Tag className={cn('panel', className)}>{children}</Tag>;
}

export function PanelHeader({ title, subtitle, action, icon }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b px-4 py-3.5 sm:px-5" style={{ borderColor: 'var(--panel-border)' }}>
      <div className="flex items-start gap-3">
        {icon ? (
          <span
            className="mt-0.5 grid h-8 w-8 place-items-center rounded-xl"
            style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
          >
            {icon}
          </span>
        ) : null}
        <div>
          <h2 className="text-[0.95rem] font-semibold leading-tight">{title}</h2>
          {subtitle ? <p className="muted mt-1 text-xs leading-relaxed">{subtitle}</p> : null}
        </div>
      </div>
      {action}
    </div>
  );
}

export function Badge({ children, tone = 'muted', className = '' }) {
  const map = {
    good: { bg: 'var(--good-soft)', color: 'var(--good)', border: 'transparent' },
    warn: { bg: 'var(--warn-soft)', color: 'var(--warn)', border: 'transparent' },
    bad: { bg: 'var(--bad-soft)', color: 'var(--bad)', border: 'transparent' },
    accent: { bg: 'var(--accent-soft)', color: 'var(--accent-text)', border: 'transparent' },
    muted: { bg: 'var(--panel-soft)', color: 'var(--muted)', border: 'var(--panel-border)' },
  };
  const style = map[tone] || map.muted;
  return (
    <span
      className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[0.68rem] font-semibold', className)}
      style={{ background: style.bg, color: style.color, border: `1px solid ${style.border}` }}
    >
      {children}
    </span>
  );
}

export function Spinner({ size = 16, className = '' }) {
  return <IconLoader size={size} className={cn('spin', className)} />;
}

export function Button({ children, variant = 'default', size, loading, className = '', ...rest }) {
  return (
    <button
      type="button"
      className={cn('btn', variant === 'primary' && 'btn-primary', variant === 'ghost' && 'btn-ghost', size === 'sm' && 'btn-sm', className)}
      {...rest}
    >
      {loading ? <Spinner size={15} /> : null}
      {children}
    </button>
  );
}

export function StatCard({ label, value, hint, icon, tone = 'accent', trend }) {
  const toneColor = {
    accent: 'var(--accent)',
    good: 'var(--good)',
    bad: 'var(--bad)',
    warn: 'var(--warn)',
  }[tone];
  return (
    <div className="panel panel-hover p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="muted text-[0.7rem] font-semibold uppercase tracking-[0.09em]">{label}</p>
          <p className="mt-2 text-[1.65rem] font-semibold leading-none tabular-nums sm:text-3xl">{value}</p>
        </div>
        <span
          className="grid h-10 w-10 shrink-0 place-items-center rounded-xl"
          style={{ background: 'var(--panel-soft)', color: toneColor, border: '1px solid var(--panel-border)' }}
        >
          {icon}
        </span>
      </div>
      {hint ? <p className="muted mt-2.5 text-xs leading-relaxed">{hint}</p> : null}
      {trend ? <div className="mt-3">{trend}</div> : null}
    </div>
  );
}

export function Progress({ value, tone = 'accent', height = 7 }) {
  const color = { accent: 'var(--accent)', good: 'var(--good)', warn: 'var(--warn)', bad: 'var(--bad)' }[tone];
  const safe = Math.max(0, Math.min(100, Number(value) || 0));
  return (
    <div className="progress" style={{ height }}>
      <span style={{ width: `${safe}%`, background: `linear-gradient(90deg, ${color}, color-mix(in srgb, ${color} 65%, white))` }} />
    </div>
  );
}

export function Ring({ percentage = 0, threshold = 75, size = 132 }) {
  const safe = Math.max(0, Math.min(100, Number(percentage) || 0));
  const stroke = 11;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (safe / 100) * circumference;
  const tone = safe >= threshold + 10 ? 'var(--good)' : safe >= threshold ? 'var(--warn)' : 'var(--bad)';
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={radius} stroke="var(--panel-border)" strokeWidth={stroke} fill="none" />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={radius}
          stroke={tone}
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={offset}
          style={{ transition: 'stroke-dashoffset 0.8s ease' }}
        />
      </svg>
      <div className="absolute text-center">
        <p className="text-2xl font-semibold tabular-nums">{pct(safe)}</p>
        <p className="muted text-[0.65rem] font-semibold uppercase tracking-wider">overall</p>
      </div>
    </div>
  );
}

export function EmptyState({ title, message, action, icon }) {
  return (
    <div className="flex flex-col items-center justify-center gap-3 px-6 py-12 text-center">
      <span
        className="grid h-12 w-12 place-items-center rounded-2xl"
        style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}
      >
        {icon || <IconAlert size={22} />}
      </span>
      <h3 className="text-sm font-semibold">{title}</h3>
      {message ? <p className="muted max-w-md text-xs leading-relaxed">{message}</p> : null}
      {action}
    </div>
  );
}

export function Notice({ tone = 'warn', title, children, icon, action }) {
  const map = {
    warn: { bg: 'var(--warn-soft)', color: 'var(--warn)' },
    bad: { bg: 'var(--bad-soft)', color: 'var(--bad)' },
    good: { bg: 'var(--good-soft)', color: 'var(--good)' },
    info: { bg: 'var(--accent-soft)', color: 'var(--accent-text)' },
  };
  const style = map[tone] || map.info;
  return (
    <div
      className="flex flex-wrap items-start gap-3 rounded-2xl border px-4 py-3"
      style={{ background: style.bg, borderColor: 'color-mix(in srgb, ' + style.color + ' 26%, transparent)' }}
      role={tone === 'bad' ? 'alert' : 'status'}
    >
      <span style={{ color: style.color }} className="mt-0.5">
        {icon || <IconAlert size={17} />}
      </span>
      <div className="min-w-[12rem] flex-1">
        {title ? <p className="text-xs font-semibold" style={{ color: style.color }}>{title}</p> : null}
        <div className="mt-0.5 text-xs leading-relaxed" style={{ color: 'var(--text)' }}>{children}</div>
      </div>
      {action}
    </div>
  );
}

export function Skeleton({ className = '', height = 16 }) {
  return <div className={cn('skeleton', className)} style={{ height }} />;
}

export function SectionTitle({ title, subtitle, action }) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
      <div>
        <h2 className="text-base font-semibold tracking-tight">{title}</h2>
        {subtitle ? <p className="muted mt-0.5 text-xs">{subtitle}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function Toasts({ toasts, onDismiss }) {
  return (
    <div className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
      {toasts.map((toast) => {
        const tone =
          toast.type === 'error'
            ? { bg: 'var(--bad-soft)', color: 'var(--bad)' }
            : toast.type === 'success'
              ? { bg: 'var(--good-soft)', color: 'var(--good)' }
              : { bg: 'var(--accent-soft)', color: 'var(--accent-text)' };
        return (
          <div
            key={toast.id}
            className="pointer-events-auto fade-in flex items-start gap-3 rounded-xl border px-3.5 py-3 shadow-lg backdrop-blur"
            style={{ background: 'var(--panel)', borderColor: 'var(--panel-border)' }}
            role="status"
          >
            <span className="mt-0.5" style={{ color: tone.color }}>
              {toast.type === 'success' ? <IconCheck size={16} /> : <IconAlert size={16} />}
            </span>
            <div className="flex-1">
              <p className="text-xs font-semibold">{toast.message}</p>
              {toast.detail ? <p className="muted mt-1 text-[0.7rem] leading-relaxed">{toast.detail}</p> : null}
            </div>
            <button type="button" onClick={() => onDismiss(toast.id)} className="muted hover:opacity-70" aria-label="Dismiss">
              <IconX size={14} />
            </button>
          </div>
        );
      })}
    </div>
  );
}

export function Field({ label, hint, children, htmlFor }) {
  return (
    <label htmlFor={htmlFor} className="block">
      <span className="mb-1.5 block text-xs font-semibold">{label}</span>
      {children}
      {hint ? <span className="muted mt-1 block text-[0.7rem] leading-relaxed">{hint}</span> : null}
    </label>
  );
}

export function Pagination({ pagination, onPage }) {
  if (!pagination || pagination.pages <= 1) {
    return pagination ? (
      <p className="muted px-1 py-2 text-[0.7rem]">
        {pagination.total} record{pagination.total === 1 ? '' : 's'}
      </p>
    ) : null;
  }
  const { page, pages, total, limit } = pagination;
  const start = (page - 1) * limit + 1;
  const end = Math.min(total, page * limit);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 px-1 py-2">
      <p className="muted text-[0.7rem]">
        Showing {start}–{end} of {total}
      </p>
      <div className="flex items-center gap-1.5">
        <Button size="sm" onClick={() => onPage(page - 1)} disabled={page <= 1}>
          Previous
        </Button>
        <span className="muted px-1 text-[0.7rem] font-semibold">
          {page} / {pages}
        </span>
        <Button size="sm" onClick={() => onPage(page + 1)} disabled={page >= pages}>
          Next
        </Button>
      </div>
    </div>
  );
}
