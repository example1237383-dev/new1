import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useApp } from '../state/AppState';
import { api } from '../lib/api';
import SearchBar from '../components/SearchBar';
import { Badge, Button, EmptyState, Notice, Panel, PanelHeader, Pagination, Spinner } from '../components/ui';
import { IconCalendar, IconDownload, IconHistory, IconRefresh, IconSearch, IconX } from '../components/icons';
import { attendanceTone, formatDate, num, pct, sourceLabel, statusTone } from '../lib/format';

const STATUSES = ['present', 'absent', 'late', 'excused', 'unknown'];
const PAGE_SIZE = 12;

function toCsv(rows) {
  const header = ['Date', 'Subject code', 'Subject', 'Status', 'Total classes', 'Attended classes', 'Semester', 'Source'];
  const lines = [header.join(',')];
  for (const row of rows) {
    const cells = [
      row.date || '',
      row.subjectCode || '',
      row.subjectName || '',
      row.status || '',
      row.kind === 'aggregate' ? row.totalClasses : 1,
      row.kind === 'aggregate' ? row.attendedClasses : row.status === 'present' || row.status === 'late' ? 1 : 0,
      row.semester || '',
      row.source || '',
    ];
    lines.push(cells.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','));
  }
  return lines.join('\n');
}

export default function History() {
  const { summary, toast } = useApp();
  const [params, setParams] = useSearchParams();
  const [query, setQuery] = useState(params.get('q') || '');
  const [subject, setSubject] = useState(params.get('subject') || '');
  const [status, setStatus] = useState(params.get('status') || '');
  const [month, setMonth] = useState(params.get('month') || '');
  const [semester, setSemester] = useState(params.get('semester') || '');
  const [page, setPage] = useState(1);
  const [data, setData] = useState(null);
  const [facets, setFacets] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.attendance
      .facets()
      .then(setFacets)
      .catch(() => setFacets(null));
  }, [summary?.counts?.records]);

  useEffect(() => {
    let cancelled = false;
    const handle = setTimeout(() => {
      setLoading(true);
      api.attendance
        .records({ q: query, subject, status, month, semester, page, limit: PAGE_SIZE })
        .then((result) => {
          if (!cancelled) {
            setData(result);
            setError('');
          }
        })
        .catch((err) => {
          if (!cancelled) setError(err.message);
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }, 220);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [query, subject, status, month, semester, page, summary?.counts?.records]);

  useEffect(() => {
    const next = {};
    if (query) next.q = query;
    if (subject) next.subject = subject;
    if (status) next.status = status;
    if (month) next.month = month;
    if (semester) next.semester = semester;
    setParams(next, { replace: true });
  }, [query, subject, status, month, semester, setParams]);

  const activeFilters = [subject, status, month, semester, query].filter(Boolean).length;

  const clearAll = () => {
    setQuery('');
    setSubject('');
    setStatus('');
    setMonth('');
    setSemester('');
    setPage(1);
  };

  const exportCsv = () => {
    if (!data?.items?.length) {
      toast('Nothing to export with the current filters', 'error');
      return;
    }
    const blob = new Blob([toCsv(data.items)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `attendance-history-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    toast(`Exported ${data.items.length} row(s)`, 'success');
  };

  const items = data?.items || [];
  const totals = data?.totals;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Attendance history</h1>
          <p className="muted mt-1 text-xs">
            Every synchronized record. {totals ? `${num(totals.totalClasses)} classes · ${pct(totals.percentage)} attendance in this view` : 'Loading…'}
          </p>
        </div>
        <div className="flex gap-2">
          <Button onClick={() => setPage(1)} loading={loading}>
            <IconRefresh size={15} /> Refresh
          </Button>
          <Button onClick={exportCsv} disabled={!items.length}>
            <IconDownload size={15} /> Export CSV
          </Button>
        </div>
      </div>

      <Panel className="p-3">
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-6">
          <div className="xl:col-span-2">
            <SearchBar value={query} onChange={(value) => { setQuery(value); setPage(1); }} placeholder="Search subject, code or date…" showSuggestions={false} />
          </div>
          <select
            className="input"
            value={subject}
            onChange={(event) => {
              setSubject(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by subject"
          >
            <option value="">All subjects</option>
            {(facets?.subjects || []).map((option) => (
              <option key={option.code} value={option.code}>
                {option.name}
              </option>
            ))}
          </select>
          <select
            className="input"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by status"
          >
            <option value="">Any status</option>
            {STATUSES.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
          </select>
          <select
            className="input"
            value={month}
            onChange={(event) => {
              setMonth(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by month"
          >
            <option value="">All months</option>
            {(facets?.months || []).map((option) => (
              <option key={option.month} value={option.month}>
                {option.label}
              </option>
            ))}
          </select>
          <select
            className="input"
            value={semester}
            onChange={(event) => {
              setSemester(event.target.value);
              setPage(1);
            }}
            aria-label="Filter by semester"
          >
            <option value="">All semesters</option>
            {(facets?.semesters || []).map((option) => (
              <option key={option} value={option}>
                Semester {option}
              </option>
            ))}
          </select>
        </div>
        {activeFilters ? (
          <div className="mt-2 flex items-center justify-between gap-2">
            <p className="muted text-[0.68rem]">{activeFilters} filter(s) applied</p>
            <button type="button" className="btn btn-sm btn-ghost" onClick={clearAll}>
              <IconX size={13} /> Clear search
            </button>
          </div>
        ) : null}
      </Panel>

      {error ? (
        <Notice tone="bad" title="Could not load records">
          {error}
        </Notice>
      ) : null}

      <Panel>
        <PanelHeader
          title="Records"
          subtitle={data ? `${num(data.pagination.total)} matching record(s)` : 'Loading records'}
          icon={<IconHistory size={16} />}
          action={loading ? <Spinner size={14} /> : null}
        />
        <div className="overflow-x-auto">
          <table className="data">
            <thead>
              <tr>
                <th>Date</th>
                <th>Subject</th>
                <th>Status</th>
                <th className="text-right">Classes</th>
                <th className="text-right">Sem</th>
                <th className="text-right">Source</th>
              </tr>
            </thead>
            <tbody>
              {items.map((record, index) => (
                <tr key={`${record.dedupeKey || record.id || index}`}>
                  <td className="whitespace-nowrap">{record.date ? formatDate(record.date) : '—'}</td>
                  <td>
                    <span className="font-medium">{record.subjectName || record.subjectCode}</span>
                    <span className="muted ml-1.5 text-[0.68rem]">{record.subjectCode}</span>
                    {record.kind === 'aggregate' ? (
                      <Badge tone="muted" className="ml-2">
                        totals
                      </Badge>
                    ) : null}
                  </td>
                  <td>
                    <Badge tone={statusTone(record.status)}>{record.status}</Badge>
                  </td>
                  <td className="text-right whitespace-nowrap tabular-nums">
                    {record.kind === 'aggregate' ? `${record.attendedClasses}/${record.totalClasses}` : record.status === 'present' || record.status === 'late' ? '1/1' : '0/1'}
                  </td>
                  <td className="muted text-right">{record.semester || '—'}</td>
                  <td className="muted text-right text-[0.68rem]">{sourceLabel(record.source)}</td>
                </tr>
              ))}
              {!items.length && !loading ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center">
                    <EmptyState
                      icon={<IconSearch size={20} />}
                      title={activeFilters ? 'No records match your filters' : 'No attendance records yet'}
                      message={activeFilters ? 'Try a different subject, status or month, or clear the filters.' : 'Synchronize your LMS attendance or import an export file to build history.'}
                      action={
                        activeFilters ? (
                          <Button size="sm" onClick={clearAll}>
                            Clear filters
                          </Button>
                        ) : null
                      }
                    />
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        {data ? (
          <div className="border-t px-4 py-3" style={{ borderColor: 'var(--panel-border)' }}>
            <Pagination pagination={data.pagination} onPage={setPage} />
          </div>
        ) : null}
      </Panel>

      {data?.profileMatches?.length ? (
        <Panel className="p-4">
          <p className="flex items-center gap-2 text-xs font-semibold">
            <IconCalendar size={14} /> Profile matches
          </p>
          <ul className="mt-2 space-y-1">
            {data.profileMatches.map((match) => (
              <li key={match.field} className="muted text-xs">
                {match.label}: <strong>{match.value}</strong>
              </li>
            ))}
          </ul>
        </Panel>
      ) : null}
    </div>
  );
}
