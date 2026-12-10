import { useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useApp } from '../state/AppState';
import SearchBar from './SearchBar';
import { Badge, Button, Notice, Spinner } from './ui';
import {
  IconBook,
  IconCalendar,
  IconCap,
  IconDashboard,
  IconHistory,
  IconLogout,
  IconMenu,
  IconMoon,
  IconSearch,
  IconSettings,
  IconSparkles,
  IconSun,
  IconSync,
  IconX,
} from './icons';
import { formatDateTime, relativeTime, sourceLabel } from '../lib/format';

const NAV = [
  { to: '/', label: 'Dashboard', icon: IconDashboard, end: true, title: 'Dashboard' },
  { to: '/subjects', label: 'Subjects', icon: IconBook, title: 'Subject-wise attendance' },
  { to: '/history', label: 'History', icon: IconHistory, title: 'Attendance history' },
  { to: '/search', label: 'Search', icon: IconSearch, title: 'Smart search' },
  { to: '/ai', label: 'AI Insights', icon: IconSparkles, title: 'AI attendance insights' },
  { to: '/sync', label: 'LMS Sync', icon: IconSync, title: 'LMS synchronization' },
  { to: '/settings', label: 'Settings', icon: IconSettings, title: 'Settings' },
];

function Brand() {
  return (
    <div className="flex items-center gap-2.5">
      <span
        className="grid h-9 w-9 place-items-center rounded-xl text-white"
        style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))' }}
      >
        <IconCap size={19} />
      </span>
      <div className="leading-tight">
        <p className="text-sm font-semibold tracking-tight">GVP IHLR</p>
        <p className="muted text-[0.65rem] font-semibold uppercase tracking-[0.14em]">Attendance AI</p>
      </div>
    </div>
  );
}

function SyncPill({ onClick, syncing }) {
  const { syncInfo } = useApp();
  const status = syncInfo?.lastSyncStatus;
  const tone = status === 'success' ? 'good' : status === 'error' ? 'bad' : 'muted';
  return (
    <button
      type="button"
      onClick={onClick}
      className="panel hidden items-center gap-2 px-2.5 py-1.5 text-left transition hover:opacity-90 sm:flex"
      title={syncInfo?.lastSyncAt ? `Last synchronized ${formatDateTime(syncInfo.lastSyncAt)}` : 'Never synchronized'}
      aria-label="Synchronize attendance now"
    >
      {syncing ? <Spinner size={14} /> : <IconSync size={14} className="muted" />}
      <span className="leading-tight">
        <span className="muted block text-[0.6rem] font-semibold uppercase tracking-wider">Last sync</span>
        <span className="block text-[0.72rem] font-semibold">{relativeTime(syncInfo?.lastSyncAt)}</span>
      </span>
      <Badge tone={tone}>{syncing ? 'syncing' : status === 'success' ? 'ok' : status === 'error' ? 'error' : 'idle'}</Badge>
    </button>
  );
}

