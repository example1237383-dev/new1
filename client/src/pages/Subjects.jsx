import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../state/AppState';
import SearchBar from '../components/SearchBar';
import { SubjectBarChart } from '../components/charts';
import { Badge, EmptyState, Panel, PanelHeader, Progress, SectionTitle } from '../components/ui';
import { IconAlert, IconBook, IconPercent, IconSparkles, IconUpload } from '../components/icons';
import { attendanceTone, num, pct } from '../lib/format';

const SORTS = [
  { key: 'percentage', label: 'Lowest % first', direction: 'asc' },
  { key: 'percentage', label: 'Highest % first', direction: 'desc' },
  { key: 'name', label: 'Subject name', direction: 'asc' },
  { key: 'totalClasses', label: 'Most classes', direction: 'desc' },
];

export default function Subjects() {
  const { summary } = useApp();
  const [query, setQuery] = useState('');
  const [sortIndex, setSortIndex] = useState(0);
  const [onlyLow, setOnlyLow] = useState(false);

  const threshold = summary?.threshold || 75;
  const subjects = summary?.subjects || [];

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase();
    const sort = SORTS[sortIndex];
    let list = subjects.filter((subject) => {
      const matches = !needle || `${subject.name} ${subject.code} ${subject.faculty || ''} ${subject.semester || ''}`.toLowerCase().includes(needle);
      const low = !onlyLow || subject.percentage < threshold;
      return matches && low;
    });
    list = list.slice().sort((a, b) => {
      if (sort.key === 'name') return a.name.localeCompare(b.name) * (sort.direction === 'asc' ? 1 : -1);
      return ((a[sort.key] || 0) - (b[sort.key] || 0)) * (sort.direction === 'asc' ? 1 : -1);
    });
    return list;
  }, [subjects, query, sortIndex, onlyLow, threshold]);

  if (!subjects.length) {
    return (
      <Panel>
        <EmptyState
          icon={<IconBook size={22} />}
          title="No subjects synchronized"
          message="Subject-wise attendance appears once your LMS data has been synchronized through the browser extension or a manual import."
          action={
            <Link className="btn btn-primary btn-sm" to="/sync">
              <IconUpload size={14} /> Go to LMS sync
            </Link>
          }
        />
      </Panel>
    );
  }

  const below = subjects.filter((subject) => subject.percentage < threshold);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">Subject-wise attendance</h1>
          <p className="muted mt-1 text-xs">
            {subjects.length} subjects · {below.length} below the {threshold}% requirement
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={below.length ? 'bad' : 'good'}>
            <IconAlert size={12} /> {below.length ? `${below.length} at risk` : 'All subjects safe'}
          </Badge>
        </div>
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.3fr_1fr]">
        <Panel>
          <PanelHeader title="Attendance by subject" subtitle="Sorted from lowest to highest" icon={<IconPercent size={16} />} />
          <div className="p-2 sm:p-3">
            <SubjectBarChart subjects={subjects} threshold={threshold} />
          </div>
        </Panel>

        <Panel>
          <PanelHeader title="Needs attention" subtitle="Subjects below the requirement, with the classes needed to recover" icon={<IconAlert size={16} />} />
          <div className="space-y-2 p-3">
            {below.length ? (
              below
                .slice()
                .sort((a, b) => a.percentage - b.percentage)
                .map((subject) => (
                  <div key={subject.code} className="rounded-xl border px-3 py-2.5" style={{ borderColor: 'var(--panel-border)', background: 'var(--bad-soft)' }}>
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold">{subject.name}</p>
                        <p className="muted text-[0.68rem]">
                          {subject.code} · {subject.attendedClasses}/{subject.totalClasses} attended
                        </p>
                      </div>
                      <Badge tone="bad">{pct(subject.percentage)}</Badge>
                    </div>
                    <p className="mt-1.5 text-[0.7rem] leading-relaxed">
                      Attend the next <strong>{subject.classesNeededForThreshold}</strong> class(es) to reach {threshold}%.
                    </p>
                  </div>
                ))
            ) : (
              <p className="muted px-1 py-4 text-xs">
                Every synchronized subject is at or above {threshold}%. Keep the buffer for exams and illness.
              </p>
            )}
          </div>
        </Panel>
      </div>

      <div>
        <SectionTitle title="All subjects" subtitle="Search by name, code, faculty or semester" />
        <Panel className="p-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="flex-1">
              <SearchBar value={query} onChange={setQuery} placeholder="Search subject name or code…" showSuggestions={false} />
            </div>
            <select className="input sm:w-56" value={sortIndex} onChange={(event) => setSortIndex(Number(event.target.value))} aria-label="Sort subjects">
              {SORTS.map((sort, index) => (
                <option key={sort.label} value={index}>
                  {sort.label}
                </option>
              ))}
            </select>
            <label className="flex items-center gap-2 whitespace-nowrap px-1 text-xs font-medium">
              <input type="checkbox" checked={onlyLow} onChange={(event) => setOnlyLow(event.target.checked)} />
              Below {threshold}% only
            </label>
          </div>
        </Panel>

        <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((subject) => {
            const tone = attendanceTone(subject.percentage, threshold);
            return (
              <Panel key={subject.code} className="panel-hover p-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{subject.name}</p>
                    <p className="muted text-[0.68rem]">
                      {subject.code}
                      {subject.faculty ? ` · ${subject.faculty}` : ''}
                      {subject.semester ? ` · Sem ${subject.semester}` : ''}
                    </p>
                  </div>
                  <Badge tone={tone}>{pct(subject.percentage)}</Badge>
                </div>

                <div className="mt-3">
                  <Progress value={subject.percentage} tone={tone} />
                </div>

                <dl className="mt-3 grid grid-cols-3 gap-2 text-center">
                  {[
                    ['Total', num(subject.totalClasses)],
                    ['Attended', num(subject.attendedClasses)],
                    ['Missed', num(subject.missedClasses)],
                  ].map(([label, value]) => (
                    <div key={label} className="panel-soft rounded-lg py-1.5">
                      <dt className="muted text-[0.6rem] font-semibold uppercase tracking-wider">{label}</dt>
                      <dd className="text-xs font-semibold tabular-nums">{value}</dd>
                    </div>
                  ))}
                </dl>

                <p className="muted mt-2.5 text-[0.68rem] leading-relaxed">
                  {subject.detailLevel === 'session' ? (
                    <>
                      {subject.classesCanMiss > 0
                        ? `Buffer: you can miss ${subject.classesCanMiss} class(es).`
                        : `Attend ${subject.classesNeededForThreshold} consecutive class(es) to reach ${threshold}%.`}
                    </>
                  ) : (
                    <>Subject totals only — the LMS did not expose individual class dates for this subject.</>
                  )}
                </p>

                <Link className="btn btn-sm btn-ghost mt-2 w-full justify-center" to={`/history?subject=${encodeURIComponent(subject.code)}`}>
                  View records
                </Link>
              </Panel>
            );
          })}
          {!filtered.length ? (
            <div className="md:col-span-2 xl:col-span-3">
              <Panel>
                <EmptyState icon={<IconSparkles size={20} />} title="No matching subjects" message="Try a different subject name or code, or clear the filters." />
              </Panel>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
