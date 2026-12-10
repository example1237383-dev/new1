import { config } from '../config.js';

/**
 * Analytics + AI layer.
 *
 * Every number here is derived from the attendance records the student actually
 * synchronized. Predictions are clearly separated from official figures and are
 * labelled as estimates in the API responses and in the UI.
 */

const round1 = (value) => Math.round(value * 10) / 10;
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function monthLabel(month) {
  if (!month || !/^\d{4}-\d{2}$/.test(month)) return month || 'Unknown';
  const [year, monthNumber] = month.split('-');
  return `${MONTH_LABELS[Number(monthNumber) - 1] || monthNumber} ${year}`;
}

function statusFor(percentage, threshold) {
  if (percentage >= threshold + 10) return 'safe';
  if (percentage >= threshold) return 'borderline';
  return 'critical';
}

export function summarize(records, { threshold = config.defaultThreshold } = {}) {
  const sessions = records.filter((record) => record.kind === 'session' && record.status !== 'cancelled');
  const aggregates = records.filter((record) => record.kind === 'aggregate');
  const subjectMap = new Map();

  for (const session of sessions) {
    const code = String(session.subjectCode || session.subjectName || 'UNKNOWN').toUpperCase();
    const entry =
      subjectMap.get(code) ||
      {
        code,
        name: session.subjectName || code,
        semester: session.semester || '',
        faculty: session.faculty || '',
        total: 0,
        attended: 0,
        hasSessions: true,
        lastDate: null,
        presentCount: 0,
        absentCount: 0,
        lateCount: 0,
      };
    entry.total += 1;
    if (session.status === 'present') {
      entry.attended += 1;
      entry.presentCount += 1;
    } else if (session.status === 'late') {
      entry.attended += 1;
      entry.lateCount += 1;
    } else if (session.status === 'absent') {
      entry.absentCount += 1;
    }
    if (session.date && (!entry.lastDate || session.date > entry.lastDate)) entry.lastDate = session.date;
    if (!entry.name && session.subjectName) entry.name = session.subjectName;
    subjectMap.set(code, entry);
  }

  for (const aggregate of aggregates) {
    const code = String(aggregate.subjectCode || aggregate.subjectName || 'UNKNOWN').toUpperCase();
    const existing = subjectMap.get(code);
    if (existing && existing.hasSessions) continue; // session-level detail wins
    const entry = existing || {
      code,
      name: aggregate.subjectName || code,
      semester: aggregate.semester || '',
      faculty: aggregate.faculty || '',
      total: 0,
      attended: 0,
      hasSessions: false,
      lastDate: null,
      presentCount: 0,
      absentCount: 0,
      lateCount: 0,
    };
    entry.total = Number(aggregate.totalClasses) || 0;
    entry.attended = Number(aggregate.attendedClasses) || 0;
    entry.presentCount = entry.attended;
    entry.absentCount = Math.max(0, entry.total - entry.attended);
    entry.hasSessions = false;
    entry.semester = entry.semester || aggregate.semester || '';
    entry.faculty = entry.faculty || aggregate.faculty || '';
    subjectMap.set(code, entry);
  }

  const subjects = [...subjectMap.values()]
    .map((subject) => {
      const percentage = subject.total > 0 ? round1((subject.attended / subject.total) * 100) : 0;
      const requiredToRecover =
        percentage < threshold && subject.total > 0
          ? Math.max(0, Math.ceil((threshold / 100 * subject.total - subject.attended) / (1 - threshold / 100)))
          : 0;
      const canMiss =
        subject.total > 0 && percentage >= threshold
          ? Math.max(0, Math.floor(subject.attended / (threshold / 100) - subject.total))
          : 0;
      return {
        code: subject.code,
        name: subject.name,
        semester: subject.semester,
        faculty: subject.faculty,
        totalClasses: subject.total,
        attendedClasses: subject.attended,
        missedClasses: Math.max(0, subject.total - subject.attended),
        percentage,
        status: statusFor(percentage, threshold),
        detailLevel: subject.hasSessions ? 'session' : 'aggregate',
        lastDate: subject.lastDate,
        presentCount: subject.presentCount,
        absentCount: subject.absentCount,
        lateCount: subject.lateCount,
        classesNeededForThreshold: requiredToRecover,
        classesCanMiss: canMiss,
      };
    })
    .sort((a, b) => a.percentage - b.percentage || a.name.localeCompare(b.name));

  const totals = subjects.reduce(
    (accumulator, subject) => {
      accumulator.totalClasses += subject.totalClasses;
      accumulator.attendedClasses += subject.attendedClasses;
      return accumulator;
    },
    { totalClasses: 0, attendedClasses: 0 },
  );
  totals.missedClasses = Math.max(0, totals.totalClasses - totals.attendedClasses);
  totals.percentage = totals.totalClasses ? round1((totals.attendedClasses / totals.totalClasses) * 100) : 0;
  totals.status = statusFor(totals.percentage, threshold);
  totals.classesNeededForThreshold =
    totals.percentage < threshold && totals.totalClasses > 0
      ? Math.max(0, Math.ceil((threshold / 100 * totals.totalClasses - totals.attendedClasses) / (1 - threshold / 100)))
      : 0;
  totals.classesCanMiss =
    totals.totalClasses > 0 && totals.percentage >= threshold
      ? Math.max(0, Math.floor(totals.attendedClasses / (threshold / 100) - totals.totalClasses))
      : 0;

  const monthlyMap = new Map();
  for (const session of sessions) {
    if (!session.date) continue;
    const month = String(session.date).slice(0, 7);
    const entry = monthlyMap.get(month) || { month, total: 0, attended: 0, missed: 0 };
    entry.total += 1;
    if (session.status === 'present' || session.status === 'late') entry.attended += 1;
    else entry.missed += 1;
    monthlyMap.set(month, entry);
  }
  const monthly = [...monthlyMap.values()]
    .sort((a, b) => a.month.localeCompare(b.month))
    .map((entry) => ({
      month: entry.month,
      label: monthLabel(entry.month),
      totalClasses: entry.total,
      attendedClasses: entry.attended,
      missedClasses: entry.missed,
      percentage: entry.total ? round1((entry.attended / entry.total) * 100) : 0,
    }));

  const semesterMap = new Map();
  for (const subject of subjects) {
    const semester = subject.semester || 'Unspecified';
    const entry = semesterMap.get(semester) || { semester, totalClasses: 0, attendedClasses: 0, subjects: 0 };
    entry.totalClasses += subject.totalClasses;
    entry.attendedClasses += subject.attendedClasses;
    entry.subjects += 1;
    semesterMap.set(semester, entry);
  }
  const semesters = [...semesterMap.values()]
    .map((entry) => ({
      ...entry,
      missedClasses: Math.max(0, entry.totalClasses - entry.attendedClasses),
      percentage: entry.totalClasses ? round1((entry.attendedClasses / entry.totalClasses) * 100) : 0,
    }))
    .sort((a, b) => String(a.semester).localeCompare(String(b.semester)));

  const recentSessions = sessions
    .filter((session) => session.date)
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
    .slice(0, 15)
    .map((session) => ({
      id: session.id,
      date: session.date,
      subjectCode: session.subjectCode,
      subjectName: session.subjectName,
      status: session.status,
      source: session.source,
    }));

  const sources = [...new Set(records.map((record) => record.source).filter(Boolean))];

  return {
    threshold,
    totals,
    subjects,
    monthly,
    semesters,
    recentSessions,
    dataSources: sources,
    hasSampleData: sources.includes('sample'),
    hasOnlyAggregates: subjects.length > 0 && sessions.length === 0,
    counts: {
      records: records.length,
      sessions: sessions.length,
      aggregateSubjects: aggregates.length,
      subjects: subjects.length,
      months: monthly.length,
    },
  };
}