export default function Layout() {
  const { user, logout, syncNow, syncing, theme, setTheme, summary, syncInfo } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [globalQuery, setGlobalQuery] = useState('');
  const location = useLocation();
  const navigate = useNavigate();

  const current = NAV.find((item) => (item.end ? location.pathname === item.to : location.pathname.startsWith(item.to)));

  useEffect(() => {
    setMobileOpen(false);
  }, [location.pathname]);

  const runSync = async () => {
    try {
      await syncNow();
    } catch {
      /* toast already raised */
    }
  };

  const sidebar = (
    <div className="flex h-full flex-col gap-5 p-4">
      <div className="flex items-center justify-between">
        <Brand />
        <button
          type="button"
          className="btn btn-ghost btn-sm lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation"
        >
          <IconX size={16} />
        </button>
      </div>

      <nav className="flex flex-1 flex-col gap-1" aria-label="Main navigation">
        {NAV.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            end={item.end}
            className={({ isActive }) => `nav-link ${isActive ? 'nav-link-active' : ''}`}
          >
            <item.icon size={17} />
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>

      <div className="space-y-2.5">
        {summary?.hasSampleData ? (
          <Notice tone="warn" title="Sample data shown">
            These figures are demonstration data, not your LMS attendance.
          </Notice>
        ) : null}
        <div className="panel p-3">
          <p className="muted text-[0.6rem] font-semibold uppercase tracking-wider">Signed in</p>
          <p className="mt-1 truncate text-xs font-semibold">{user?.name || user?.email}</p>
          <p className="muted truncate text-[0.68rem]">{user?.profile?.registrationNumber || user?.profile?.studentId || 'No registration number'}</p>
          <div className="mt-2.5 flex items-center justify-between gap-2">
            <Badge tone={syncInfo?.lastSyncStatus === 'success' ? 'good' : 'muted'}>
              {sourceLabel(syncInfo?.lastSyncSource)}
            </Badge>
            <Button size="sm" variant="ghost" onClick={logout}>
              <IconLogout size={14} /> Sign out
            </Button>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-dvh lg:grid lg:grid-cols-[16rem_1fr]">
      <aside
        className="sticky top-0 hidden h-dvh border-r lg:block"
        style={{ borderColor: 'var(--panel-border)', background: 'var(--panel)' }}
      >
        {sidebar}
      </aside>

      {mobileOpen ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div className="absolute inset-0 bg-black/50" onClick={() => setMobileOpen(false)} aria-hidden="true" />
          <aside
            className="fade-in absolute left-0 top-0 h-full w-[17rem] border-r"
            style={{ borderColor: 'var(--panel-border)', background: 'var(--panel)' }}
          >
            {sidebar}
          </aside>
        </div>
      ) : null}

      <div className="flex min-w-0 flex-col">
        <header
          className="sticky top-0 z-30 flex items-center gap-2.5 border-b px-3 py-2.5 backdrop-blur sm:px-5"
          style={{ borderColor: 'var(--panel-border)', background: 'color-mix(in srgb, var(--panel) 88%, transparent)' }}
        >
          <button
            type="button"
            className="btn btn-ghost btn-sm lg:hidden"
            onClick={() => setMobileOpen(true)}
            aria-label="Open navigation"
          >
            <IconMenu size={18} />
          </button>

          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-semibold leading-tight">{current?.title || 'Dashboard'}</p>
            <p className="muted hidden text-[0.68rem] sm:block">
              {summary?.counts?.records
                ? `${summary.counts.subjects} subjects · ${summary.counts.records} records · updated ${relativeTime(syncInfo?.lastSyncAt)}`
                : 'No synchronized attendance yet'}
            </p>
          </div>

          <div className="hidden w-64 xl:block">
            <SearchBar
              value={globalQuery}
              onChange={setGlobalQuery}
              onSubmit={(value) => navigate(`/search?q=${encodeURIComponent(value || '')}`)}
              placeholder="Search attendance…"
            />
          </div>

          <div className="hidden md:block">
            <SyncPill onClick={runSync} syncing={syncing} />
          </div>

          <Button variant="primary" size="sm" onClick={runSync} loading={syncing} className="whitespace-nowrap">
            <IconSync size={15} /> Sync now
          </Button>

          <button
            type="button"
            className="btn btn-ghost btn-sm"
            onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}
            aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          >
            {theme === 'dark' ? <IconSun size={17} /> : <IconMoon size={17} />}
          </button>
        </header>

        <main className="mx-auto w-full max-w-[86rem] flex-1 px-3 py-4 sm:px-5 sm:py-6">
          <div className="mb-3 xl:hidden">
            <SearchBar
              value={globalQuery}
              onChange={setGlobalQuery}
              onSubmit={(value) => navigate(`/search?q=${encodeURIComponent(value || '')}`)}
              placeholder="Search subjects, dates, months…"
            />
          </div>
          <Outlet />
        </main>

        <footer className="muted border-t px-4 py-3 text-[0.68rem]" style={{ borderColor: 'var(--panel-border)' }}>
          <div className="mx-auto flex max-w-[86rem] flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5">
              <IconCalendar size={13} />
              {summary?.threshold ? `${summary.threshold}% attendance rule` : 'Attendance rule from Settings'}
            </span>
            <span>
              Data source: {summary?.dataSources?.length ? summary.dataSources.map(sourceLabel).join(', ') : 'none yet'} · Last sync{' '}
              {formatDateTime(syncInfo?.lastSyncAt)}
            </span>
          </div>
        </footer>
      </div>
    </div>
  );
}
