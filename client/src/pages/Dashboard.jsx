import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useApp } from '../state/AppState';
import { api } from '../lib/api';
import { MonthlyAttendanceChart, MonthlyPercentageChart, SemesterChart, SubjectBarChart } from '../components/charts';
import { Badge, Button, EmptyState, Notice, Panel, PanelHeader, Progress, Ring, SectionTitle, Skeleton, StatCard } from '../components/ui';
import { IconAlert, IconBook, IconCalendar, IconCheck, IconHistory, IconPercent, IconRefresh, IconSparkles, IconSync, IconTrendDown, IconTrendUp, IconUpload } from '../components/icons';
import { attendanceTone, formatDate, formatDateTime, num, pct, relativeTime, sourceLabel, statusTone } from '../lib/format';

function LoadingGrid() {
  return (
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[0, 1, 2, 3].map((index) => (
        <div key={index} className="panel p-5">
          <Skeleton height={12} className="w-24" />
          <Skeleton height={30} className="mt-3 w-16" />
          <Skeleton height={10} className="mt-3 w-32" />
        </div>
      ))}
    </div>
  );
}

export default function Dashboard() {
  const { summary, syncInfo, loadingSummary, summaryError, loadSummary, syncing, syncNow, user } = useApp();
  const [insights, setInsights] = useState(null);
  const [insightsError, setInsightsError] = useState('');

  useEffect(() => {
    if (!summary?.counts?.subjects) {
      setInsights(null);
      return;
    }
    let cancelled = false;
    api.ai
      .insights()
      .then((data) => {
        if (!cancelled) {
          setInsights(data.insights);
          setInsightsError('');
        }
      })
      .catch((error) => {
        if (!cancelled) setInsightsError(error.message);
      });
    return () => {
      cancelled = true;
    };
  }, [summary?.counts?.records, summary?.counts?.subjects]);

  const totals = summary?.totals;
  const hasData = Boolean(summary?.counts?.subjects);
  const threshold = summary?.threshold || 75;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">
            {user?.name ? `Welcome, ${user.name.split(' ')[0]}` : 'Attendance dashboard'}
          </h1>
          <p className="muted mt-1 text-xs leading-relaxed">
            {user?.profile?.department || 'Department not set'}
            {user?.profile?.course ? ` · ${user.profile.course}` : ''}
            {user?.profile?.semester ? ` · Semester ${user.profile.semester}` : ''}
            {user?.profile?.registrationNumber ? ` · Reg. ${user.profile.registrationNumber}` : ''}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone={syncInfo?.lastSyncStatus === 'success' ? 'good' : syncInfo?.lastSyncStatus === 'error' ? 'bad' : 'muted'}>
            <IconSync size={12} /> {syncInfo?.lastSyncAt ? `Synced ${relativeTime(syncInfo.lastSyncAt)}` : 'Not synced yet'}
          </Badge>
          <Button onClick={() => loadSummary().catch(() => {})} loading={loadingSummary}>
            <IconRefresh size={15} /> Refresh
          </Button>
          <Button
            variant="primary"
            onClick={() => syncNow().catch(() => {})}
            loading={syncing}
          >
            <IconSync size={15} /> Sync now
          </Button>
        </div>
      </div>

      {summaryError ? (
        <Notice
          tone="bad"
          title="Could not load your attendance"
          action={
            <Button size="sm" onClick={() => loadSummary()}>
              Retry
            </Button>
          }
        >
          {summaryError}
        </Notice>
      ) : null}

      {summary?.hasSampleData ? (
        <Notice tone="warn" title="Sample data is loaded">
          Every figure below is generated demonstration data, not your GVP IHLR attendance. Import your own export or sync with the
          browser extension to replace it.
          <div className="mt-2 flex gap-2">
            <Link className="btn btn-sm" to="/sync">
              <IconUpload size={14} /> Import or connect
            </Link>
          </div>
        </Notice>
      ) : null}

      {summary?.hasOnlyAggregates ? (
        <Notice tone="info" title="Subject totals only">
          The LMS delivered subject totals without individual class dates, so the monthly chart and trend prediction are limited until
          date-wise records are synchronized.
        </Notice>
      ) : null}

      {!hasData && !loadingSummary ? (
        <Panel>
          <EmptyState
            icon={<IconUpload size={22} />}
            title="No attendance synchronized yet"
            message="Your dashboard only shows data that has actually been synchronized: install the browser extension and open the LMS attendance page, or import an export file. Nothing is generated automatically."
            action={
              <div className="mt-1 flex flex-wrap justify-center gap-2">
                <Link className="btn btn-primary btn-sm" to="/sync">
                  <IconSync size={14} /> Set up LMS sync
                </Link>
                <Link className="btn btn-sm" to="/sync#import">
                  <IconUpload size={14} /> Import a file
                </Link>
              </div>
            }
          />
        </Panel>
      ) : null}

      {loadingSummary && !summary ? <LoadingGrid /> : null}

      {totals && hasData ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard label="Total classes" value={num(totals.totalClasses)} hint={`${summary.counts.subjects} subjects tracked`} icon={<IconCalendar size={18} />} tone="accent" />
            <StatCard label="Attended" value={num(totals.attendedClasses)} hint={`${pct(totals.totalClasses ? (totals.attendedClasses / totals.totalClasses) * 100 : 0)} of recorded classes`} icon={<IconCheck size={18} />} tone="good" />
            <StatCard label="Missed" value={num(totals.missedClasses)} hint={totals.classesCanMiss > 0 ? `You can miss ${totals.classesCanMiss} more and stay above ${threshold}%` : `Below the ${threshold}% requirement`} icon={<IconTrendDown size={18} />} tone={totals.missedClasses > 0 ? 'bad' : 'good'} />
            <Panel className="flex items-center justify-between gap-3 p-4 sm:p-5">
              <div>
                <p className="muted text-[0.7rem] font-semibold uppercase tracking-[0.09em]">Attendance</p>
                <p className="mt-2 text-[1.65rem] font-semibold leading-none tabular-nums sm:text-3xl">{pct(totals.percentage)}</p>
                <div className="mt-2">
                  <Badge tone={attendanceTone(totals.percentage, threshold)}>
                    {totals.percentage >= threshold ? 'Above' : 'Below'} {threshold}% rule
                  </Badge>
                </div>
              </div>
              <Ring percentage={totals.percentage} threshold={threshold} size={104} />
            </Panel>
          </div>

          <div className="grid gap-4 xl:grid-cols-2">
            <Panel>
              <PanelHeader
                title="Monthly attendance"
                subtitle={summary.counts.months ? `${summary.counts.months} months of synchronized records` : 'No date-wise records'}
                icon={<IconCalendar size={16} />}
                action={
                  <Link className="btn btn-sm btn-ghost" to="/history">
                    History
                  </Link>
                }
              />
              <div className="p-2 sm:p-3">
                {summary.monthly?.length ? (
                  <MonthlyAttendanceChart data={summary.monthly} />
                ) : (
                  <EmptyState title="No monthly breakdown" message="Sync while the LMS attendance page is open to capture per-class records." />
                )}
              </div>
            </Panel>

            <Panel>
              <PanelHeader
                title="Attendance percentage trend"
                subtitle="Solid line is recorded attendance; the dashed point is a regression estimate"
                icon={<IconPercent size={16} />}
                action={<Badge tone="accent"><IconSparkles size={11} /> AI estimate</Badge>}
              />
              <div className="p-2 sm:p-3">
                {summary.monthly?.length ? (
                  <MonthlyPercentageChart data={summary.monthly} threshold={threshold} projection={insights?.trend} />
                ) : (
                  <EmptyState title="Not enough dated records" message="A trend needs at least one month of date-wise attendance." />
                )}
              </div>
              {insights?.trend?.available ? (
                <div className="border-t px-4 py-3 text-xs" style={{ borderColor: 'var(--panel-border)' }}>
                  <p className="flex items-center gap-1.5 font-semibold">
                    {insights.trend.direction === 'declining' ? <IconTrendDown size={14} /> : <IconTrendUp size={14} />}
                    Trend is {insights.trend.direction}
                  </p>
                  <p className="muted mt-1 leading-relaxed">
                    Estimated next month: <strong>{pct(insights.trend.projectedNextMonthPercentage)}</strong> ({insights.trend.confidence} confidence).
                    Estimate only — not official LMS attendance.
                  </p>
                </div>
              ) : null}
            </Panel>
          </div>

          <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
            <Panel>
              <PanelHeader
                title="Subject-wise attendance"
                subtitle={`${summary.subjects.length} subjects · ${threshold}% requirement`}
                icon={<IconBook size={16} />}
                action={
                  <Link className="btn btn-sm btn-ghost" to="/subjects">
                    All subjects
                  </Link>
                }
              />
              <div className="p-2 sm:p-3">
                <SubjectBarChart subjects={summary.subjects} threshold={threshold} />
              </div>
            </Panel>

            <div className="space-y-4">
              <Panel>
                <PanelHeader title="Semester overview" subtitle="Attendance per semester" icon={<IconHistory size={16} />} />
                <div className="p-2 sm:p-3">
                  {summary.semesters?.length > 1 ? (
                    <SemesterChart semesters={summary.semesters} />
                  ) : (
                    <div className="space-y-2 p-2">
                      {(summary.semesters || []).map((semester) => (
                        <div key={semester.semester} className="panel-soft flex items-center justify-between gap-3 rounded-xl px-3 py-2.5">
                          <div>
                            <p className="text-xs font-semibold">Semester {semester.semester}</p>
                            <p className="muted text-[0.68rem]">
                              {semester.attendedClasses}/{semester.totalClasses} classes · {semester.subjects} subjects
                            </p>
                          </div>
                          <Badge tone={attendanceTone(semester.percentage, threshold)}>{pct(semester.percentage)}</Badge>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </Panel>

              <Panel>
                <PanelHeader
                  title="AI warnings"
                  subtitle="Calculated from your synchronized records"
                  icon={<IconAlert size={16} />}
                  action={
                    <Link className="btn btn-sm btn-ghost" to="/ai">
                      Open AI
                    </Link>
                  }
                />
                <div className="space-y-2 p-3">
                  {insightsError ? <p className="muted text-xs">{insightsError}</p> : null}
                  {!insights && !insightsError ? <Skeleton height={54} /> : null}
                  {insights && !insights.hasData ? <p className="muted text-xs">{insights.message}</p> : null}
                  {insights?.warnings?.length ? (
                    insights.warnings.slice(0, 3).map((warning) => (
                      <div
                        key={`${warning.scope}-${warning.title}`}
                        className="rounded-xl border px-3 py-2.5"
                        style={{ borderColor: 'var(--panel-border)', background: warning.level === 'critical' ? 'var(--bad-soft)' : 'var(--warn-soft)' }}
                      >
                        <p className="text-xs font-semibold">{warning.title}</p>
                        <p className="muted mt-1 text-[0.7rem] leading-relaxed">{warning.detail}</p>
                      </div>
                    ))
                  ) : insights?.hasData ? (
                    <p className="muted text-xs">No low-attendance warnings — every subject is above the {threshold}% rule.</p>
                  ) : null}
                </div>
              </Panel>
            </div>
          </div>

          <Panel>
            <PanelHeader
              title="Recent attendance history"
              subtitle={summary.counts.sessions ? 'Latest synchronized class records' : 'No date-wise records synchronized yet'}
              icon={<IconHistory size={16} />}
              action={
                <Link className="btn btn-sm btn-ghost" to="/history">
                  View all
                </Link>
              }
            />
            <div className="overflow-x-auto">
              <table className="data">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Subject</th>
                    <th>Status</th>
                    <th className="text-right">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {(summary.recentSessions || []).slice(0, 8).map((session, index) => (
                    <tr key={`${session.date}-${session.subjectCode}-${index}`}>
                      <td className="whitespace-nowrap">{formatDate(session.date)}</td>
                      <td>
                        <span className="font-medium">{session.subjectName || session.subjectCode}</span>
                        <span className="muted ml-1.5 text-[0.68rem]">{session.subjectCode}</span>
                      </td>
                      <td>
                        <Badge tone={statusTone(session.status)}>{session.status}</Badge>
                      </td>
                      <td className="muted whitespace-nowrap text-right text-[0.68rem]">{sourceLabel(session.source)}</td>
                    </tr>
                  ))}
                  {!summary.recentSessions?.length ? (
                    <tr>
                      <td colSpan={4} className="muted py-6 text-center text-xs">
                        Only subject totals are available. Sync with the LMS attendance page open for date-wise history.
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <div className="muted flex flex-wrap items-center justify-between gap-2 border-t px-4 py-2.5 text-[0.68rem]" style={{ borderColor: 'var(--panel-border)' }}>
              <span>
                Last synchronized {formatDateTime(syncInfo?.lastSyncAt)} · {summary.counts.records} stored records
              </span>
              <span>Sources: {summary.dataSources?.length ? summary.dataSources.map(sourceLabel).join(', ') : '—'}</span>
            </div>
          </Panel>
        </>
      ) : null}

      {hasData && insights?.recommendations?.length ? (
        <div>
          <SectionTitle title="Recommended next steps" subtitle="Generated from your synchronized attendance" />
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {insights.recommendations.slice(0, 3).map((recommendation) => (
              <div key={recommendation.title} className="panel p-4">
                <div className="flex items-center gap-2">
                  <span className="grid h-7 w-7 place-items-center rounded-lg" style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}>
                    <IconSparkles size={14} />
                  </span>
                  <p className="text-xs font-semibold">{recommendation.title}</p>
                </div>
                <p className="muted mt-2 text-[0.72rem] leading-relaxed">{recommendation.detail}</p>
                <div className="mt-2.5">
                  <Progress value={recommendation.priority === 1 ? 100 : recommendation.priority === 2 ? 66 : 33} tone={recommendation.priority === 1 ? 'bad' : 'warn'} height={4} />
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </div>
  );
}