function linearTrend(monthly) {
  if (!monthly || monthly.length < 2) {
    return {
      available: false,
      reason:
        monthly && monthly.length === 1
          ? 'Only one month of date-wise data is available, so a trend cannot be computed yet.'
          : 'Trend prediction needs at least two months of date-wise attendance records.',
    };
  }
  const points = monthly.map((entry, index) => ({ x: index, y: entry.percentage }));
  const n = points.length;
  const sumX = points.reduce((total, point) => total + point.x, 0);
  const sumY = points.reduce((total, point) => total + point.y, 0);
  const sumXY = points.reduce((total, point) => total + point.x * point.y, 0);
  const sumXX = points.reduce((total, point) => total + point.x * point.x, 0);
  const denominator = n * sumXX - sumX * sumX;
  const slope = denominator === 0 ? 0 : (n * sumXY - sumX * sumY) / denominator;
  const intercept = (sumY - slope * sumX) / n;
  const projected = clamp(intercept + slope * n, 0, 100);
  const last = monthly[monthly.length - 1];
  const previous = monthly[monthly.length - 2];
  const delta = round1(last.percentage - previous.percentage);
  return {
    available: true,
    slopePerMonth: round1(slope),
    direction: slope > 0.5 ? 'improving' : slope < -0.5 ? 'declining' : 'stable',
    projectedNextMonthPercentage: round1(projected),
    lastMonth: { month: last.month, label: last.label, percentage: last.percentage },
    monthOverMonthChange: delta,
    confidence: n >= 4 ? 'moderate' : 'low',
    estimate: true,
    method: 'Least-squares linear regression over monthly attendance percentages.',
  };
}

