import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../lib/api';

const AppContext = createContext(null);

export function useApp() {
  const value = useContext(AppContext);
  if (!value) throw new Error('useApp must be used inside AppProvider');
  return value;
}

function applyTheme(theme) {
  const root = document.documentElement;
  root.classList.toggle('dark', theme === 'dark');
  root.style.colorScheme = theme;
  try {
    localStorage.setItem('gvp-theme', theme);
  } catch {
    /* storage may be blocked; the class on <html> still applies */
  }
}

export function AppProvider({ children }) {
  const [user, setUser] = useState(null);
  const [booting, setBooting] = useState(true);
  const [summary, setSummary] = useState(null);
  const [syncInfo, setSyncInfo] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [summaryError, setSummaryError] = useState('');
  const [theme, setThemeState] = useState(() => {
    try {
      return localStorage.getItem('gvp-theme') || 'dark';
    } catch {
      return 'dark';
    }
  });
  const [toasts, setToasts] = useState([]);
  const toastId = useRef(0);
  const pollRef = useRef(null);

  const toast = useCallback((message, type = 'info', detail = '') => {
    const id = (toastId.current += 1);
    setToasts((current) => [...current, { id, message, type, detail }]);
    setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
    }, type === 'error' ? 8000 : 5000);
  }, []);

  const dismissToast = useCallback((id) => {
    setToasts((current) => current.filter((item) => item.id !== id));
  }, []);

  const setTheme = useCallback(
    (next) => {
      setThemeState(next);
      applyTheme(next);
      if (user) api.settings.update({ theme: next }).catch(() => {});
    },
    [user],
  );

  useEffect(() => {
    applyTheme(theme);
  }, [theme]);

  const loadSummary = useCallback(
    async ({ quiet = false } = {}) => {
      if (!quiet) setLoadingSummary(true);
      try {
        const data = await api.attendance.summary();
        setSummary(data.summary);
        setSyncInfo(data.sync);
        if (data.user) setUser(data.user);
        setSummaryError('');
        return data;
      } catch (error) {
        setSummaryError(error.message);
        if (!quiet) toast(error.message, 'error');
        return null;
      } finally {
        if (!quiet) setLoadingSummary(false);
      }
    },
    [toast],
  );

  const loadMe = useCallback(async () => {
    try {
      const data = await api.auth.me();
      setUser(data.user);
      setThemeState(data.user.settings?.theme || theme);
      applyTheme(data.user.settings?.theme || theme);
      return data.user;
    } catch {
      setUser(null);
      return null;
    } finally {
      setBooting(false);
    }
  }, [theme]);

  useEffect(() => {
    loadMe();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Automatic synchronization after login: pull the stored snapshot, then ask
  // the server to refresh it (the extension keeps pushing new LMS data).
  useEffect(() => {
    if (!user) {
      setSummary(null);
      setSyncInfo(null);
      return;
    }
    let cancelled = false;
    (async () => {
      const data = await loadSummary({ quiet: true });
      if (!cancelled && data) {
        if (data.summary?.counts?.records === 0) {
          toast('No attendance data yet — connect the LMS extension or import a file.', 'info');
        }
      }
    })();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Periodic updates, configurable in Settings.
  useEffect(() => {
    if (pollRef.current) clearInterval(pollRef.current);
    if (!user) return;
    const minutes = Number(syncInfo?.syncIntervalMinutes ?? user.settings?.syncIntervalMinutes ?? 0);
    const autoSync = syncInfo?.autoSync ?? user.settings?.autoSync ?? true;
    if (!autoSync || minutes <= 0) return;
    pollRef.current = setInterval(
      () => {
        loadSummary({ quiet: true });
      },
      Math.max(1, minutes) * 60 * 1000,
    );
    return () => {
      if (pollRef.current) clearInterval(pollRef.current);
    };
  }, [user, syncInfo?.syncIntervalMinutes, syncInfo?.autoSync, loadSummary]);

  // Refresh attendance when the student returns to the dashboard tab.
  useEffect(() => {
    if (!user) return;
    const onVisible = () => {
      if (document.visibilityState === 'visible') loadSummary({ quiet: true });
    };
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, [user, loadSummary]);

  const login = useCallback(async (email, password) => {
    const data = await api.auth.login(email, password);
    setUser(data.user);
    setThemeState(data.user.settings?.theme || 'dark');
    applyTheme(data.user.settings?.theme || 'dark');
    return data.user;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await api.auth.register(payload);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.auth.logout();
    } catch {
      /* ignore network failure on logout */
    }
    setUser(null);
    setSummary(null);
    setSyncInfo(null);
  }, []);

  const syncNow = useCallback(async () => {
    setSyncing(true);
    try {
      const data = await api.attendance.refresh();
      setSummary(data.summary);
      setSyncInfo(data.sync);
      const hasRecords = data.summary?.counts?.records > 0;
      if (!hasRecords) {
        toast(
          'No attendance has been synchronized yet.',
          'info',
          'Open the LMS with the browser extension installed, or import an export file from LMS Sync.',
        );
      } else {
        toast('Dashboard refreshed from your synchronized records.', 'success');
      }
      return data;
    } catch (error) {
      toast(error.message, 'error', 'Check that the server is running and retry.');
      throw error;
    } finally {
      setSyncing(false);
    }
  }, [toast]);

  const applySyncPayload = useCallback((data) => {
    if (data?.summary) setSummary(data.summary);
    if (data?.sync) setSyncInfo(data.sync);
    if (data?.user) setUser(data.user);
  }, []);

  const updateUser = useCallback((next) => {
    if (next) setUser(next);
  }, []);

  const value = useMemo(
    () => ({
      user,
      booting,
      summary,
      syncInfo,
      loadingSummary,
      syncing,
      summaryError,
      theme,
      toasts,
      setTheme,
      toast,
      dismissToast,
      loadSummary,
      login,
      register,
      logout,
      syncNow,
      applySyncPayload,
      updateUser,
      setSummary,
      setSyncInfo,
    }),
    [
      user,
      booting,
      summary,
      syncInfo,
      loadingSummary,
      syncing,
      summaryError,
      theme,
      toasts,
      setTheme,
      toast,
      dismissToast,
      loadSummary,
      login,
      register,
      logout,
      syncNow,
      applySyncPayload,
      updateUser,
    ],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}
