import { useEffect, useMemo, useState } from 'react';
import { useApp } from '../state/AppState';
import { api } from '../lib/api';
import { MonthlyPercentageChart, SubjectBarChart } from '../components/charts';
import { Badge, Button, EmptyState, Notice, Panel, PanelHeader, Progress, SectionTitle, Skeleton } from '../components/ui';
import { IconAlert, IconBook, IconCalendar, IconCheck, IconPercent, IconSparkles, IconTrendDown, IconTrendUp } from '../components/icons';
import { attendanceTone, num, pct } from '../lib/format';

const SEVERITY_TONE = { critical: 'bad', warning: 'warn', info: 'accent' };

export default function AiInsights() {
  const { summary, toast } = useApp();
  const [insights, setInsights] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [target, setTarget] = useState(75);
  const [upcoming, setUpcoming] = useState(10);
  const [assumeAttend, setAssumeAttend] = useState(true);
  const [scenario, setScenario] = useState(null);
  const [scenarioLoading, setScenarioLoading] = useState(false);

  const [reportMonth, setReportMonth] = useState('');
  const [report, setReport] = useState(null);
  const [reportLoading, setReportLoading] = useState(false);

  const threshold = summary?.threshold || 75;

  useEffect(() => {
    setTarget(threshold);
  }, [threshold]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    api.ai
      .insights()
      .then((data) => {
        if (!cancelled) {
          setInsights(data.insights);
          setError('');
        }
      })
      .catch((err) => {
        if (!cancelled) setError(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [summary?.counts?.records, summary?.counts?.subjects]);

  const runScenario = async () => {
    setScenarioLoading(true);
    try {
      const data = await api.ai.scenario({ targetPercent: target, upcomingClasses: upcoming, assumeAttend });
      setScenario(data.scenario);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setScenarioLoading(false);
    }
  };

  useEffect(() => {
    if (!summary?.counts?.subjects) return;
    runScenario();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summary?.counts?.records]);

  const loadReport = async (month) => {
    setReportLoading(true);
    try {
      const data = await api.ai.report(month || reportMonth);
      setReport(data.report);
      if (data.report?.month) setReportMonth(data.report.month);
    } catch (err) {
      toast(err.message, 'error');
    } finally {
      setReportLoading(false);
    }
  };

  useEffect(() => {
    if (!summary?.monthly?.length) return;
    loadReport(summary.monthly[summary.monthly.length - 1].month);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [summary?.counts?.records]);

  const monthOptions = useMemo(() => summary?.monthly || [], [summary?.monthly]);

  if (!summary?.counts?.subjects) {
    return (
      <Panel>
        <EmptyState
          icon={<IconSparkles size={22} />}
          title="AI insights need attendance data"
          message="Insights are calculated only from attendance you have synchronized. Connect the LMS extension or import an export to enable analysis, predictions and reports."
        />
      </Panel>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight sm:text-2xl">AI attendance insights</h1>
          <p className="muted mt-1 text-xs">
            Every insight is computed from your {num(summary.counts.records)} synchronized record(s). Predictions are estimates, never
            official LMS attendance.
          </p>
        </div>
        <Badge tone="accent">
          <IconSparkles size={12} /> Data-driven, not generated
        </Badge>
      </div>

      {error ? (
        <Notice tone="bad" title="Insights unavailable">
          {error}
        </Notice>
      ) : null}

      {loading && !insights ? (
        <div className="grid gap-3 lg:grid-cols-2">
          {[0, 1, 2, 3].map((index) => (
            <Panel key={index} className="p-5">
              <Skeleton height={14} className="w-40" />
              <Skeleton height={10} className="mt-3 w-full" />
              <Skeleton height={10} className="mt-2 w-2/3" />
            </Panel>
          ))}
        </div>
      ) : null}

      {insights?.hasData ? (
        <>
          <Panel className="p-4 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl" style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}>
                <IconSparkles size={17} />
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold">{insights.headline}</p>
                <p className="muted mt-1 text-xs leading-relaxed">{insights.summaryText}</p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <Badge tone={attendanceTone(insights.overall?.percentage, threshold)}>{pct(insights.overall?.percentage)} overall</Badge>
                  <Badge tone="muted">{insights.overall?.attendedClasses}/{insights.overall?.totalClasses} classes</Badge>
                  {insights.overall?.atRiskSubjects ? <Badge tone="bad">{insights.overall.atRiskSubjects} at risk</Badge> : null}
                  <Badge tone="muted">Threshold {threshold}%</Badge>
                </div>
              </div>
            </div>
          </Panel>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel>
              <PanelHeader title="Trend prediction" subtitle="Least-squares regression over monthly attendance" icon={<IconPercent size={16} />} action={<Badge tone="accent">Estimate</Badge>} />
              <div className="p-2 sm:p-3">
                <MonthlyPercentageChart data={summary.monthly} threshold={threshold} projection={insights.trend} />
              </div>
              <div className="border-t px-4 py-3 text-xs" style={{ borderColor: 'var(--panel-border)' }}>
                {insights.trend?.available ? (
                  <div className="space-y-1.5">
                    <p className="flex items-center gap-1.5 font-semibold">
                      {insights.trend.direction === 'declining' ? <IconTrendDown size={14} /> : <IconTrendUp size={14} />}
                      {insights.trend.direction === 'stable' ? 'Attendance is stable' : `Attendance is ${insights.trend.direction}`}
                      <span className="muted font-normal">({insights.trend.slopePerMonth > 0 ? '+' : ''}{insights.trend.slopePerMonth} pts/month)</span>
                    </p>
                    <p className="muted leading-relaxed">
                      Next month is estimated at <strong>{pct(insights.trend.projectedNextMonthPercentage)}</strong> ({insights.trend.confidence} confidence).
                      Month over month change: {insights.trend.monthOverMonthChange > 0 ? '+' : ''}{insights.trend.monthOverMonthChange} points.
                    </p>
                    <p className="muted text-[0.68rem] italic">{insights.trend.method} Not official attendance.</p>
                  </div>
                ) : (
                  <p className="muted">{insights.trend?.message || 'Not enough monthly data for a prediction.'}</p>
                )}
              </div>
            </Panel>

            <Panel>
              <PanelHeader title="Low-attendance warnings" subtitle={`Subjects and overall attendance below ${threshold}%`} icon={<IconAlert size={16} />} />
              <div className="space-y-2 p-3">
                {insights.warnings?.length ? (
                  insights.warnings.map((warning) => (
                    <div key={`${warning.scope}-${warning.title}`} className="rounded-xl border px-3 py-2.5" style={{ borderColor: 'var(--panel-border)', background: warning.level === 'critical' ? 'var(--bad-soft)' : 'var(--warn-soft)' }}>
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-xs font-semibold">{warning.title}</p>
                        <Badge tone={SEVERITY_TONE[warning.level] || 'warn'}>{warning.level}</Badge>
                      </div>
                      <p className="muted mt-1 text-[0.7rem] leading-relaxed">{warning.detail}</p>
                      {warning.action ? <p className="mt-1 text-[0.7rem] font-medium">{warning.action}</p> : null}
                    </div>
                  ))
                ) : (
                  <p className="muted flex items-center gap-1.5 px-1 py-4 text-xs">
                    <IconCheck size={14} /> No warnings — all subjects are at or above {threshold}%.
                  </p>
                )}
              </div>
            </Panel>
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <Panel>
              <PanelHeader title="Subject-wise insights" subtitle="Attendance per subject with the classes needed to recover" icon={<IconBook size={16} />} />
              <div className="p-2 sm:p-3">
                <SubjectBarChart subjects={summary.subjects} threshold={threshold} />
              </div>
              <ul className="space-y-2 border-t p-3" style={{ borderColor: 'var(--panel-border)' }}>
                {(insights.subjectInsights || []).map((item) => (
                  <li key={item.code} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="truncate text-xs font-medium">{item.name}</p>
                      <p className="muted text-[0.68rem] leading-relaxed">{item.insight}</p>
                    </div>
                    <Badge tone={attendanceTone(item.percentage, threshold)}>{pct(item.percentage)}</Badge>
                  </li>
                ))}
              </ul>
            </Panel>

            <Panel>
              <PanelHeader title="Improvement recommendations" subtitle="Ranked by urgency from your records" icon={<IconSparkles size={16} />} />
              <ol className="space-y-2 p-3">
                {(insights.recommendations || []).map((item, index) => (
                  <li key={item.title} className="rounded-xl border px-3 py-2.5" style={{ borderColor: 'var(--panel-border)' }}>
                    <div className="flex items-start gap-2">
                      <span className="grid h-5 w-5 shrink-0 place-items-center rounded-md text-[0.65rem] font-bold" style={{ background: 'var(--accent-soft)', color: 'var(--accent-text)' }}>
                        {index + 1}
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-semibold">{item.title}</p>
                        <p className="muted mt-0.5 text-[0.7rem] leading-relaxed">{item.detail}</p>
                      </div>
                    </div>
                  </li>
                ))}
                {!insights.recommendations?.length ? <li className="muted px-1 py-4 text-xs">No recommendations — attendance is healthy.</li> : null}
              </ol>
            </Panel>
          </div>

          <div>
            <SectionTitle title="Future attendance scenario" subtitle="Estimate what your percentage becomes with upcoming classes" />
            <Panel className="p-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <label className="text-xs font-medium">
                  Target percentage
                  <input type="number" min="1" max="100" className="input mt-1" value={target} onChange={(event) => setTarget(Number(event.target.value))} />
                </label>
                <label className="text-xs font-medium">
                  Upcoming classes
                  <input type="number" min="0" max="500" className="input mt-1" value={upcoming} onChange={(event) => setUpcoming(Number(event.target.value))} />
                </label>
                <label className="text-xs font-medium">
                  Assume I attend
                  <select className="input mt-1" value={assumeAttend ? 'yes' : 'no'} onChange={(event) => setAssumeAttend(event.target.value === 'yes')}>
                    <option value="yes">All upcoming classes</option>
                    <option value="no">None of them</option>
                  </select>
                </label>
                <div className="flex items-end">
                  <Button variant="primary" className="w-full justify-center" onClick={runScenario} loading={scenarioLoading}>
                    Calculate
                  </Button>
                </div>
              </div>

              {scenario?.available ? (
                <div className="mt-3 rounded-xl border p-3" style={{ borderColor: 'var(--panel-border)', background: 'var(--panel-soft)' }}>
                  <p className="text-xs leading-relaxed">{scenario.message}</p>
                  <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                    {[
                      ['Current', pct(scenario.currentPercentage)],
                      ['Projected', pct(scenario.projectedPercentage)],
                      ['Classes needed', scenario.classesRequiredConsecutively === null ? '—' : num(scenario.classesRequiredConsecutively)],
                      ['Buffer now', num(scenario.canMissNow)],
                    ].map(([label, value]) => (
                      <div key={label} className="rounded-lg px-2.5 py-2" style={{ background: 'var(--panel)' }}>
                        <p className="muted text-[0.6rem] font-semibold uppercase tracking-wider">{label}</p>
                        <p className="text-sm font-semibold tabular-nums">{value}</p>
                      </div>
                    ))}
                  </div>
                  <div className="mt-2">
                    <Progress value={scenario.projectedPercentage} tone={scenario.meetsTargetAfterUpcoming ? 'good' : 'warn'} />
                  </div>
                  <p className="muted mt-2 text-[0.66rem] italic">{scenario.disclaimer}</p>
                </div>
              ) : scenario ? (
                <p className="muted mt-3 text-xs">{scenario.message}</p>
              ) : null}
            </Panel>
          </div>

          <div>
            <SectionTitle title="AI monthly report" subtitle="Narrative report generated from the selected month's records" />
            <Panel className="p-4">
              <div className="flex flex-wrap items-end gap-2">
                <label className="text-xs font-medium">
                  Month
                  <select className="input mt-1 sm:w-56" value={reportMonth} onChange={(event) => { setReportMonth(event.target.value); loadReport(event.target.value); }}>
                    {monthOptions.map((option) => (
                      <option key={option.month} value={option.month}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                </label>
                <Button onClick={() => loadReport(reportMonth)} loading={reportLoading}>
                  <IconCalendar size={15} /> Generate report
                </Button>
              </div>

              {report?.available ? (
                <div className="mt-3 rounded-xl border p-3" style={{ borderColor: 'var(--panel-border)' }}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-semibold">{report.label} attendance report</p>
                    <Badge tone={attendanceTone(report.stats.percentage, threshold)}>{pct(report.stats.percentage)}</Badge>
                  </div>
                  <ul className="mt-2 space-y-1.5">
                    {report.lines.map((line) => (
                      <li key={line} className="muted text-[0.72rem] leading-relaxed">
                        • {line}
                      </li>
                    ))}
                  </ul>
                  <p className="muted mt-2 text-[0.66rem] italic">{report.disclaimer}</p>
                </div>
              ) : report ? (
                <p className="muted mt-3 text-xs">{report.message}</p>
              ) : null}
            </Panel>
          </div>
        </>
      ) : null}
    </div>
  );
}