export function buildInsights({ summary, records = [] }) {
  const threshold = summary.threshold;
  const trend = linearTrend(summary.monthly);
  const warnings = [];
  const recommendations = [];

  if (!summary.counts.subjects) {
    return {
      hasData: false,
      message:
        'No attendance data has been synchronized yet. Connect the browser extension or import an export, then the AI analysis will run on your own records.',
      warnings: [],
      recommendations: [],
      trend,
      threshold,
    };
  }

  if (summary.totals.percentage < threshold) {
    warnings.push({
      level: 'critical',
      scope: 'overall',
      title: `Overall attendance is ${summary.totals.percentage}%`,
      detail: `You are ${round1(threshold - summary.totals.percentage)} percentage points below the ${threshold}% requirement. Attending the next ${summary.totals.classesNeededForThreshold} classes consecutively would bring you back to ${threshold}%.`,
    });
  } else if (summary.totals.percentage < threshold + 5) {
    warnings.push({
      level: 'warning',
      scope: 'overall',
      title: `Overall attendance is close to the ${threshold}% limit`,
      detail: `At ${summary.totals.percentage}% you can miss ${summary.totals.classesCanMiss} more class(es) before dropping below ${threshold}%.`,
    });
  }

  for (const subject of summary.subjects) {
    if (subject.percentage < threshold) {
      warnings.push({
        level: subject.percentage < threshold - 10 ? 'critical' : 'warning',
        scope: 'subject',
        subject: subject.name,
        title: `${subject.name} is at ${subject.percentage}%`,
        detail: `${subject.attendedClasses} of ${subject.totalClasses} classes attended. Attend the next ${subject.classesNeededForThreshold} class(es) to reach ${threshold}%.`,
      });
    }
  }

  const weakest = summary.subjects[0];
  const strongest = summary.subjects[summary.subjects.length - 1];

  if (weakest && weakest.percentage < threshold) {
    recommendations.push({
      priority: 1,
      title: `Prioritise ${weakest.name}`,
      detail: `It is your lowest subject at ${weakest.percentage}%. Attending the next ${weakest.classesNeededForThreshold} session(s) restores the ${threshold}% requirement.`,
    });
  }
  if (summary.totals.classesCanMiss > 0 && summary.totals.percentage >= threshold) {
    recommendations.push({
      priority: 2,
      title: 'Buffer available',
      detail: `Your overall attendance has a buffer of ${summary.totals.classesCanMiss} class(es) at the ${threshold}% rule. Keep the buffer for exams or illness rather than using it now.`,
    });
  }
  if (trend.available && trend.direction === 'declining') {
    recommendations.push({
      priority: 1,
      title: 'Attendance is trending down',
      detail: `Monthly attendance fell ${Math.abs(trend.monthOverMonthChange)} points in ${trend.lastMonth.label}. The estimate for next month is ${trend.projectedNextMonthPercentage}% if the current pattern continues.`,
    });
  }
  if (trend.available && trend.direction === 'improving') {
    recommendations.push({
      priority: 3,
      title: 'Keep the current routine',
      detail: `Monthly attendance improved by ${trend.monthOverMonthChange} points. The regression estimate for next month is ${trend.projectedNextMonthPercentage}%.`,
    });
  }
  if (summary.hasOnlyAggregates) {
    recommendations.push({
      priority: 2,
      title: 'Enable date-wise sync',
      detail:
        'Only subject totals were synchronized, so monthly analysis and trend prediction are limited. Sync while the LMS attendance page is open to capture per-class records.',
    });
  }
  if (summary.hasSampleData) {
    recommendations.push({
      priority: 3,
      title: 'Sample data is loaded',
      detail: 'Records marked as sample are demonstration data, not your LMS attendance. Import your own export or use the extension to replace them.',
    });
  }

  const subjectInsights = summary.subjects.map((subject) => {
    const gap = round1(subject.percentage - summary.totals.percentage);
    return {
      code: subject.code,
      name: subject.name,
      percentage: subject.percentage,
      status: subject.status,
      relativeToOverall: gap,
      note:
        gap >= 5
          ? `Above your overall average by ${gap} points.`
          : gap <= -5
            ? `Below your overall average by ${Math.abs(gap)} points.`
            : 'In line with your overall average.',
      classesNeededForThreshold: subject.classesNeededForThreshold,
      classesCanMiss: subject.classesCanMiss,
    };
  });

  return {
    hasData: true,
    generatedAt: new Date().toISOString(),
    threshold,
    basis: {
      records: summary.counts.records,
      sessions: summary.counts.sessions,
      subjects: summary.counts.subjects,
      months: summary.counts.months,
      sources: summary.dataSources,
    },
    overall: {
      percentage: summary.totals.percentage,
      totalClasses: summary.totals.totalClasses,
      attendedClasses: summary.totals.attendedClasses,
      missedClasses: summary.totals.missedClasses,
      status: summary.totals.status,
    },
    trend,
    warnings,
    recommendations,
    subjectInsights,
    highlights: {
      strongest: strongest ? { name: strongest.name, percentage: strongest.percentage } : null,
      weakest: weakest ? { name: weakest.name, percentage: weakest.percentage } : null,
      spread: weakest && strongest ? round1(strongest.percentage - weakest.percentage) : 0,
    },
    disclaimer: 'Estimates and predictions are calculated from your synchronized attendance records. They are not official LMS figures.',
    inputsUsed: records.length,
  };
}

