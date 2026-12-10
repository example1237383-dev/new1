import { useEffect, useMemo, useRef, useState } from 'react';
import { useApp } from '../state/AppState';
import { api } from '../lib/api';
import { Badge, Button, EmptyState, Field, Notice, Panel, PanelHeader, SectionTitle, Spinner } from '../components/ui';
import { IconAlert, IconCalendar, IconCheck, IconDownload, IconSettings, IconSparkles, IconSync, IconX } from '../components/icons';
import { formatDateTime, num, relativeTime, sourceLabel } from '../lib/format';

const EXTENSION_FILES = [
  { name: 'manifest.json', path: '/extension/manifest.json' },
  { name: 'content.js', path: '/extension/content.js' },
  { name: 'background.js', path: '/extension/background.js' },
  { name: 'popup.html', path: '/extension/popup.html' },
  { name: 'popup.js', path: '/extension/popup.js' },
  { name: 'README.md', path: '/extension/README.md' },
];

export default function Sync() {
  const { user, summary, syncInfo, syncNow, syncing, loadSummary, applySyncPayload, updateUser, toast } = useApp();
  const [logs, setLogs] = useState([]);
  const [logsLoading, setLogsLoading] = useState(true);
  const [token, setToken] = useState('');
  const [tokenBusy, setTokenBusy] = useState(false);
  const [importText, setImportText] = useState('');
  const [semester, setSemester] = useState('');
  const [importing, setImporting] = useState(false);
  const [importResult, setImportResult] = useState(null);
  const [importError, setImportError] = useState(null);
  const [sampleBusy, setSampleBusy] = useState(false);
  const fileRef = useRef(null);

  const refreshLogs = async () => {
    try {
      const data = await api.attendance.logs(15);
      setLogs(data.logs || []);
    } catch {
      /* logs are non-critical */
    } finally {
      setLogsLoading(false);
    }
  };

  useEffect(() => {
    refreshLogs();
  }, [syncInfo?.lastSyncAt]);

  const hasSample = summary?.hasSampleData;
  const recordCount = summary?.counts?.records || 0;

  const linked = Boolean(user?.linkTokenCreatedAt || user?.hasLinkToken);

  const generateToken = async () => {
    setTokenBusy(true);
    try {
      const data = await api.auth.createLinkToken();
      setToken(data.token);
      updateUser(data.user);
      toast('Extension link token created. Copy it into the extension popup.', 'success');
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      setTokenBusy(false);
    }
  };

  const revokeToken = async () => {
    setTokenBusy(true);
    try {
      const data = await api.auth.revokeLinkToken();
      updateUser(data.user);
      setToken('');
      toast('Link token revoked. The extension can no longer push attendance.', 'info');
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      setTokenBusy(false);
    }
  };

  const runImport = async (payload) => {
    setImporting(true);
    setImportError(null);
    setImportResult(null);
    try {
      const data = await api.attendance.import({ payload, semester, source: 'manual' });
      applySyncPayload(data);
      setImportResult(data);
      setImportText('');
      toast(`Imported ${data.inserted} new and updated ${data.updated} record(s).`, 'success');
      refreshLogs();
    } catch (error) {
      setImportError(error.data || { error: error.message });
    } finally {
      setImporting(false);
    }
  };

  const onFile = async (event) => {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      toast('That file is larger than 4 MB. Import a smaller export.', 'error');
      return;
    }
    const text = await file.text();
    await runImport(text);
    if (fileRef.current) fileRef.current.value = '';
  };

  const loadSample = async () => {
    setSampleBusy(true);
    try {
      const data = await api.attendance.loadSample({});
      applySyncPayload(data);
      toast('Sample dataset loaded. It is labelled as sample data everywhere.', 'info');
      refreshLogs();
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      setSampleBusy(false);
    }
  };

  const clearData = async (source) => {
    setSampleBusy(true);
    try {
      const data = await api.attendance.clear(source);
      await loadSummary({ quiet: true });
      toast(source ? `Removed ${data.deleted} ${sourceLabel(source)} record(s).` : `Removed all ${data.deleted} record(s).`, 'info');
      refreshLogs();
    } catch (error) {
      toast(error.message, 'error');
    } finally {
      setSampleBusy(false);
    }
  };

  const steps = useMemo(
    () => [
      'Download the extension files below into one folder (for example gvpihlr-sync).',
      'Open chrome://extensions, enable Developer mode, choose “Load unpacked” and select that folder.',
      'Generate a link token here and paste it into the extension popup together with this dashboard URL.',
      'Sign in to https://gvpihlr-lms.in/student and open your attendance page — the extension pushes only your own rows.',
    ],
    [],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">LMS synchronization</h1>
          <p className="muted mt-1 text-xs">
            The dashboard never logs into the LMS for you and never stores LMS passwords or session cookies. Data reaches it through the
            browser extension running in your own signed-in session, or through a file you import.
          </p>
        </div>
        <Button variant="primary" onClick={() => syncNow().then(refreshLogs).catch(() => {})} loading={syncing}>
          <IconSync size={15} /> Sync now
        </Button>
      </div>

      {hasSample ? (
        <Notice tone="warn" title="Sample data is currently loaded">
          Records marked “Sample data” are generated demonstration rows, not your LMS attendance. Clear them before relying on the
          numbers. <button type="button" className="font-semibold underline" onClick={() => clearData('sample')}>Remove sample data</button>
        </Notice>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel className="p-4 lg:col-span-2">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}>
              <IconSync size={17} />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold">Sync status</p>
              <p className="muted mt-0.5 text-xs">
                {syncInfo?.lastSyncAt ? `Last synchronized ${formatDateTime(syncInfo.lastSyncAt)} (${relativeTime(syncInfo.lastSyncAt)}).` : 'Nothing has been synchronized yet.'}
              </p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge tone={syncInfo?.lastSyncStatus === 'success' ? 'good' : syncInfo?.lastSyncStatus ? 'warn' : 'muted'}>
                  {syncInfo?.lastSyncStatus ? syncInfo.lastSyncStatus : 'never synced'}
                </Badge>
                {syncInfo?.lastSyncSource ? <Badge tone="muted">via {sourceLabel(syncInfo.lastSyncSource)}</Badge> : null}
                <Badge tone="muted">{num(recordCount)} record(s)</Badge>
                <Badge tone="muted">{syncInfo?.autoSync ? `auto every ${syncInfo.syncIntervalMinutes} min` : 'auto sync off'}</Badge>
              </div>
              {syncInfo?.lastSyncMessage ? <p className="muted mt-2 text-[0.7rem] leading-relaxed">{syncInfo.lastSyncMessage}</p> : null}
            </div>
          </div>
        </Panel>

        <Panel className="p-4">
          <p className="text-sm font-semibold">Data sources</p>
          <ul className="mt-2 space-y-1.5">
            {(summary?.dataSources || []).length ? (
              summary.dataSources.map((source) => (
                <li key={source} className="flex items-center justify-between gap-2 text-xs">
                  <span className="flex items-center gap-1.5">
                    <IconCheck size={13} /> {sourceLabel(source)}
                  </span>
                  <button type="button" className="muted text-[0.68rem] underline" onClick={() => clearData(source)} disabled={sampleBusy}>
                    clear
                  </button>
                </li>
              ))
            ) : (
              <li className="muted text-xs">No sources yet.</li>
            )}
          </ul>
          {recordCount > 0 ? (
            <Button size="sm" className="mt-3" onClick={() => clearData(null)} disabled={sampleBusy}>
              <IconX size={14} /> Delete all attendance
            </Button>
          ) : null}
        </Panel>
      </div>

      <div>
        <SectionTitle title="Browser extension" subtitle="Reads attendance already delivered to your own signed-in LMS session" />
        <div className="grid gap-4 lg:grid-cols-2">
          <Panel>
            <PanelHeader title="1. Install the extension" subtitle="Chrome, Edge or any Chromium browser (Manifest V3)" icon={<IconDownload size={16} />} />
            <div className="space-y-3 p-4">
              <ul className="space-y-2">
                {steps.map((step, index) => (
                  <li key={step} className="flex gap-2 text-xs leading-relaxed">
                    <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md text-[0.65rem] font-bold" style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}>
                      {index + 1}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ul>
              <div className="rounded-xl border p-3" style={{ borderColor: 'var(--panel-border)' }}>
                <p className="text-[0.7rem] font-semibold uppercase tracking-wider">Extension files</p>
                <ul className="mt-1.5 grid gap-1 sm:grid-cols-2">
                  {EXTENSION_FILES.map((file) => (
                    <li key={file.name}>
                      <a className="text-xs underline" href={file.path} download={file.name}>
                        {file.name}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="2. Link the extension to your account" subtitle="A revocable token authorises writes for your account only" icon={<IconSettings size={16} />} />
            <div className="space-y-3 p-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone={linked ? 'good' : 'muted'}>{linked ? 'token active' : 'no token'}</Badge>
                <Button size="sm" variant="primary" onClick={generateToken} loading={tokenBusy}>
                  {linked ? 'Regenerate token' : 'Generate link token'}
                </Button>
                {linked ? (
                  <Button size="sm" variant="ghost" onClick={revokeToken} disabled={tokenBusy}>
                    Revoke
                  </Button>
                ) : null}
              </div>

              {token ? (
                <Field label="Your new link token (shown once)" hint="Paste it into the extension popup. It is stored hashed on the server and can be revoked at any time.">
                  <div className="flex gap-2">
                    <input className="input font-mono text-xs" readOnly value={token} onFocus={(event) => event.target.select()} />
                    <Button
                      onClick={() => {
                        navigator.clipboard?.writeText(token);
                        toast('Token copied.', 'success');
                      }}
                    >
                      Copy
                    </Button>
                  </div>
                </Field>
              ) : (
                <p className="muted text-xs leading-relaxed">
                  Generate a token, then paste it with this dashboard's URL into the extension popup. Without a token the extension cannot
                  push anything, and revoking it stops all future syncs immediately.
                </p>
              )}

              <Notice tone="info" title="What the extension does and does not do">
                It reads attendance tables and attendance JSON responses that the LMS already sends to your signed-in browser tab. It never
                reads passwords, cookies or other students' data, never calls undocumented endpoints with forged credentials, and only sends
                rows it matched to your own student profile.
              </Notice>
            </div>
          </Panel>
        </div>
      </div>

      <div>
        <SectionTitle title="Manual import" subtitle="Paste or upload the attendance export if the extension is unavailable" />
        <Panel className="p-4">
          <div className="grid gap-3 lg:grid-cols-[1fr_180px]">
            <Field label="Attendance JSON or CSV" hint="Accepted: LMS API JSON (subjects/sessions arrays), a CSV with Subject/Code/Total/Attended columns, or a JSON array of session rows.">
              <textarea
                className="input min-h-[132px] font-mono text-xs"
                placeholder={'Subject,Code,Total,Attended\nData Structures,CS301,48,41'}
                value={importText}
                onChange={(event) => setImportText(event.target.value)}
              />
            </Field>
            <div className="space-y-2">
              <Field label="Semester (optional)">
                <input className="input" placeholder="e.g. 5" value={semester} onChange={(event) => setSemester(event.target.value)} />
              </Field>
              <input ref={fileRef} type="file" accept=".json,.csv,.txt,application/json,text/csv,text/plain" className="hidden" onChange={onFile} />
              <Button className="w-full justify-center" onClick={() => fileRef.current?.click()} loading={importing}>
                <IconDownload size={15} /> Upload file
              </Button>
              <Button variant="primary" className="w-full justify-center" onClick={() => runImport(importText)} disabled={!importText.trim()} loading={importing}>
                Import pasted data
              </Button>
            </div>
          </div>

          {importResult ? (
            <Notice tone="good" title={`Imported ${importResult.inserted} new record(s)`}>
              {importResult.updated} existing record(s) were updated instead of duplicated. Source: {sourceLabel(importResult.source || 'manual')}.
              {importResult.warnings?.length ? (
                <ul className="mt-1 space-y-0.5">
                  {importResult.warnings.slice(0, 5).map((warning) => (
                    <li key={warning}>• {warning}</li>
                  ))}
                </ul>
              ) : null}
            </Notice>
          ) : null}

          {importError ? (
            <Notice tone="bad" title={importError.error || 'Import failed'}>
              {importError.detail || importError.message || null}
              {importError.warnings?.length ? (
                <ul className="mt-1 space-y-0.5">
                  {importError.warnings.slice(0, 5).map((warning) => (
                    <li key={warning}>• {warning}</li>
                  ))}
                </ul>
              ) : null}
            </Notice>
          ) : null}
        </Panel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel>
          <PanelHeader title="Synchronization log" subtitle="Every push and import is recorded with its result" icon={<IconCalendar size={16} />} />
          <div className="p-3">
            {logsLoading ? (
              <div className="flex items-center gap-2 px-1 py-3 text-xs">
                <Spinner size={14} /> Loading log…
              </div>
            ) : logs.length ? (
              <ul className="space-y-1.5">
                {logs.map((log) => (
                  <li key={log.id || `${log.at}-${log.message}`} className="rounded-lg border px-3 py-2" style={{ borderColor: 'var(--panel-border)' }}>
                    <div className="flex flex-wrap items-center justify-between gap-1.5">
                      <span className="flex items-center gap-1.5 text-xs font-medium">
                        {log.status === 'success' ? <IconCheck size={13} /> : <IconAlert size={13} />}
                        {sourceLabel(log.source)}
                      </span>
                      <span className="muted text-[0.66rem]">{formatDateTime(log.at)}</span>
                    </div>
                    <p className="muted mt-0.5 text-[0.7rem] leading-relaxed">{log.message}</p>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted px-1 py-3 text-xs">No synchronization attempts yet.</p>
            )}
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Demonstration data" subtitle="Explore the dashboard without an LMS account" icon={<IconSparkles size={16} />} />
          <div className="space-y-3 p-4">
            <p className="muted text-xs leading-relaxed">
              The sample dataset generates 14 weeks of plausible sessions so charts, search and AI features can be tried immediately. Every
              row is stored with source “sample” and labelled as sample data across the dashboard — it is never presented as your LMS
              attendance.
            </p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={loadSample} loading={sampleBusy}>
                Load sample dataset
              </Button>
              {hasSample ? (
                <Button variant="ghost" onClick={() => clearData('sample')} disabled={sampleBusy}>
                  Remove sample data
                </Button>
              ) : null}
            </div>
          </div>
        </Panel>
      </div>

      {!recordCount ? (
        <Panel>
          <EmptyState
            icon={<IconSync size={22} />}
            title="No attendance synchronized yet"
            message="Install the extension and open your LMS attendance page, or import an export above. The dashboard shows an empty state rather than inventing numbers."
          />
        </Panel>
      ) : null}
    </div>
  );
}
