/**
 * Natural-language attendance search.
 *
 * Deliberately deterministic: the parser maps a plain-language question onto the
 * filters the API already supports (subject / month / status / threshold intent),
 * then the real records are queried. No generated text ever becomes attendance
 * data, and nothing is invented when a question cannot be mapped.
 */

const MONTHS = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
};

const pad = (value) => String(value).padStart(2, '0');
const monthKey = (date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}`;

export function parseNaturalQuery(query, subjects = []) {
  const text = String(query || '').toLowerCase();
  const filters = {};
  const interpretation = [];
  const intents = [];

  if (!text.trim()) {
    return { filters, interpretation: ['No query provided.'], intents, matchedNothing: true };
  }

  // Status
  if (/\b(absent|missed|miss|not attended|bunked|bunk)\b/.test(text)) {
    filters.status = 'absent';
    interpretation.push('status = absent');
  } else if (/\b(present|attended)\b/.test(text) && !/percent|percentage|%/.test(text)) {
    filters.status = 'present';
    interpretation.push('status = present');
  }

  // Explicit ISO month
  const isoMonth = text.match(/(20\d{2})[-/](\d{1,2})/);
  if (isoMonth) {
    filters.month = `${isoMonth[1]}-${pad(Number(isoMonth[2]))}`;
    interpretation.push(`month = ${filters.month}`);
  } else if (/last month/.test(text)) {
    const now = new Date();
    const previous = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    filters.month = monthKey(previous);
    interpretation.push(`month = ${filters.month} (last month)`);
  } else if (/this month|current month/.test(text)) {
    filters.month = monthKey(new Date());
    interpretation.push(`month = ${filters.month} (this month)`);
  } else {
    const monthName = Object.keys(MONTHS).find(
      (name) => text.includes(name) || text.includes(name.slice(0, 3)),
    );
    if (monthName) {
      const yearMatch = text.match(/(20\d{2})/);
      const year = yearMatch ? yearMatch[1] : String(new Date().getFullYear());
      filters.month = `${year}-${pad(MONTHS[monthName])}`;
      interpretation.push(`month = ${filters.month}`);
    }
  }

  // Explicit date
  const isoDate = text.match(/(20\d{2})-(\d{2})-(\d{2})/);
  if (isoDate) {
    filters.from = isoDate[0];
    filters.to = isoDate[0];
    interpretation.push(`date = ${isoDate[0]}`);
  }

  // Subject by name or code
  const subject = subjects.find((item) => {
    const code = String(item.code || '').toLowerCase();
    const name = String(item.name || '').toLowerCase();
    return (code && text.includes(code)) || (name.length >= 4 && text.includes(name));
  });
  if (subject) {
    filters.subject = subject.code;
    interpretation.push(`subject = ${subject.name || subject.code}`);
  }

  // Threshold intent
  const thresholdMatch = text.match(/(below|under|less than|above|over|more than)\s*(\d{1,3})\s*%?/);
  if (thresholdMatch) {
    const direction = ['below', 'under', 'less than'].includes(thresholdMatch[1]) ? 'below' : 'above';
    filters.threshold = { direction, value: Number(thresholdMatch[2]) };
    interpretation.push(`percentage ${direction} ${thresholdMatch[2]}%`);
  }

  // Analytical intents
  if (/\b(lowest|worst|weakest|least)\b/.test(text)) intents.push('lowest-subject');
  if (/\b(highest|best|strongest|most)\b/.test(text)) intents.push('highest-subject');
  if (/\b(how many|can i miss|safe|bunk)\b/.test(text)) intents.push('safe-to-miss');
  if (/\b(need|required|require|reach|75)\b/.test(text) && /percent|percentage|%|75/.test(text)) intents.push('recovery-plan');
  if (/\b(month|monthly|trend|chart)\b/.test(text)) intents.push('monthly-trend');
  if (!interpretation.length) intents.push('keyword');

  return {
    filters,
    interpretation: interpretation.length ? interpretation : [`keyword search for "${query}"`],
    intents,
    keyword: interpretation.length ? '' : String(query || '').trim(),
    matchedNothing: false,
  };
}

export function describeIntentResults(parsed, summary) {
  const notes = [];
  if (!summary.counts.subjects) return notes;

  if (parsed.intents.includes('lowest-subject')) {
    const lowest = summary.subjects[0];
    if (lowest) notes.push(`${lowest.name} has your lowest attendance at ${lowest.percentage}% (${lowest.attendedClasses}/${lowest.totalClasses}).`);
  }
  if (parsed.intents.includes('highest-subject')) {
    const highest = summary.subjects[summary.subjects.length - 1];
    if (highest) notes.push(`${highest.name} has your highest attendance at ${highest.percentage}% (${highest.attendedClasses}/${highest.totalClasses}).`);
  }
  if (parsed.intents.includes('safe-to-miss')) {
    notes.push(
      summary.totals.classesCanMiss > 0
        ? `You can miss ${summary.totals.classesCanMiss} class(es) and stay at or above ${summary.threshold}% overall.`
        : `You have no buffer at ${summary.threshold}%; attend the next ${summary.totals.classesNeededForThreshold} class(es) to build one.`,
    );
  }
  if (parsed.intents.includes('recovery-plan')) {
    const subject = parsed.filters.subject
      ? summary.subjects.find((item) => item.code === parsed.filters.subject)
      : null;
    if (subject) {
      notes.push(
        subject.classesNeededForThreshold > 0
          ? `Attend the next ${subject.classesNeededForThreshold} ${subject.name} class(es) to reach ${summary.threshold}%.`
          : `${subject.name} is already at or above ${summary.threshold}%.`,
      );
    } else {
      notes.push(
        summary.totals.classesNeededForThreshold > 0
          ? `Overall you need ${summary.totals.classesNeededForThreshold} consecutive attended class(es) to reach ${summary.threshold}%.`
          : `Your overall attendance (${summary.totals.percentage}%) is already above ${summary.threshold}%.`,
      );
    }
  }
  if (parsed.intents.includes('monthly-trend') && summary.monthly.length) {
    const last = summary.monthly[summary.monthly.length - 1];
    notes.push(`Latest month with records is ${last.label} at ${last.percentage}% (${last.attendedClasses}/${last.totalClasses}).`);
  }
  return notes;
}