export function simulateScenario({ summary, targetPercent, upcomingClasses = 0, assumeAttend = true }) {
  const target = clamp(Number(targetPercent) || summary.threshold, 1, 100);
  const upcoming = Math.max(0, Math.min(500, Math.round(Number(upcomingClasses) || 0)));
  const total = summary.totals.totalClasses;
  const attended = summary.totals.attendedClasses;

  if (!total) {
    return { available: false, message: 'Synchronize attendance first — the scenario needs at least one recorded class.' };
  }

  const targetFraction = target / 100;
  const required = targetFraction >= 1 ? null : Math.max(0, Math.ceil((targetFraction * total - attended) / (1 - targetFraction)));
  const projectedAttended = attended + (assumeAttend ? upcoming : 0);
  const projectedTotal = total + upcoming;
  const projectedPercentage = projectedTotal ? round1((projectedAttended / projectedTotal) * 100) : 0;

  return {
    available: true,
    estimate: true,
    targetPercent: round1(target),
    currentPercentage: summary.totals.percentage,
    currentTotal: total,
    currentAttended: attended,
    upcomingClasses: upcoming,
    assumesUpcomingAttended: assumeAttend,
    classesRequiredConsecutively: required,
    projectedPercentage,
    meetsTargetAfterUpcoming: projectedPercentage >= target,
    canMissNow:
      summary.totals.percentage >= target
        ? Math.max(0, Math.floor(attended / targetFraction - total))
        : 0,
    message:
      required === null
        ? 'A 100% target cannot be reached by attending more classes once a class has been missed.'
        : required === 0
          ? `You are already at or above ${round1(target)}%. You can miss ${Math.max(0, Math.floor(attended / targetFraction - total))} class(es) and stay at or above the target.`
          : `Attend the next ${required} class(es) consecutively to reach ${round1(target)}%.`,
    disclaimer: 'Scenario results are estimates based on your synchronized records and the assumptions you entered.',
  };
}

