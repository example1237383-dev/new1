import { useCallback, useEffect, useRef, useState } from 'react';
import { useApp } from '../state/AppState';
import { api } from '../lib/api';
import { Badge, Button, EmptyState, Notice, Panel, PanelHeader, Pagination, Spinner } from '../components/ui';
import { IconBook, IconCalendar, IconSearch, IconSparkles, IconX } from '../components/icons';
import { formatDate, num, pct, sourceLabel, statusTone } from '../lib/format';

const EXAMPLES = [
  'Show my lowest attendance subject',
  'How many classes did I miss in January?',
  'Which subjects are below 75%?',
  'Present classes for Data Structures',
  'Semester 4 attendance',
];

export default function Search() {
  const { summary } = useApp();
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(1);
  const [mode, setMode] = useState('auto');
  const [openSuggestions, setOpenSuggestions] = useState(false);
  const debounceRef = useRef(null);
  const requestId = useRef(0);

  useEffect(() => {
    if (!query.trim()) {
      setSuggestions([]);
      return;
    }
    const handle = setTimeout(() => {
      api.attendance
        .suggestions(query)
        .then((data) => setSuggestions(data.suggestions || []))
        .catch(() => setSuggestions([]));
    }, 180);
    return () => clearTimeout(handle);
  }, [query]);

  const runSearch = useCallback(
    async (text = query, targetPage = 1) => {
      const trimmed = text.trim();
      if (!trimmed) {
        setResult(null);
        setError('');
        return;
      }
      const id = (requestId.current += 1);
      setLoading(true);
      setOpenSuggestions(false);
      try {
        const data = await api.ai.search({ query: trimmed, page: targetPage, limit: 12, mode });
        if (id === requestId.current) {
          setResult(data);
          setPage(targetPage);
          setError('');
        }
      } catch (err) {
        if (id === requestId.current) setError(err.message);
      } finally {
        if (id === requestId.current) setLoading(false);
      }
    },
    [query, mode],
  );

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    if (!query.trim()) {
      setResult(null);
      return;
    }
    debounceRef.current = setTimeout(() => runSearch(query, 1), 380);
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, runSearch]);

  const interpretation = result?.interpretation;
  const items = result?.items || [];

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Smart search</h1>
        <p className="muted mt-1 text-xs">
          Search subjects, codes, dates, semesters and months — or ask a question in plain language. Answers are computed from your
          synchronized attendance only.
        </p>
      </div>

      <Panel className="p-3 sm:p-4">
        <div className="relative">
          <div className="flex flex-col gap-2 sm:flex-row">
            <div className="relative flex-1">
              <span className="muted pointer-events-none absolute left-3 top-1/2 -translate-y-1/2">
                <IconSearch size={16} />
              </span>
              <input
                className="input pl-9 pr-9"
                value={query}
                placeholder="e.g. how many classes did I miss in January?"
                onChange={(event) => {
                  setQuery(event.target.value);
                  setOpenSuggestions(true);
                }}
                onFocus={() => setOpenSuggestions(true)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter') runSearch(query, 1);
                  if (event.key === 'Escape') setOpenSuggestions(false);
                }}
                aria-label="Search attendance"
              />
              {query ? (
                <button
                  type="button"
                  className="muted absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1 hover:opacity-80"
                  onClick={() => {
                    setQuery('');
                    setResult(null);
                    setSuggestions([]);
                  }}
                  aria-label="Clear search"
                >
                  <IconX size={14} />
                </button>
              ) : null}
            </div>
            <select className="input sm:w-44" value={mode} onChange={(event) => setMode(event.target.value)} aria-label="Search mode">
              <option value="auto">Auto (AI + filters)</option>
              <option value="filters">Structured filters</option>
            </select>
            <Button variant="primary" onClick={() => runSearch(query, 1)} loading={loading}>
              <IconSparkles size={15} /> Search
            </Button>
          </div>

          {openSuggestions && suggestions.length ? (
            <ul className="absolute z-20 mt-2 w-full overflow-hidden rounded-xl border" style={{ background: 'var(--panel)', borderColor: 'var(--panel-border)', boxShadow: 'var(--shadow)' }}>
              {suggestions.map((suggestion) => (
                <li key={`${suggestion.type}-${suggestion.value}`}>
                  <button
                    type="button"
                    className="flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-xs hover:opacity-80"
                    style={{ borderBottom: '1px solid var(--panel-border)' }}
                    onClick={() => {
                      setQuery(suggestion.value);
                      runSearch(suggestion.value, 1);
                    }}
                  >
                    <span className="truncate">{suggestion.label}</span>
                    <Badge tone="muted">{suggestion.type}</Badge>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <span className="muted text-[0.68rem]">Try:</span>
          {EXAMPLES.map((example) => (
            <button
              key={example}
              type="button"
              className="chip"
              onClick={() => {
                setQuery(example);
                runSearch(example, 1);
              }}
            >
              {example}
            </button>
          ))}
        </div>
      </Panel>

      {error ? (
        <Notice tone="bad" title="Search failed">
          {error}
        </Notice>
      ) : null}

      {interpretation ? (
        <Panel className="p-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="flex items-center gap-2 text-xs font-semibold">
                <IconSparkles size={14} /> {interpretation.headline || 'Search interpreted'}
              </p>
              <p className="muted mt-1 text-[0.72rem] leading-relaxed">{interpretation.explanation}</p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(result.intents || []).map((intent) => (
                <Badge key={intent} tone="accent">
                  {intent}
                </Badge>
              ))}
            </div>
          </div>
          {result.notes?.length ? (
            <ul className="muted mt-2 space-y-1 text-[0.7rem]">
              {result.notes.map((note) => (
                <li key={note}>• {note}</li>
              ))}
            </ul>
          ) : null}
          {result.totals ? (
            <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {[
                ['Records', num(result.totals.records)],
                ['Classes', num(result.totals.totalClasses)],
                ['Attended', num(result.totals.attendedClasses)],
                ['Attendance', pct(result.totals.percentage)],
              ].map(([label, value]) => (
                <div key={label} className="panel-soft rounded-lg px-3 py-2">
                  <p className="muted text-[0.6rem] font-semibold uppercase tracking-wider">{label}</p>
                  <p className="text-sm font-semibold tabular-nums">{value}</p>
                </div>
              ))}
            </div>
          ) : null}
        </Panel>
      ) : null}

      {result?.answer ? (
        <Panel className="p-4">
          <p className="muted text-[0.65rem] font-semibold uppercase tracking-[0.09em]">Answer</p>
          <p className="mt-1 text-sm leading-relaxed">{result.answer}</p>
        </Panel>
      ) : null}

      <Panel>
        <PanelHeader
          title="Matching records"
          subtitle={result ? `${num(result.pagination.total)} result(s)` : 'Type to search'}
          icon={<IconBook size={16} />}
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
                <th className="text-right">Source</th>
              </tr>
            </thead>
            <tbody>
              {items.map((record, index) => (
                <tr key={record.dedupeKey || record.id || index}>
                  <td className="whitespace-nowrap">{record.date ? formatDate(record.date) : record.month || '—'}</td>
                  <td>
                    <span className="font-medium">{record.subjectName || record.subjectCode}</span>
                    <span className="muted ml-1.5 text-[0.68rem]">{record.subjectCode}</span>
                  </td>
                  <td>
                    <Badge tone={statusTone(record.status)}>{record.status}</Badge>
                  </td>
                  <td className="text-right tabular-nums">
                    {record.kind === 'aggregate' ? `${record.attendedClasses}/${record.totalClasses}` : record.status === 'present' || record.status === 'late' ? '1/1' : '0/1'}
                  </td>
                  <td className="muted text-right text-[0.68rem]">{sourceLabel(record.source)}</td>
                </tr>
              ))}
              {!items.length && !loading ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center">
                    <EmptyState
                      icon={summary?.counts?.records ? <IconSearch size={20} /> : <IconCalendar size={20} />}
                      title={query ? 'No matching attendance' : 'Search your attendance'}
                      message={
                        summary?.counts?.records
                          ? 'No synchronized record matches that question. Try a subject code, a month name or “below 75%”.'
                          : 'There is no synchronized attendance to search yet. Set up LMS sync or import a file first.'
                      }
                    />
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        {result ? (
          <div className="border-t px-4 py-3" style={{ borderColor: 'var(--panel-border)' }}>
            <Pagination pagination={result.pagination} onPage={(next) => runSearch(query, next)} />
          </div>
        ) : null}
      </Panel>
    </div>
  );
}