export function buildMonthlyReport(summary, month) {
  const availableMonths = summary.monthly.map((entry) => entry.month);
  const targetMonth = month && /^\d{4}-\d{2}$/.test(month) ? month : availableMonths[availableMonths.length - 1];
  const entry = summary.monthly.find((item) => item.month === targetMonth);

  if (!entry) {
    return {
      available: false,
      month: targetMonth || null,
      message: availableMonths.length
        ? `No date-wise records for ${monthLabel(targetMonth)}. Available months: ${availableMonths.map(monthLabel).join(', ')}.`
        : 'No date-wise records yet, so a monthly report cannot be generated. Subject totals are still shown on the dashboard.',
      availableMonths,
    };
  }

  const index = summary.monthly.findIndex((item) => item.month === targetMonth);
  const previous = index > 0 ? summary.monthly[index - 1] : null;
  const delta = previous ? round1(entry.percentage - previous.percentage) : null;
  const subjectSessions = summary.subjects
    .filter((subject) => subject.detailLevel === 'session')
    .map((subject) => ({ name: subject.name, percentage: subject.percentage, status: subject.status }))
    .sort((a, b) => a.percentage - b.percentage);

  const lines = [];
  lines.push(
    `In ${monthLabel(targetMonth)} you attended ${entry.attendedClasses} of ${entry.totalClasses} recorded classes, which is ${entry.percentage}% for the month.`,
  );
  if (previous) {
    lines.push(
      delta >= 0
        ? `That is ${delta} points higher than ${monthLabel(previous.month)} (${previous.percentage}%).`
        : `That is ${Math.abs(delta)} points lower than ${monthLabel(previous.month)} (${previous.percentage}%).`,
    );
  } else {
    lines.push('This is the earliest month with date-wise records, so there is no previous month to compare against.');
  }
  lines.push(`Your overall attendance across all synchronized records is ${summary.totals.percentage}% (${summary.totals.attendedClasses}/${summary.totals.totalClasses}).`);
  if (subjectSessions.length) {
    const weakest = subjectSessions[0];
    const strongest = subjectSessions[subjectSessions.length - 1];
    lines.push(`Lowest subject overall: ${weakest.name} at ${weakest.percentage}%. Highest: ${strongest.name} at ${strongest.percentage}%.`);
  }
  if (entry.missedClasses > 0) {
    lines.push(`You missed ${entry.missedClasses} class(es) in ${monthLabel(targetMonth)}. ${summary.totals.classesNeededForThreshold > 0 ? `Attending the next ${summary.totals.classesNeededForThreshold} class(es) would return you to the ${summary.threshold}% requirement.` : 'Your overall attendance is still above the requirement.'}`);
  } else {
    lines.push('No classes were missed in this month — a full-attendance month.');
  }

  return {
    available: true,
    month: targetMonth,
    label: monthLabel(targetMonth),
    stats: entry,
    delta,
    lines,
    availableMonths,
    disclaimer: 'This report is generated from your synchronized attendance records, not from the official LMS statement.',
  };
}
